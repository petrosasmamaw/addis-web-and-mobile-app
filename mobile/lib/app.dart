import 'dart:ui' show PointerDeviceKind;

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'core/config/env.dart';
import 'core/router/router.dart';
import 'core/theme/app_theme.dart';
import 'l10n/app_localizations.dart';

class ElectroMarketApp extends ConsumerWidget {
  const ElectroMarketApp({super.key, required this.env});

  final Env env;

  @override
  Widget build(BuildContext context, WidgetRef ref) => MaterialApp.router(
    title: env.appName,
    debugShowCheckedModeBanner: false,
    theme: buildAppTheme(),
    // Let mouse/trackpad drags scroll and pull-to-refresh too (Chrome preview).
    scrollBehavior: const MaterialScrollBehavior().copyWith(dragDevices: PointerDeviceKind.values.toSet()),
    routerConfig: ref.watch(routerProvider),
    localizationsDelegates: AppLocalizations.localizationsDelegates,
    supportedLocales: AppLocalizations.supportedLocales,
  );
}
