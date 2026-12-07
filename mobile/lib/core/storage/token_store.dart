import 'package:flutter_secure_storage/flutter_secure_storage.dart';

/// Access + refresh tokens. Reads are synchronous from an in-memory copy;
/// [load] fills it from storage once at startup.
abstract class TokenStore {
  String? get accessToken;
  String? get refreshToken;
  Future<void> load();
  Future<void> save({required String accessToken, required String refreshToken});
  Future<void> clear();
}

class SecureTokenStore implements TokenStore {
  SecureTokenStore([FlutterSecureStorage? storage]) : _storage = storage ?? const FlutterSecureStorage();

  final FlutterSecureStorage _storage;
  static const _kAccess = 'em_access';
  static const _kRefresh = 'em_refresh';
  String? _access;
  String? _refresh;

  @override
  String? get accessToken => _access;
  @override
  String? get refreshToken => _refresh;

  @override
  Future<void> load() async {
    try {
      _access = await _storage.read(key: _kAccess);
      _refresh = await _storage.read(key: _kRefresh);
    } catch (_) {
      // Corrupt keystore after reinstall: start logged out.
      await clear();
    }
  }

  @override
  Future<void> save({required String accessToken, required String refreshToken}) async {
    _access = accessToken;
    _refresh = refreshToken;
    // Memory is the source of truth for this run; persist without blocking the
    // UI (the first keystore write can take seconds on some devices).
    _pending = _pending
        .then((_) => _storage.write(key: _kAccess, value: accessToken))
        .then((_) => _storage.write(key: _kRefresh, value: refreshToken))
        .catchError((Object _) {});
  }

  Future<void> _pending = Future.value();

  @override
  Future<void> clear() async {
    _access = null;
    _refresh = null;
    _pending = _pending
        .then((_) => _storage.delete(key: _kAccess))
        .then((_) => _storage.delete(key: _kRefresh))
        .catchError((Object _) {});
    await _pending;
  }
}

class MemoryTokenStore implements TokenStore {
  @override
  String? accessToken;
  @override
  String? refreshToken;
  @override
  Future<void> load() async {}
  @override
  Future<void> save({required String accessToken, required String refreshToken}) async {
    this.accessToken = accessToken;
    this.refreshToken = refreshToken;
  }

  @override
  Future<void> clear() async {
    accessToken = null;
    refreshToken = null;
  }
}
