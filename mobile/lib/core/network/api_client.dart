import 'package:dio/dio.dart';

import '../storage/token_store.dart';

/// The one error type the UI sees. Built from the contract error envelope.
class AppException implements Exception {
  const AppException(this.code, this.message, {this.status, this.fields = const {}});

  final String code;
  final String message;
  final int? status;
  final Map<String, String> fields;

  bool get isNetwork => code == 'NETWORK';
  bool get isUnauthenticated => code == 'UNAUTHENTICATED';

  factory AppException.from(Object error) {
    if (error is AppException) return error;
    if (error is DioException) {
      final inner = error.error;
      if (inner is AppException) return inner;
      switch (error.type) {
        case DioExceptionType.connectionError:
        case DioExceptionType.connectionTimeout:
        case DioExceptionType.receiveTimeout:
        case DioExceptionType.sendTimeout:
          return const AppException('NETWORK', 'No internet connection. Check your connection and try again.');
        default:
      }
      final data = error.response?.data;
      final status = error.response?.statusCode;
      if (data is Map && data['error'] is Map) {
        final e = data['error'] as Map;
        final fields = <String, String>{};
        if (e['details'] is List) {
          for (final d in e['details'] as List) {
            if (d is Map && d['field'] != null) fields['${d['field']}'] = '${d['message']}';
          }
        }
        return AppException(
          '${e['code'] ?? 'INTERNAL'}',
          '${e['message'] ?? 'Something went wrong'}',
          status: status,
          fields: fields,
        );
      }
      return AppException('INTERNAL', 'Something went wrong (${status ?? 'no response'})', status: status);
    }
    return AppException('INTERNAL', error.toString());
  }

  @override
  String toString() => message;
}

class PageMeta {
  const PageMeta({required this.page, required this.limit, required this.total, required this.totalPages});
  final int page;
  final int limit;
  final int total;
  final int totalPages;

  factory PageMeta.fromJson(Map<String, dynamic>? j) => PageMeta(
    page: (j?['page'] as num?)?.toInt() ?? 1,
    limit: (j?['limit'] as num?)?.toInt() ?? 20,
    total: (j?['total'] as num?)?.toInt() ?? 0,
    totalPages: (j?['totalPages'] as num?)?.toInt() ?? 1,
  );
}

class Paged<T> {
  const Paged(this.items, this.meta);
  final List<T> items;
  final PageMeta meta;
  bool get hasMore => meta.page < meta.totalPages;

  /// Parses `{ success, data: [...], meta }`.
  factory Paged.fromEnvelope(dynamic body, T Function(Map<String, dynamic>) parse) {
    final map = body as Map<String, dynamic>;
    final list = (map['data'] as List? ?? const []).cast<Map<String, dynamic>>();
    return Paged(list.map(parse).toList(), PageMeta.fromJson(map['meta'] as Map<String, dynamic>?));
  }
}

/// Thin wrapper: unwraps `data`, maps every failure to [AppException].
class Api {
  Api(this.dio);
  final Dio dio;

  Future<T> _run<T>(Future<Response<dynamic>> Function() call, T Function(dynamic data) parse) async {
    try {
      final res = await call();
      return parse((res.data as Map<String, dynamic>)['data']);
    } catch (e) {
      throw AppException.from(e);
    }
  }

  Future<T> get<T>(String path, T Function(dynamic) parse, {Map<String, dynamic>? query}) =>
      _run(() => dio.get(path, queryParameters: _clean(query)), parse);
  Future<T> post<T>(
    String path,
    T Function(dynamic) parse, {
    Object? body,
    Duration? sendTimeout,
    Duration? receiveTimeout,
    ProgressCallback? onSendProgress,
  }) => _run(
    () => dio.post(
      path,
      data: body,
      onSendProgress: onSendProgress,
      options: (sendTimeout != null || receiveTimeout != null)
          ? Options(sendTimeout: sendTimeout, receiveTimeout: receiveTimeout)
          : null,
    ),
    parse,
  );
  Future<T> patch<T>(String path, T Function(dynamic) parse, {Object? body}) =>
      _run(() => dio.patch(path, data: body), parse);
  Future<T> put<T>(String path, T Function(dynamic) parse, {Object? body}) =>
      _run(() => dio.put(path, data: body), parse);
  Future<T> delete<T>(String path, T Function(dynamic) parse) => _run(() => dio.delete(path), parse);

  Future<Paged<T>> paged<T>(String path, T Function(Map<String, dynamic>) parse, {Map<String, dynamic>? query}) async {
    try {
      final res = await dio.get(path, queryParameters: _clean(query));
      return Paged.fromEnvelope(res.data, parse);
    } catch (e) {
      throw AppException.from(e);
    }
  }

  static Map<String, dynamic>? _clean(Map<String, dynamic>? q) =>
      q == null ? null : (Map.of(q)..removeWhere((_, v) => v == null || v == '' || (v is List && v.isEmpty)));
}

/// Adds the bearer token; on 401 refreshes once and retries. Being a
/// [QueuedInterceptor], concurrent 401s wait for the single in-flight refresh
/// and then retry with the new token instead of refreshing again.
class AuthInterceptor extends QueuedInterceptor {
  AuthInterceptor({required this.store, required this.dio, required this.refreshDio, this.onSessionExpired});

  final TokenStore store;
  final Dio dio;
  final Dio refreshDio;
  final void Function()? onSessionExpired;

  static const _retried = 'em_retried';
  static const _skip = ['/auth/login', '/auth/refresh', '/auth/register'];

  @override
  void onRequest(RequestOptions options, RequestInterceptorHandler handler) {
    final token = store.accessToken;
    if (token != null && options.headers['Authorization'] == null) options.headers['Authorization'] = 'Bearer $token';
    handler.next(options);
  }

  @override
  Future<void> onError(DioException err, ErrorInterceptorHandler handler) async {
    final req = err.requestOptions;
    if (err.response?.statusCode != 401 || req.extra[_retried] == true || _skip.any(req.path.startsWith)) {
      return handler.next(err);
    }
    final sent = req.headers['Authorization'];
    final current = store.accessToken;
    // Another request already refreshed while this one was waiting.
    if (current != null && sent != 'Bearer $current') return _retry(req, current, handler, err);

    final refresh = store.refreshToken;
    if (refresh == null) return handler.next(err);
    try {
      final res = await refreshDio.post('/auth/refresh', data: {'refreshToken': refresh});
      final data = (res.data as Map<String, dynamic>)['data'] as Map<String, dynamic>;
      final access = data['accessToken'] as String;
      await store.save(accessToken: access, refreshToken: (data['refreshToken'] as String?) ?? refresh);
      return await _retry(req, access, handler, err);
    } catch (_) {
      await store.clear();
      onSessionExpired?.call();
      return handler.next(err);
    }
  }

  Future<void> _retry(RequestOptions req, String token, ErrorInterceptorHandler handler, DioException err) async {
    try {
      final opts = req.copyWith(
        headers: {...req.headers, 'Authorization': 'Bearer $token'},
        extra: {...req.extra, _retried: true},
      );
      handler.resolve(await dio.fetch(opts));
    } on DioException catch (e) {
      handler.next(e);
    } catch (_) {
      handler.next(err);
    }
  }
}

Dio buildDio(String baseUrl) => Dio(
  BaseOptions(
    baseUrl: baseUrl,
    connectTimeout: const Duration(seconds: 12),
    receiveTimeout: const Duration(seconds: 20),
    headers: {'X-Client': 'mobile', 'Accept': 'application/json'},
  ),
);
