import 'package:flutter/material.dart';

/// Design tokens. Palette: Glacier (primary) · Navy (secondary) · Lemon (third),
/// matching palette-visualizer/index.html.
abstract final class AppColors {
  static const ink = Color(0xFF101D49); // Navy: text, dark surfaces
  static const inkSoft = Color(0xFF3A4670);
  static const muted = Color(0xFF6B7594);
  static const line = Color(0xFFE1E6F0);
  static const surface = Color(0xFFFFFFFF);
  static const canvas = Color(0xFFF6F8FC);
  static const volt = Color(0xFF82B0DB); // Glacier Blue: primary brand
  static const voltInk = Color(0xFF24507E); // primary dark: brand text, selected states
  static const voltTint = Color(0xFFE6F0F9); // primary light: tinted backgrounds
  static const link = Color(0xFF2F64A0);
  static const success = Color(0xFF15803D);
  static const successTint = Color(0xFFE8F5EC);
  static const warning = Color(0xFFB45309);
  static const warningTint = Color(0xFFFEF3E2);
  static const danger = Color(0xFFB91C1C);
  static const dangerTint = Color(0xFFFDECEC);
  static const accent = Color(0xFFF7EB8F); // Lemon: highlights on navy
  static const accentTint = Color(0xFFFDF9DD);
}

abstract final class AppSpacing {
  static const xs = 4.0;
  static const sm = 8.0;
  static const md = 12.0;
  static const lg = 16.0;
  static const xl = 24.0;
  static const xxl = 32.0;
  static const radius = 12.0;
  static const radiusLg = 16.0;
}

abstract final class AppText {
  static const _tab = [FontFeature.tabularFigures()];
  static const h1 = TextStyle(
    fontSize: 22,
    fontWeight: FontWeight.w800,
    letterSpacing: -0.3,
    height: 1.25,
    color: AppColors.ink,
  );
  static const h2 = TextStyle(fontSize: 17, fontWeight: FontWeight.w800, letterSpacing: -0.2, color: AppColors.ink);
  static const body = TextStyle(fontSize: 15, color: AppColors.inkSoft, height: 1.45);
  static const small = TextStyle(fontSize: 13, color: AppColors.muted);
  static const label = TextStyle(fontSize: 13.5, fontWeight: FontWeight.w600, color: AppColors.ink, height: 1.3);
  static const price = TextStyle(
    fontSize: 16,
    fontWeight: FontWeight.w800,
    color: AppColors.voltInk,
    fontFeatures: _tab,
  );
  static const priceLg = TextStyle(
    fontSize: 26,
    fontWeight: FontWeight.w800,
    color: AppColors.voltInk,
    fontFeatures: _tab,
  );
}

/// Soft brand gradient used behind product images and avatars.
const brandTintGradient = LinearGradient(
  begin: Alignment.topLeft,
  end: Alignment.bottomRight,
  colors: [AppColors.voltTint, AppColors.surface],
);

ThemeData buildAppTheme() {
  final scheme = ColorScheme.fromSeed(
    seedColor: AppColors.voltInk,
    primary: AppColors.voltInk,
    onPrimary: Colors.white,
    secondary: AppColors.volt,
    onSecondary: AppColors.ink,
    surface: AppColors.surface,
    onSurface: AppColors.ink,
    error: AppColors.danger,
  );
  const pill = StadiumBorder();
  const border = OutlineInputBorder(
    borderRadius: BorderRadius.all(Radius.circular(AppSpacing.radius)),
    borderSide: BorderSide(color: AppColors.line),
  );
  return ThemeData(
    useMaterial3: true,
    fontFamily: 'Inter',
    colorScheme: scheme,
    scaffoldBackgroundColor: AppColors.canvas,
    dividerTheme: const DividerThemeData(color: AppColors.line, space: 1, thickness: 1),
    appBarTheme: const AppBarTheme(
      backgroundColor: AppColors.canvas,
      foregroundColor: AppColors.ink,
      surfaceTintColor: Colors.transparent,
      elevation: 0,
      scrolledUnderElevation: 0.5,
      shadowColor: AppColors.line,
      centerTitle: false,
      titleTextStyle: TextStyle(fontFamily: 'Inter', fontSize: 18, fontWeight: FontWeight.w800, color: AppColors.ink),
    ),
    filledButtonTheme: FilledButtonThemeData(
      style: FilledButton.styleFrom(
        minimumSize: const Size(48, 50),
        shape: pill,
        backgroundColor: AppColors.volt,
        foregroundColor: AppColors.ink,
        disabledBackgroundColor: AppColors.line,
        textStyle: const TextStyle(fontFamily: 'Inter', fontWeight: FontWeight.w700, fontSize: 15),
      ),
    ),
    outlinedButtonTheme: OutlinedButtonThemeData(
      style: OutlinedButton.styleFrom(
        minimumSize: const Size(48, 50),
        shape: pill,
        backgroundColor: AppColors.surface,
        foregroundColor: AppColors.voltInk,
        side: const BorderSide(color: AppColors.line),
        textStyle: const TextStyle(fontFamily: 'Inter', fontWeight: FontWeight.w700),
      ),
    ),
    textButtonTheme: TextButtonThemeData(
      style: TextButton.styleFrom(
        foregroundColor: AppColors.voltInk,
        textStyle: const TextStyle(fontFamily: 'Inter', fontWeight: FontWeight.w700),
      ),
    ),
    floatingActionButtonTheme: const FloatingActionButtonThemeData(
      backgroundColor: AppColors.voltInk,
      foregroundColor: Colors.white,
      shape: StadiumBorder(),
      elevation: 3,
    ),
    inputDecorationTheme: const InputDecorationTheme(
      filled: true,
      fillColor: AppColors.surface,
      border: border,
      enabledBorder: border,
      hintStyle: TextStyle(color: AppColors.muted),
      focusedBorder: OutlineInputBorder(
        borderRadius: BorderRadius.all(Radius.circular(AppSpacing.radius)),
        borderSide: BorderSide(color: AppColors.voltInk, width: 1.5),
      ),
      contentPadding: EdgeInsets.symmetric(horizontal: 14, vertical: 14),
    ),
    chipTheme: ChipThemeData(
      backgroundColor: AppColors.surface,
      selectedColor: AppColors.voltInk,
      checkmarkColor: Colors.white,
      showCheckmark: false,
      side: const BorderSide(color: AppColors.line),
      padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 6),
      labelStyle: TextStyle(
        fontFamily: 'Inter',
        fontWeight: FontWeight.w600,
        fontSize: 13,
        color: WidgetStateColor.resolveWith((s) => s.contains(WidgetState.selected) ? Colors.white : AppColors.ink),
      ),
      shape: const StadiumBorder(),
    ),
    segmentedButtonTheme: SegmentedButtonThemeData(
      style: ButtonStyle(
        shape: const WidgetStatePropertyAll(StadiumBorder()),
        side: const WidgetStatePropertyAll(BorderSide(color: AppColors.line)),
        textStyle: const WidgetStatePropertyAll(
          TextStyle(fontFamily: 'Inter', fontWeight: FontWeight.w700, fontSize: 13),
        ),
        backgroundColor: WidgetStateProperty.resolveWith(
          (s) => s.contains(WidgetState.selected) ? AppColors.voltInk : AppColors.surface,
        ),
        foregroundColor: WidgetStateProperty.resolveWith(
          (s) => s.contains(WidgetState.selected) ? Colors.white : AppColors.ink,
        ),
      ),
    ),
    switchTheme: SwitchThemeData(
      trackColor: WidgetStateProperty.resolveWith((s) => s.contains(WidgetState.selected) ? AppColors.voltInk : null),
    ),
    bottomSheetTheme: const BottomSheetThemeData(
      backgroundColor: AppColors.surface,
      surfaceTintColor: Colors.transparent,
      showDragHandle: true,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(24))),
    ),
    snackBarTheme: SnackBarThemeData(
      behavior: SnackBarBehavior.floating,
      backgroundColor: AppColors.ink,
      actionTextColor: AppColors.accent,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(AppSpacing.radius)),
    ),
    cardTheme: CardThemeData(
      color: AppColors.surface,
      surfaceTintColor: Colors.transparent,
      elevation: 0,
      margin: EdgeInsets.zero,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(AppSpacing.radiusLg),
        side: const BorderSide(color: AppColors.line),
      ),
    ),
  );
}
