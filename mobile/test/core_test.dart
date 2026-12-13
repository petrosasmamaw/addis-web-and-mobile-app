import 'dart:async';
import 'dart:convert';
import 'dart:typed_data';

import 'package:dio/dio.dart';
import 'package:electro_market/core/config/env.dart';
import 'package:electro_market/core/network/api_client.dart';
import 'package:electro_market/core/router/router.dart';
import 'package:electro_market/core/storage/token_store.dart';
import 'package:electro_market/core/utils/format.dart';
import 'package:electro_market/features/auth/data/auth_repository.dart';
import 'package:electro_market/features/catalog/data/models.dart';
import 'package:flutter_test/flutter_test.dart';

/// Fake backend: 401 unless the bearer token is `fresh`; counts refresh calls.
class FakeAdapter implements HttpClientAdapter {
  int refreshCalls = 0;
  bool refreshFails = false;

  ResponseBody _json(int status, Object body) => ResponseBody.fromString(jsonEncode(body), status,
      headers: {Headers.contentTypeHeader: [Headers.jsonContentType]});

  @override
  Future<ResponseBody> fetch(RequestOptions o, Stream<Uint8List>? body, Future<void>? cancel) async {
    await Future<void>.delayed(const Duration(milliseconds: 10));
    if (o.path == '/auth/refresh') {
      refreshCalls++;
      if (refreshFails) {
        return _json(401, {'success': false, 'error': {'code': 'UNAUTHENTICATED', 'message': 'Expired'}});
      }
      return _json(200, {'success': true, 'data': {'accessToken': 'fresh', 'refreshToken': 'r2', 'user': {}}});
    }
    if (o.headers['Authorization'] != 'Bearer fresh') {
      return _json(401, {'success': false, 'error': {'code': 'UNAUTHENTICATED', 'message': 'Token expired'}});
    }
    return _json(200, {'success': true, 'data': {'ok': o.path}});
  }

  @override
  void close({bool force = false}) {}
}

void main() {
  group('Env.fromMap', () {
    test('parses a valid config and trims the trailing slash', () {
      final env = Env.fromMap({'API_BASE_URL': 'http://10.0.2.2:5050/api/v1/', 'DEFAULT_CURRENCY': 'ETB'});
      expect(env.apiBaseUrl, 'http://10.0.2.2:5050/api/v1');
    });
    test('rejects a missing API URL', () => expect(() => Env.fromMap({}), throwsStateError));
  });

  group('phone formatting', () {
    test('normalizes every accepted Ethiopian form', () {
      for (final input in ['0911223344', '911223344', '+251911223344', '251911223344', '0911 22 33 44', '091-122-3344']) {
        expect(normalizePhone(input), '+251911223344', reason: input);
      }
      expect(normalizePhone('0711223344'), '+251711223344');
    });
    test('rejects invalid numbers', () {
      for (final input in ['', '0811223344', '09112233', '+2519112233445', 'abc']) {
        expect(normalizePhone(input), isNull, reason: input);
      }
    });
    test('formats the stored form for display', () {
      expect(formatPhone('+251911223344'), '+251 91 122 3344');
      expect(formatPhone('12345'), '12345');
    });
    test('telegram handle, price and thumbnails', () {
      expect(telegramHandle('@abebe'), 'abebe');
      expect(telegramHandle('https://t.me/abebe'), 'abebe');
      expect(formatPrice(12500, 'ETB'), '12,500 ETB');
      expect(formatPrice(99.5, 'ETB'), '99.50 ETB');
      expect(thumb('https://res.cloudinary.com/x/image/upload/v1/a.jpg', width: 200),
          'https://res.cloudinary.com/x/image/upload/c_limit,w_200,q_auto,f_auto/v1/a.jpg');
    });
  });

  group('repository JSON parsing', () {
    final card = {
      'id': 'p1', 'slug': 'cable-2-5', 'title': 'Cable 2.5mm', 'price': '1250.00', 'currency': 'ETB',
      'isNegotiable': true, 'condition': 'new', 'stockStatus': 'low_stock', 'coverImage': null, 'brand': 'Nexans',
      'shop': {'name': 'Volt Shop', 'slug': 'volt-shop', 'city': 'Addis Ababa'}, 'createdAt': '2026-01-01',
    };

    test('paged product cards (price as string numeric)', () {
      final page = Paged.fromEnvelope({
        'success': true,
        'data': [card],
        'meta': {'page': 1, 'limit': 20, 'total': 21, 'totalPages': 2},
      }, ProductCard.fromJson);
      expect(page.items.single.price, 1250.0);
      expect(page.items.single.shop.slug, 'volt-shop');
      expect(page.hasMore, isTrue);
    });

    test('product detail picks the primary image as cover and sorts images', () {
      final d = ProductDetail.fromJson({
        ...card,
        'images': [
          {'id': 'b', 'url': 'u2', 'position': 1, 'isPrimary': true},
          {'id': 'a', 'url': 'u1', 'position': 0, 'isPrimary': false},
        ],
        'specs': {'Length': '100 m'},
        'category': {'id': 3, 'name': 'Cables', 'slug': 'cables'},
        'shop': {'name': 'Volt Shop', 'slug': 'volt-shop', 'city': 'Addis', 'logoUrl': null},
        'isFavorite': true,
      });
      expect(d.images.map((i) => i.id), ['a', 'b']);
      expect(d.card.coverImage, 'u2');
      expect(d.specs['Length'], '100 m');
      expect(d.isFavorite, isTrue);
    });

    test('user with shop status, category tree, electrician', () {
      final u = User.fromJson({
        'id': 'u1', 'role': 'shop', 'fullName': 'Abebe', 'phone': '+251911223344',
        'shop': {'id': 's', 'name': 'Volt', 'slug': 'volt', 'status': 'rejected', 'rejectionReason': 'Blurry logo'},
      });
      expect(u.isShop, isTrue);
      expect(u.account!.status, 'rejected');
      expect(u.account!.rejectionReason, 'Blurry logo');

      final c = Category.fromJson({
        'id': 1, 'name': 'Lighting', 'slug': 'lighting',
        'children': [{'id': 2, 'name': 'Bulbs', 'slug': 'bulbs'}],
      });
      expect(c.children.single.slug, 'bulbs');

      final e = ElectricianCard.fromJson({
        'id': 'e1', 'fullName': 'Kebede', 'isAvailable': true, 'yearsExperience': 7,
        'skills': [{'id': 1, 'name': 'Wiring', 'slug': 'wiring'}],
        'portfolio': [{'url': 'x', 'publicId': 'p'}],
      });
      expect(e.skills.single.name, 'Wiring');
      expect(e.portfolio, ['x']);
    });

    test('error envelope maps to AppException with field errors', () {
      final err = DioException(
        requestOptions: RequestOptions(path: '/x'),
        type: DioExceptionType.badResponse,
        response: Response(requestOptions: RequestOptions(path: '/x'), statusCode: 422, data: {
          'success': false,
          'error': {
            'code': 'VALIDATION_ERROR',
            'message': 'Phone number is invalid',
            'details': [{'field': 'phone', 'message': 'Invalid'}],
          },
        }),
      );
      final e = AppException.from(err);
      expect(e.code, 'VALIDATION_ERROR');
      expect(e.fields['phone'], 'Invalid');
      final offline =
          AppException.from(DioException(requestOptions: RequestOptions(path: '/x'), type: DioExceptionType.connectionError));
      expect(offline.isNetwork, isTrue);
    });
  });

  group('refresh interceptor', () {
    late FakeAdapter adapter;
    late MemoryTokenStore store;
    late Api api;
    var expired = 0;

    setUp(() async {
      adapter = FakeAdapter();
      store = MemoryTokenStore();
      await store.save(accessToken: 'stale', refreshToken: 'r1');
      expired = 0;
      final dio = buildDio('http://test')..httpClientAdapter = adapter;
      final refreshDio = buildDio('http://test')..httpClientAdapter = adapter;
      dio.interceptors.add(AuthInterceptor(store: store, dio: dio, refreshDio: refreshDio, onSessionExpired: () => expired++));
      api = Api(dio);
    });

    test('refreshes once for concurrent 401s and retries all of them', () async {
      final results = await Future.wait([
        for (var i = 0; i < 5; i++) api.get('/r$i', (d) => (d as Map)['ok']),
      ]);
      expect(results, ['/r0', '/r1', '/r2', '/r3', '/r4']);
      expect(adapter.refreshCalls, 1);
      expect(store.accessToken, 'fresh');
      expect(store.refreshToken, 'r2');
    });

    test('failed refresh clears tokens and signals session expiry', () async {
      adapter.refreshFails = true;
      await expectLater(
        api.get('/me', (d) => d),
        throwsA(isA<AppException>().having((e) => e.code, 'code', 'UNAUTHENTICATED')),
      );
      expect(store.refreshToken, isNull);
      expect(expired, 1);
    });
  });

  group('router redirect', () {
    Uri u(String s) => Uri.parse(s);
    test('splash while restoring, then home', () {
      expect(authRedirect(loading: true, role: null, uri: u('/browse')), '/splash');
      expect(authRedirect(loading: false, role: null, uri: u('/splash')), '/');
    });
    test('guests are sent to login with next', () {
      expect(authRedirect(loading: false, role: null, uri: u('/saved')), '/login?next=%2Fsaved');
      expect(authRedirect(loading: false, role: null, uri: u('/browse')), isNull);
    });
    test('role gates', () {
      expect(authRedirect(loading: false, role: 'customer', uri: u('/dashboard')), '/');
      expect(authRedirect(loading: false, role: 'electrician', uri: u('/dashboard/products/new')), '/dashboard');
      expect(authRedirect(loading: false, role: 'shop', uri: u('/dashboard/products/new')), isNull);
      expect(authRedirect(loading: false, role: 'super_admin', uri: u('/dashboard')), '/');
    });
  });
}
