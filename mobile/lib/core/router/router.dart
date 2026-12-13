import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../features/auth/data/auth_repository.dart';
import '../../features/auth/presentation/auth_screens.dart';
import '../../features/auth/presentation/session.dart';
import '../../features/billing/billing.dart';
import '../../features/catalog/data/models.dart';
import '../../features/catalog/presentation/catalog_screens.dart';
import '../../features/catalog/presentation/shop_screen.dart';
import '../../features/electricians/presentation/electrician_screens.dart';
import '../../features/favorites/presentation/favorites_screen.dart';
import '../../features/product/presentation/product_screens.dart';
import '../../features/profile/presentation/account_screens.dart';
import '../../features/profile/presentation/electrician_editor.dart';
import '../../features/shop_dashboard/presentation/shop_screens.dart';
import '../../l10n/app_localizations.dart';
import '../theme/app_theme.dart';

final _rootKey = GlobalKey<NavigatorState>();

/// Pure redirect rule so it can be reasoned about (and tested) without widgets.
String? authRedirect({required bool loading, required String? role, required Uri uri}) {
  final path = uri.path;
  if (loading) return path == '/splash' ? null : '/splash';
  if (path == '/splash') return '/';
  final provider = role == 'shop' || role == 'electrician';
  if (role == 'super_admin' && path.startsWith('/dashboard')) return '/';
  final needsAuth =
      path == '/saved' || path.startsWith('/dashboard') || path == '/account/edit' || path == '/account/password';
  if (role == null && needsAuth) return Uri(path: '/login', queryParameters: {'next': uri.toString()}).toString();
  if (path.startsWith('/dashboard') && !provider) return '/';
  if (path.startsWith('/dashboard/products') && role != 'shop') return '/dashboard';
  if (path == '/dashboard/profile' && role != 'electrician') return '/dashboard';
  return null;
}

final routerProvider = Provider<GoRouter>((ref) {
  final refresh = ValueNotifier(0);
  // Re-run redirects only when something they read changes (role / loading).
  String key(AsyncValue<User?>? s) => '${s?.isLoading == true && s?.hasValue != true}:${s?.value?.role}';
  ref.listen(sessionProvider, (prev, next) {
    if (key(prev) != key(next)) refresh.value++;
  });
  ref.onDispose(refresh.dispose);

  return GoRouter(
    navigatorKey: _rootKey,
    initialLocation: '/splash',
    refreshListenable: refresh,
    redirect: (context, state) {
      final s = ref.read(sessionProvider);
      return authRedirect(loading: s.isLoading && !s.hasValue, role: s.value?.role, uri: state.uri);
    },
    routes: [
      GoRoute(path: '/splash', builder: (_, _) => const SplashScreen()),
      GoRoute(
        path: '/login',
        builder: (_, s) => _AuthWithNav(next: s.uri.queryParameters['next'], child: const LoginScreen()),
      ),
      GoRoute(
        path: '/register',
        builder: (_, s) => _AuthWithNav(
          next: s.uri.queryParameters['next'],
          child: RegisterScreen(role: s.uri.queryParameters['role']),
        ),
      ),
      GoRoute(path: '/search', builder: (_, _) => const SearchScreen()),
      GoRoute(
        path: '/product/:id',
        builder: (_, s) => ProductDetailScreen(idOrSlug: s.pathParameters['id']!),
      ),
      GoRoute(
        path: '/electricians/:id',
        builder: (_, s) => ElectricianDetailScreen(id: s.pathParameters['id']!),
      ),
      GoRoute(
        path: '/shops/:slug',
        builder: (_, s) => ShopScreen(slug: s.pathParameters['slug']!),
      ),
      GoRoute(path: '/account/edit', builder: (_, _) => const EditAccountScreen()),
      GoRoute(path: '/account/password', builder: (_, _) => const PasswordScreen()),
      GoRoute(path: '/dashboard/products/new', builder: (_, _) => const ProductFormScreen()),
      GoRoute(
        path: '/dashboard/products/:id',
        builder: (_, s) => ProductFormScreen(id: s.pathParameters['id']),
      ),
      GoRoute(path: '/dashboard/profile', builder: (_, _) => const ElectricianEditorScreen()),
      GoRoute(path: payPath, builder: (_, _) => const PaymentScreen()),
      StatefulShellRoute.indexedStack(
        builder: (_, _, shell) => _Shell(shell: shell),
        branches: [
          StatefulShellBranch(
            routes: [GoRoute(path: '/', builder: (_, _) => const HomeScreen())],
          ),
          StatefulShellBranch(
            routes: [
              GoRoute(
                path: '/browse',
                builder: (_, s) {
                  final q = s.uri.queryParameters;
                  return BrowseScreen(
                    initial: ProductFilter(q: q['q'], category: q['category']),
                  );
                },
              ),
            ],
          ),
          StatefulShellBranch(
            routes: [GoRoute(path: '/electricians', builder: (_, _) => const ElectriciansScreen())],
          ),
          StatefulShellBranch(
            routes: [
              GoRoute(path: '/saved', builder: (_, _) => const FavoritesScreen()),
              GoRoute(path: '/dashboard', builder: (_, _) => const DashboardScreen()),
            ],
          ),
          StatefulShellBranch(
            routes: [GoRoute(path: '/account', builder: (_, _) => const AccountScreen())],
          ),
        ],
      ),
    ],
  );
});

class _Shell extends StatelessWidget {
  const _Shell({required this.shell});
  final StatefulNavigationShell shell;

  @override
  Widget build(BuildContext context) => Scaffold(
    body: shell,
    bottomNavigationBar: MainNavBar(
      currentIndex: shell.currentIndex,
      onBranch: (i) => shell.goBranch(i, initialLocation: i == shell.currentIndex),
    ),
  );
}

/// Login / register keep the same bottom bar so the tabs never disappear.
/// The highlighted tab is the one that asked for sign-in (Saved, Dashboard or Account).
class _AuthWithNav extends StatelessWidget {
  const _AuthWithNav({required this.child, this.next});
  final Widget child;
  final String? next;

  static const _paths = ['/', '/browse', '/electricians', '/saved', '/account'];

  @override
  Widget build(BuildContext context) {
    final n = next ?? '';
    final index = n.startsWith('/saved') || n.startsWith('/dashboard') ? 3 : 4;
    return Scaffold(
      body: child,
      bottomNavigationBar: MainNavBar(currentIndex: index, onBranch: (i) => context.go(_paths[i])),
    );
  }
}

/// The app's five tabs. Tab 3 is Dashboard for shops/electricians and Saved for everyone else.
class MainNavBar extends ConsumerWidget {
  const MainNavBar({super.key, required this.currentIndex, required this.onBranch});
  final int currentIndex;
  final void Function(int index) onBranch;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = AppLocalizations.of(context);
    final provider = ref.watch(currentUserProvider)?.isProvider == true;
    void select(int i) {
      if (i == 3) return context.go(provider ? '/dashboard' : '/saved');
      onBranch(i);
    }

    final items = [
      (Icons.home_outlined, Icons.home_rounded, l.navHome),
      (Icons.grid_view_outlined, Icons.grid_view_rounded, l.navBrowse),
      (Icons.engineering_outlined, Icons.engineering, l.navElectricians),
      provider
          ? (Icons.dashboard_outlined, Icons.dashboard_rounded, l.navDashboard)
          : (Icons.favorite_border_rounded, Icons.favorite_rounded, l.navSaved),
      (Icons.person_outline_rounded, Icons.person_rounded, l.navAccount),
    ];
    return AppNavBar(
      children: [
        for (var i = 0; i < items.length; i++)
          _NavItem(
            icon: items[i].$1,
            selectedIcon: items[i].$2,
            label: items[i].$3,
            selected: i == currentIndex,
            onTap: () => select(i),
          ),
      ],
    );
  }
}

/// White bottom bar with a top hairline; the active tab gets a short brand underline.
class AppNavBar extends StatelessWidget {
  const AppNavBar({super.key, required this.children});
  final List<Widget> children;

  @override
  Widget build(BuildContext context) => DecoratedBox(
    decoration: const BoxDecoration(
      color: AppColors.surface,
      border: Border(top: BorderSide(color: AppColors.line)),
    ),
    child: SafeArea(
      top: false,
      child: SizedBox(
        height: 66,
        child: Row(children: [for (final c in children) Expanded(child: c)]),
      ),
    ),
  );
}

class _NavItem extends StatelessWidget {
  const _NavItem({
    required this.icon,
    required this.selectedIcon,
    required this.label,
    required this.selected,
    required this.onTap,
  });
  final IconData icon, selectedIcon;
  final String label;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final color = selected ? AppColors.voltInk : AppColors.muted;
    return Semantics(
      selected: selected,
      button: true,
      child: InkWell(
        onTap: onTap,
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(selected ? selectedIcon : icon, color: color, size: 24),
            const SizedBox(height: 3),
            Text(
              label,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: TextStyle(fontSize: 11, fontWeight: selected ? FontWeight.w800 : FontWeight.w600, color: color),
            ),
            const SizedBox(height: 4),
            AnimatedContainer(
              duration: const Duration(milliseconds: 200),
              width: selected ? 26 : 0,
              height: 3,
              decoration: BoxDecoration(color: AppColors.voltInk, borderRadius: BorderRadius.circular(2)),
            ),
          ],
        ),
      ),
    );
  }
}
