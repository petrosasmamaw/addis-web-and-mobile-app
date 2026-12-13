import '../../../core/network/api_client.dart';
import '../../../core/storage/token_store.dart';

String? _s(dynamic v) => v as String?;

class AccountStatus {
  const AccountStatus({required this.status, this.rejectionReason});
  final String status; // pending | approved | rejected | suspended
  final String? rejectionReason;
  bool get approved => status == 'approved';
}

class User {
  const User({
    required this.id,
    required this.role,
    required this.fullName,
    required this.phone,
    this.email,
    this.telegramUsername,
    this.address,
    this.city,
    this.avatarUrl,
    this.shopName,
    this.shopSlug,
    this.account,
  });

  final String id;
  final String role; // customer | shop | electrician | super_admin
  final String fullName;
  final String phone;
  final String? email;
  final String? telegramUsername;
  final String? address;
  final String? city;
  final String? avatarUrl;
  final String? shopName;
  final String? shopSlug;

  /// Review status of the shop or electrician profile; null for customers.
  final AccountStatus? account;

  bool get isShop => role == 'shop';
  bool get isElectrician => role == 'electrician';
  bool get isSuperAdmin => role == 'super_admin';
  bool get isProvider => isShop || isElectrician;

  factory User.fromJson(Map<String, dynamic> j) {
    final shop = j['shop'] as Map<String, dynamic>?;
    final el = j['electrician'] as Map<String, dynamic>?;
    final acc = shop ?? el;
    return User(
      id: j['id'] as String,
      role: j['role'] as String,
      fullName: j['fullName'] as String,
      phone: j['phone'] as String,
      email: _s(j['email']),
      telegramUsername: _s(j['telegramUsername']),
      address: _s(j['address']),
      city: _s(j['city']),
      avatarUrl: _s(j['avatarUrl']),
      shopName: _s(shop?['name']),
      shopSlug: _s(shop?['slug']),
      account: acc == null
          ? null
          : AccountStatus(status: acc['status'] as String, rejectionReason: _s(acc['rejectionReason'])),
    );
  }
}

class AuthRepository {
  AuthRepository(this._api, this._store);
  final Api _api;
  final TokenStore _store;

  bool get hasSession => _store.refreshToken != null;

  Future<User> _session(Map<String, dynamic> data) async {
    await _store.save(accessToken: data['accessToken'] as String, refreshToken: data['refreshToken'] as String);
    return User.fromJson(data['user'] as Map<String, dynamic>);
  }

  Future<User> login(String phone, String password) async => _session(
    await _api.post('/auth/login', (d) => d as Map<String, dynamic>, body: {'phone': phone, 'password': password}),
  );

  /// [role] is customer, shop or electrician; [fields] follow the contract.
  Future<User> register(String role, Map<String, dynamic> fields) async {
    final body = Map.of(fields)..removeWhere((_, v) => v == null || v == '');
    return _session(await _api.post('/auth/register/$role', (d) => d as Map<String, dynamic>, body: body));
  }

  Future<User> me() => _api.get('/auth/me', (d) => User.fromJson(d as Map<String, dynamic>));

  Future<User> updateMe(Map<String, dynamic> fields) =>
      _api.patch('/auth/me', (d) => User.fromJson(d as Map<String, dynamic>), body: fields);

  Future<void> changePassword(String current, String next) =>
      _api.patch('/auth/password', (_) {}, body: {'currentPassword': current, 'newPassword': next});

  Future<void> logout() async {
    try {
      await _api.post('/auth/logout', (_) {}, body: {'refreshToken': _store.refreshToken});
    } catch (_) {
      // Logging out offline still clears the device.
    }
    await _store.clear();
  }
}
