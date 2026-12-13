import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/widgets/app_refresh.dart';
import '../../../core/network/api_client.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/utils/format.dart';
import '../../../core/widgets/brand_ui.dart';
import '../../../core/widgets/cards.dart';
import '../../../core/widgets/states.dart';
import '../../../l10n/app_localizations.dart';
import '../../auth/presentation/auth_screens.dart' show AuthShowcase;
import '../../auth/presentation/session.dart';
import '../../../core/widgets/loading.dart';

class AccountScreen extends ConsumerWidget {
  const AccountScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = AppLocalizations.of(context);
    final user = ref.watch(currentUserProvider);
    if (user == null) return const _GuestAccount();
    final roleLabel = switch (user.role) {
      'shop' => 'Shop owner',
      'electrician' => 'Electrician',
      'super_admin' => 'Admin',
      _ => 'Customer',
    };
    return Scaffold(
      body: AppRefresh(
        onRefresh: ref.read(sessionProvider.notifier).refresh,
        child: ListView(
          padding: const EdgeInsets.only(bottom: AppSpacing.xxl),
          physics: const AlwaysScrollableScrollPhysics(),
          children: [
            NavyHero(
              eyebrow: roleLabel,
              title: user.isShop && (user.shopName ?? '').isNotEmpty ? user.shopName! : user.fullName,
              subtitle: [
                if (user.isShop && (user.shopName ?? '').isNotEmpty) user.fullName,
                formatPhone(user.phone),
              ].join(' · '),
              leading: Container(
                padding: const EdgeInsets.all(3),
                decoration: const BoxDecoration(color: AppColors.accent, shape: BoxShape.circle),
                child: Avatar(url: user.avatarUrl, name: user.fullName, size: 58),
              ),
              actions: [
                HeroIconButton(
                  icon: Icons.edit_outlined,
                  tooltip: 'Edit profile',
                  onPressed: () => context.push('/account/edit'),
                ),
              ],
              child: Wrap(
                spacing: 8,
                runSpacing: 8,
                children: [
                  StatusPill(
                    user.isSuperAdmin
                        ? 'super_admin'
                        : (user.role == 'customer' ? 'customer' : (user.account?.status ?? user.role)),
                  ),
                  if ((user.city ?? '').isNotEmpty) HeroChip(Icons.place_outlined, user.city!),
                  if ((user.telegramUsername ?? '').isNotEmpty)
                    HeroChip(Icons.send_outlined, '@${user.telegramUsername}'),
                ],
              ),
            ),
            if (user.isSuperAdmin) const AdminWebOnlyBanner(),
            StatusBanner(user),
            if (user.isProvider) ...[
              const SectionHeader('Your business'),
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: AppSpacing.lg),
                child: MenuCard([
                  MenuRow(
                    icon: Icons.space_dashboard_outlined,
                    label: 'Dashboard',
                    subtitle: user.isShop ? 'Products, views and contacts' : 'Availability, views and contacts',
                    onTap: () => context.go('/dashboard'),
                  ),
                  if (user.isShop)
                    MenuRow(
                      icon: Icons.add_box_outlined,
                      label: 'Add a product',
                      onTap: () => context.push('/dashboard/products/new'),
                    ),
                  if (user.isShop && (user.shopSlug ?? '').isNotEmpty)
                    MenuRow(
                      icon: Icons.storefront_outlined,
                      label: 'View my public shop',
                      onTap: () => context.push('/shops/${user.shopSlug}'),
                    ),
                  if (user.isElectrician)
                    MenuRow(
                      icon: Icons.engineering_outlined,
                      label: 'Edit electrician profile',
                      subtitle: 'Skills, area served and photos',
                      onTap: () => context.push('/dashboard/profile'),
                    ),
                ]),
              ),
            ],
            const SectionHeader('Settings'),
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: AppSpacing.lg),
              child: Column(
                children: [
                  MenuCard([
                    MenuRow(
                      icon: Icons.person_outline_rounded,
                      label: 'Edit profile',
                      onTap: () => context.push('/account/edit'),
                    ),
                    MenuRow(
                      icon: Icons.lock_outline_rounded,
                      label: 'Change password',
                      onTap: () => context.push('/account/password'),
                    ),
                    if (user.role == 'customer')
                      MenuRow(
                        icon: Icons.favorite_border_rounded,
                        label: l.navSaved,
                        onTap: () => context.go('/saved'),
                      ),
                  ]),
                  MenuCard([
                    MenuRow(
                      key: const Key('logout'),
                      icon: Icons.logout_rounded,
                      label: l.logout,
                      danger: true,
                      onTap: () async {
                        await ref.read(sessionProvider.notifier).logout();
                        if (context.mounted) context.go('/');
                      },
                    ),
                  ]),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// Small glass chip on the navy hero (city, Telegram).
class EditAccountScreen extends ConsumerStatefulWidget {
  const EditAccountScreen({super.key});
  @override
  ConsumerState<EditAccountScreen> createState() => _EditAccountState();
}

class _EditAccountState extends ConsumerState<EditAccountScreen> {
  final _form = GlobalKey<FormState>();
  late final Map<String, TextEditingController> _c;
  bool _busy = false;
  Map<String, String> _errors = {};

  @override
  void initState() {
    super.initState();
    final u = ref.read(currentUserProvider);
    _c = {
      'fullName': TextEditingController(text: u?.fullName),
      'telegramUsername': TextEditingController(text: u?.telegramUsername),
      'address': TextEditingController(text: u?.address),
      'city': TextEditingController(text: u?.city),
      'email': TextEditingController(text: u?.email),
    };
  }

  Future<void> _save() async {
    if (!_form.currentState!.validate()) return;
    setState(() {
      _busy = true;
      _errors = {};
    });
    try {
      String? t(String k) => _c[k]!.text.trim().isEmpty ? null : _c[k]!.text.trim();
      final user = await ref.read(authRepoProvider).updateMe({
        'fullName': t('fullName'),
        'telegramUsername': t('telegramUsername') == null ? null : telegramHandle(t('telegramUsername')!),
        'address': t('address'),
        'city': t('city'),
        'email': t('email'),
      });
      ref.read(sessionProvider.notifier).set(user);
      if (mounted) {
        showSnack(context, 'Profile saved');
        context.pop();
      }
    } catch (e) {
      final ex = AppException.from(e);
      if (mounted) {
        setState(() => _errors = ex.fields);
        showSnack(context, ex.message, error: true);
      }
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    backgroundColor: AppColors.canvas,
    appBar: const NavyAppBar(title: 'Edit profile'),
    body: Form(
      key: _form,
      child: ListView(
        padding: const EdgeInsets.all(AppSpacing.lg),
        children: [
          for (final (title, icon, fields) in [
            (
              'About you',
              Icons.person_outline_rounded,
              [('fullName', 'Full name', Icons.badge_outlined), ('email', 'Email', Icons.alternate_email_rounded)],
            ),
            (
              'Contact & location',
              Icons.place_outlined,
              [
                ('telegramUsername', 'Telegram username', Icons.send_outlined),
                ('address', 'Address', Icons.home_outlined),
                ('city', 'City', Icons.location_city_outlined),
              ],
            ),
          ])
            SectionCard(
              title: title,
              icon: icon,
              child: Column(
                children: [
                  for (final (i, (k, label, fieldIcon)) in fields.indexed)
                    Padding(
                      padding: EdgeInsets.only(top: i == 0 ? 0 : AppSpacing.md),
                      child: TextFormField(
                        controller: _c[k],
                        keyboardType: k == 'email' ? TextInputType.emailAddress : null,
                        decoration: InputDecoration(
                          labelText: label,
                          errorText: _errors[k],
                          prefixIcon: Icon(fieldIcon, color: AppColors.voltInk),
                        ),
                        validator: k == 'fullName' ? (v) => (v ?? '').trim().length < 2 ? 'Required' : null : null,
                      ),
                    ),
                ],
              ),
            ),
        ],
      ),
    ),
    bottomNavigationBar: BottomActionBar(
      child: FilledButton(
        onPressed: _busy ? null : _save,
        child: BusyLabel(busy: _busy, child: Text(AppLocalizations.of(context).save)),
      ),
    ),
  );
}

class PasswordScreen extends ConsumerStatefulWidget {
  const PasswordScreen({super.key});
  @override
  ConsumerState<PasswordScreen> createState() => _PasswordState();
}

class _PasswordState extends ConsumerState<PasswordScreen> {
  final _form = GlobalKey<FormState>();
  final _current = TextEditingController();
  final _next = TextEditingController();
  bool _busy = false;

  Future<void> _save() async {
    if (!_form.currentState!.validate()) return;
    setState(() => _busy = true);
    try {
      await ref.read(authRepoProvider).changePassword(_current.text, _next.text);
      if (mounted) {
        showSnack(context, 'Password changed');
        context.pop();
      }
    } catch (e) {
      if (mounted) showSnack(context, AppException.from(e).message, error: true);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    backgroundColor: AppColors.canvas,
    appBar: const NavyAppBar(title: 'Change password'),
    body: Form(
      key: _form,
      child: ListView(
        padding: const EdgeInsets.all(AppSpacing.lg),
        children: [
          SectionCard(
            title: 'Password',
            icon: Icons.lock_outline_rounded,
            subtitle: 'Use at least 8 characters with letters and numbers.',
            child: Column(
              children: [
                TextFormField(
                  controller: _current,
                  obscureText: true,
                  decoration: const InputDecoration(
                    labelText: 'Current password',
                    prefixIcon: Icon(Icons.lock_outline_rounded, color: AppColors.voltInk),
                  ),
                  validator: (v) => (v ?? '').isEmpty ? 'Required' : null,
                ),
                const SizedBox(height: AppSpacing.lg),
                TextFormField(
                  controller: _next,
                  obscureText: true,
                  decoration: const InputDecoration(
                    labelText: 'New password',
                    prefixIcon: Icon(Icons.key_rounded, color: AppColors.voltInk),
                  ),
                  validator: (v) {
                    final e = passwordError(v ?? '');
                    return e.isEmpty ? null : e;
                  },
                ),
              ],
            ),
          ),
        ],
      ),
    ),
    bottomNavigationBar: BottomActionBar(
      child: FilledButton(
        onPressed: _busy ? null : _save,
        child: BusyLabel(busy: _busy, child: Text(AppLocalizations.of(context).save)),
      ),
    ),
  );
}

/// Account tab for guests: an animated navy welcome panel with the Log in / Create account
/// buttons centred, then what an account gives you, then the same brand panel as the login page.
class _GuestAccount extends ConsumerStatefulWidget {
  const _GuestAccount();
  @override
  ConsumerState<_GuestAccount> createState() => _GuestAccountState();
}

class _GuestAccountState extends ConsumerState<_GuestAccount> with SingleTickerProviderStateMixin {
  late final _c = AnimationController(vsync: this, duration: const Duration(seconds: 6))..repeat();

  @override
  void dispose() {
    _c.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);
    return Scaffold(
      backgroundColor: AppColors.canvas,
      body: AppRefresh(
        onRefresh: ref.read(sessionProvider.notifier).refresh,
        child: ListView(
          padding: EdgeInsets.zero,
          physics: const AlwaysScrollableScrollPhysics(),
          children: [
            _hero(context, l),
            const SectionHeader('What you get with an account'),
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: AppSpacing.lg),
              child: Column(
                children: [
                  _JoinCard(
                    icon: Icons.favorite_rounded,
                    title: 'Save items you like',
                    text: 'Keep a list of products and find them again fast.',
                    action: 'Log in',
                    onTap: () => context.push('/login?next=/saved'),
                  ),
                  _JoinCard(
                    icon: Icons.storefront_rounded,
                    title: 'Sell on Electro Market',
                    text: 'Open a shop and reach buyers near you.',
                    action: 'Register as shop',
                    onTap: () => context.push('/register?role=shop'),
                  ),
                  _JoinCard(
                    icon: Icons.engineering_rounded,
                    title: 'Get hired as an electrician',
                    text: 'Create your profile and get calls from customers.',
                    action: 'Register as electrician',
                    accent: true,
                    onTap: () => context.push('/register?role=electrician'),
                  ),
                ],
              ),
            ),
            const Padding(
              padding: EdgeInsets.only(top: AppSpacing.sm, bottom: AppSpacing.lg),
              child: AuthShowcase(),
            ),
          ],
        ),
      ),
    );
  }

  Widget _hero(BuildContext context, AppLocalizations l) => ClipRRect(
    borderRadius: const BorderRadius.vertical(bottom: Radius.circular(28)),
    child: Container(
      decoration: const BoxDecoration(
        gradient: LinearGradient(
          colors: [AppColors.voltInk, AppColors.ink],
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
        ),
      ),
      child: Stack(
        children: [
          // Drifting shapes fill the hero; the stack takes its height from the content.
          Positioned.fill(
            child: AnimatedBuilder(
              animation: _c,
              builder: (_, _) {
                final a = _c.value * 2 * math.pi;
                return Stack(
                  children: [
                    Positioned(
                      top: -50 + 10 * math.sin(a),
                      right: -40 + 12 * math.cos(a),
                      child: _blob(170, AppColors.volt, 0.16),
                    ),
                    Positioned(
                      bottom: -40 + 8 * math.cos(a),
                      left: -30 + 10 * math.sin(a),
                      child: _blob(130, AppColors.accent, 0.10),
                    ),
                    Positioned(top: 120 + 6 * math.sin(a * 2), left: 40, child: _blob(10, AppColors.accent, 0.6)),
                    Positioned(top: 70 + 6 * math.cos(a * 2), right: 56, child: _blob(14, AppColors.volt, 0.5)),
                  ],
                );
              },
            ),
          ),
          SafeArea(
            bottom: false,
            child: Padding(
              padding: const EdgeInsets.fromLTRB(AppSpacing.xl, 36, AppSpacing.xl, 32),
              child: Column(
                children: [
                  // Profile badge with a soft pulsing ring.
                  AnimatedBuilder(
                    animation: _c,
                    builder: (_, child) {
                      final p = (_c.value * 2) % 1;
                      return Stack(
                        alignment: Alignment.center,
                        children: [
                          Container(
                            width: 84 + 30 * p,
                            height: 84 + 30 * p,
                            decoration: BoxDecoration(
                              shape: BoxShape.circle,
                              border: Border.all(color: AppColors.accent.withValues(alpha: 0.5 * (1 - p)), width: 2),
                            ),
                          ),
                          child!,
                        ],
                      );
                    },
                    child: Container(
                      width: 84,
                      height: 84,
                      padding: const EdgeInsets.all(3),
                      decoration: const BoxDecoration(
                        shape: BoxShape.circle,
                        gradient: LinearGradient(colors: [AppColors.accent, AppColors.volt]),
                      ),
                      child: Container(
                        decoration: const BoxDecoration(shape: BoxShape.circle, color: AppColors.ink),
                        child: const Icon(Icons.person_rounded, size: 40, color: AppColors.accent),
                      ),
                    ),
                  ),
                  const SizedBox(height: 18),
                  const Text(
                    'ELECTRO MARKET',
                    style: TextStyle(
                      color: AppColors.accent,
                      fontSize: 11,
                      fontWeight: FontWeight.w800,
                      letterSpacing: 1.6,
                    ),
                  ),
                  const SizedBox(height: 6),
                  const Text(
                    'Welcome, guest',
                    textAlign: TextAlign.center,
                    style: TextStyle(color: Colors.white, fontSize: 24, fontWeight: FontWeight.w800, height: 1.15),
                  ),
                  const SizedBox(height: 6),
                  const Text(
                    'Log in to save products, or sell and get hired on Electro Market.',
                    textAlign: TextAlign.center,
                    style: TextStyle(color: Colors.white70, fontSize: 13.5, height: 1.4),
                  ),
                  const SizedBox(height: 22),
                  ConstrainedBox(
                    constraints: const BoxConstraints(maxWidth: 320),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        FilledButton.icon(
                          key: const Key('account-login'),
                          style: FilledButton.styleFrom(
                            backgroundColor: AppColors.accent,
                            foregroundColor: AppColors.ink,
                            minimumSize: const Size.fromHeight(50),
                            shape: const StadiumBorder(),
                            textStyle: const TextStyle(fontSize: 15, fontWeight: FontWeight.w800),
                          ),
                          onPressed: () => context.push('/login'),
                          icon: const Icon(Icons.login_rounded, size: 20),
                          label: Text(l.login),
                        ),
                        const SizedBox(height: 10),
                        OutlinedButton.icon(
                          onPressed: () => context.push('/register'),
                          style: OutlinedButton.styleFrom(
                            backgroundColor: Colors.white.withValues(alpha: 0.06),
                            foregroundColor: Colors.white,
                            minimumSize: const Size.fromHeight(50),
                            shape: const StadiumBorder(),
                            side: const BorderSide(color: Colors.white38, width: 1.4),
                            textStyle: const TextStyle(fontSize: 15, fontWeight: FontWeight.w800),
                          ),
                          icon: const Icon(Icons.person_add_alt_1_rounded, size: 20),
                          label: Text(l.register),
                        ),
                        const SizedBox(height: 6),
                        TextButton(
                          onPressed: () => context.go('/'),
                          style: TextButton.styleFrom(foregroundColor: AppColors.volt),
                          child: const Text('Continue browsing', style: TextStyle(fontWeight: FontWeight.w700)),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    ),
  );

  Widget _blob(double size, Color color, double alpha) => Container(
    width: size,
    height: size,
    decoration: BoxDecoration(
      shape: BoxShape.circle,
      color: color.withValues(alpha: alpha),
    ),
  );
}

class _JoinCard extends StatelessWidget {
  const _JoinCard({
    required this.icon,
    required this.title,
    required this.text,
    required this.action,
    required this.onTap,
    this.accent = false,
  });
  final IconData icon;
  final String title, text, action;
  final VoidCallback onTap;
  final bool accent;

  @override
  Widget build(BuildContext context) => Container(
    margin: const EdgeInsets.only(bottom: AppSpacing.md),
    decoration: BoxDecoration(
      color: AppColors.surface,
      borderRadius: BorderRadius.circular(20),
      border: Border.all(color: AppColors.line),
      boxShadow: [BoxShadow(color: AppColors.ink.withValues(alpha: 0.05), blurRadius: 12, offset: const Offset(0, 5))],
    ),
    clipBehavior: Clip.antiAlias,
    child: Material(
      color: Colors.transparent,
      child: InkWell(
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.all(14),
          child: Row(
            children: [
              Container(
                width: 48,
                height: 48,
                decoration: BoxDecoration(
                  borderRadius: BorderRadius.circular(14),
                  gradient: accent
                      ? const LinearGradient(colors: [AppColors.accent, Color(0xFFFFF6C2)])
                      : const LinearGradient(colors: [AppColors.voltTint, AppColors.surface]),
                ),
                child: Icon(icon, color: accent ? AppColors.ink : AppColors.voltInk, size: 24),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      title,
                      style: const TextStyle(color: AppColors.ink, fontSize: 15, fontWeight: FontWeight.w800),
                    ),
                    const SizedBox(height: 2),
                    Text(text, style: AppText.small.copyWith(height: 1.35)),
                    const SizedBox(height: 6),
                    Text(
                      action,
                      style: const TextStyle(color: AppColors.voltInk, fontSize: 12.5, fontWeight: FontWeight.w800),
                    ),
                  ],
                ),
              ),
              const Icon(Icons.chevron_right_rounded, color: AppColors.muted),
            ],
          ),
        ),
      ),
    ),
  );
}
