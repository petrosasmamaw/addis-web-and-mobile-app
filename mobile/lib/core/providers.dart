import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'config/env.dart';
import 'network/api_client.dart';
import 'storage/token_store.dart';

/// Overridden in main() with the loaded store.
final tokenStoreProvider = Provider<TokenStore>((ref) => MemoryTokenStore());

/// Called by the interceptor when refresh fails; the session notifier listens.
final sessionExpiredProvider = Provider<SessionExpiredSignal>((ref) => SessionExpiredSignal());

class SessionExpiredSignal {
  void Function()? listener;
  void fire() => listener?.call();
}

final dioProvider = Provider<Dio>((ref) {
  final base = Env.instance.apiBaseUrl;
  final dio = buildDio(base);
  dio.interceptors.add(
    AuthInterceptor(
      store: ref.watch(tokenStoreProvider),
      dio: dio,
      refreshDio: buildDio(base),
      onSessionExpired: ref.watch(sessionExpiredProvider).fire,
    ),
  );
  return dio;
});

final apiProvider = Provider<Api>((ref) => Api(ref.watch(dioProvider)));
