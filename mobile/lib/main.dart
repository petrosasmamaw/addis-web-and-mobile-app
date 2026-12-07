import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'app.dart';
import 'core/config/env.dart';
import 'core/providers.dart';
import 'core/storage/token_store.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  final env = await Env.load();
  final store = SecureTokenStore();
  await store.load();
  runApp(
    ProviderScope(
      // Screens show their own error state with Retry; no silent auto-retry.
      retry: (_, _) => null,
      overrides: [tokenStoreProvider.overrideWithValue(store)],
      child: ElectroMarketApp(env: env),
    ),
  );
}
