import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/api_client.dart';
import '../../../core/providers.dart';
import '../data/auth_repository.dart';

final authRepoProvider = Provider((ref) => AuthRepository(ref.watch(apiProvider), ref.watch(tokenStoreProvider)));

/// The signed-in user, or null for guests. Loading while the splash restores it.
class SessionNotifier extends AsyncNotifier<User?> {
  AuthRepository get _repo => ref.read(authRepoProvider);

  @override
  Future<User?> build() async {
    ref.read(sessionExpiredProvider).listener = () => state = const AsyncData(null);
    if (!_repo.hasSession) return null;
    try {
      return await _repo.me();
    } on AppException catch (e) {
      // Offline at launch: keep the tokens, continue as guest until next refresh.
      if (e.isUnauthenticated) await ref.read(tokenStoreProvider).clear();
      return null;
    }
  }

  Future<void> login(String phone, String password) async => state = AsyncData(await _repo.login(phone, password));

  Future<void> register(String role, Map<String, dynamic> fields) async =>
      state = AsyncData(await _repo.register(role, fields));

  Future<void> refresh() async {
    try {
      state = AsyncData(await _repo.me());
    } catch (_) {}
  }

  void set(User user) => state = AsyncData(user);

  Future<void> logout() async {
    await _repo.logout();
    state = const AsyncData(null);
  }
}

final sessionProvider = AsyncNotifierProvider<SessionNotifier, User?>(SessionNotifier.new);
final currentUserProvider = Provider<User?>((ref) => ref.watch(sessionProvider).value);
