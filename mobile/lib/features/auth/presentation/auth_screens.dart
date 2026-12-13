import 'dart:math';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/network/api_client.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/utils/format.dart';
import '../../../core/widgets/brand_ui.dart';
import '../../../l10n/app_localizations.dart';
import 'session.dart';
import '../../../core/widgets/loading.dart';

class SplashScreen extends StatelessWidget {
  const SplashScreen({super.key});
  @override
  Widget build(BuildContext context) => const Scaffold(
    backgroundColor: AppColors.ink,
    body: Center(
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(Icons.bolt_rounded, color: AppColors.volt, size: 56),
          SizedBox(height: AppSpacing.md),
          Text(
            'Electro Market',
            style: TextStyle(color: Colors.white, fontSize: 22, fontWeight: FontWeight.w700),
          ),
        ],
      ),
    ),
  );
}

String? _phoneV(String? v) =>
    normalizePhone(v ?? '') == null ? 'Enter an Ethiopian mobile number, e.g. 911 223 344' : null;

/// Shared submit handling: maps field errors back onto the form.
mixin _Submit<T extends ConsumerStatefulWidget> on ConsumerState<T> {
  final formKey = GlobalKey<FormState>();
  bool busy = false;
  String? formError;
  Map<String, String> fieldErrors = {};

  Future<void> submit(Future<void> Function() action) async {
    setState(() {
      formError = null;
      fieldErrors = {};
    });
    if (!formKey.currentState!.validate()) return;
    setState(() => busy = true);
    try {
      await action();
      // Let the router finish its session refresh first; popping in the same
      // frame makes go_router re-apply the stale stack.
      await WidgetsBinding.instance.endOfFrame;
      if (mounted) {
        final next = GoRouterState.of(context).uri.queryParameters['next'];
        final role = ref.read(currentUserProvider)?.role;
        // Shops and electricians land on their dashboard (same as the website).
        if ((role == 'shop' || role == 'electrician') && !(next?.startsWith('/dashboard') ?? false)) {
          context.go('/dashboard');
        } else if (context.canPop()) {
          context.pop();
        } else {
          context.go(next != null && next.startsWith('/') ? next : '/');
        }
      }
    } catch (e) {
      final ex = AppException.from(e);
      setState(() {
        formError = ex.code == 'ADMIN_WEB_ONLY'
            ? AppLocalizations.of(context).adminWebOnlyBody
            : ex.message;
        fieldErrors = ex.fields;
      });
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  /// Navy hero (same gradient as the home cards) with the form card rising over it.
  Widget authScaffold({
    required String title,
    required String subtitle,
    required IconData icon,
    required List<Widget> children,
    bool saved = false,
  }) => Scaffold(
    backgroundColor: AppColors.canvas,
    body: Form(
      key: formKey,
      child: ListView(
        padding: EdgeInsets.zero,
        children: [
          NavyHero(
            back: true,
            eyebrow: 'Electro Market',
            title: title,
            subtitle: subtitle,
            leading: HeroBadge(icon),
            child: const SizedBox(height: 22),
          ),
          Transform.translate(
            offset: const Offset(0, -30),
            child: Container(
              margin: const EdgeInsets.symmetric(horizontal: AppSpacing.lg),
              padding: const EdgeInsets.all(AppSpacing.lg + 2),
              decoration: BoxDecoration(
                color: AppColors.surface,
                borderRadius: BorderRadius.circular(24),
                border: Border.all(color: AppColors.line),
                boxShadow: [
                  BoxShadow(color: AppColors.ink.withValues(alpha: 0.08), blurRadius: 30, offset: const Offset(0, 12)),
                ],
              ),
              child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: children),
            ),
          ),
          AuthShowcase(saved: saved), // same brand panel on login and register
          const Padding(
            padding: EdgeInsets.only(bottom: AppSpacing.xl),
            child: Row(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                Icon(Icons.verified_user_outlined, size: 15, color: AppColors.muted),
                SizedBox(width: 6),
                Text('Verified shops and electricians across Ethiopia', style: AppText.small),
              ],
            ),
          ),
        ],
      ),
    ),
  );

  Widget errorBox() => formError == null
      ? const SizedBox.shrink()
      : Container(
          margin: const EdgeInsets.only(bottom: AppSpacing.lg),
          padding: const EdgeInsets.all(AppSpacing.md),
          decoration: BoxDecoration(
            color: AppColors.dangerTint,
            borderRadius: BorderRadius.circular(AppSpacing.radius),
          ),
          child: Text(formError!, style: const TextStyle(color: AppColors.danger)),
        );
}

class LoginScreen extends ConsumerStatefulWidget {
  const LoginScreen({super.key});
  @override
  ConsumerState<LoginScreen> createState() => _LoginState();
}

class _LoginState extends ConsumerState<LoginScreen> with _Submit {
  final _phone = TextEditingController();
  final _password = TextEditingController();
  bool _show = false;

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);
    final next = GoRouterState.of(context).uri.queryParameters['next'];
    // Coming from Saved: explain that saving items needs an account.
    final forSaved = next != null && Uri.parse(next).path == '/saved';
    return authScaffold(
      title: forSaved ? 'Log in to save items' : 'Welcome back',
      subtitle: forSaved
          ? 'To save items, log in first. Your saved items stay on your account.'
          : 'Log in to save products or manage your shop or electrician profile.',
      icon: forSaved ? Icons.favorite_border_rounded : Icons.lock_outline_rounded,
      saved: forSaved,
      children: [
        errorBox(),
        TextFormField(
          key: const Key('login-phone'),
          controller: _phone,
          keyboardType: TextInputType.phone,
          autofillHints: const [AutofillHints.telephoneNumber],
          inputFormatters: [EthiopianPhoneFormatter()],
          decoration: InputDecoration(
            labelText: 'Phone number',
            hintText: '911 223 344',
            prefixText: '+251 ',
            errorText: fieldErrors['phone'],
            prefixIcon: const Icon(Icons.phone_outlined, color: AppColors.voltInk),
          ),
          validator: _phoneV,
        ),
        const SizedBox(height: AppSpacing.lg),
        TextFormField(
          key: const Key('login-password'),
          controller: _password,
          obscureText: !_show,
          autofillHints: const [AutofillHints.password],
          decoration: InputDecoration(
            labelText: 'Password',
            prefixIcon: const Icon(Icons.lock_outline_rounded, color: AppColors.voltInk),
            suffixIcon: IconButton(
              icon: Icon(_show ? Icons.visibility_off : Icons.visibility),
              onPressed: () => setState(() => _show = !_show),
            ),
          ),
          validator: (v) => (v ?? '').isEmpty ? 'Enter your password' : null,
        ),
        const SizedBox(height: AppSpacing.xl),
        FilledButton(
          onPressed: busy
              ? null
              : () => submit(
                  () => ref.read(sessionProvider.notifier).login(normalizePhone(_phone.text)!, _password.text),
                ),
          child: BusyLabel(busy: busy, child: Text(l.login)),
        ),
        const SizedBox(height: AppSpacing.md),
        TextButton(
          onPressed: () => context.pushReplacement(Uri(path: '/register', queryParameters: {'next': ?next}).toString()),
          child: const Text('New here? Create an account'),
        ),
      ],
    );
  }
}

class RegisterScreen extends ConsumerStatefulWidget {
  const RegisterScreen({super.key, this.role});

  /// Preselected account type from `/register?role=shop|electrician`.
  final String? role;
  @override
  ConsumerState<RegisterScreen> createState() => _RegisterState();
}

class _RegisterState extends ConsumerState<RegisterScreen> with _Submit {
  late String _role = const ['shop', 'electrician'].contains(widget.role) ? widget.role! : 'customer';

  @override
  void didUpdateWidget(RegisterScreen old) {
    super.didUpdateWidget(old);
    if (widget.role != old.role && const ['shop', 'electrician', 'customer'].contains(widget.role)) {
      setState(() => _role = widget.role!);
    }
  }

  final _c = {
    for (final k in ['fullName', 'phone', 'password', 'telegramUsername', 'address', 'shopName', 'city', 'description'])
      k: TextEditingController(),
  };

  Widget _field(
    String key,
    String label, {
    String? hint,
    String? Function(String?)? validator,
    TextInputType? type,
    bool obscure = false,
    int lines = 1,
    IconData? icon,
  }) => Padding(
    padding: const EdgeInsets.only(bottom: AppSpacing.lg),
    child: TextFormField(
      key: Key('reg-$key'),
      controller: _c[key],
      keyboardType: type,
      obscureText: obscure,
      maxLines: lines,
      inputFormatters: key == 'phone' ? [EthiopianPhoneFormatter()] : null,
      decoration: InputDecoration(
        labelText: label,
        hintText: hint,
        prefixText: key == 'phone' ? '+251 ' : null,
        errorText: fieldErrors[key],
        prefixIcon: icon == null ? null : Icon(icon, color: AppColors.voltInk),
      ),
      validator: validator,
    ),
  );

  Map<String, dynamic> _body() {
    final v = {for (final e in _c.entries) e.key: e.value.text.trim()};
    return {
      'fullName': v['fullName'],
      'phone': normalizePhone(v['phone']!),
      'password': _c['password']!.text,
      'telegramUsername': telegramHandle(v['telegramUsername']!),
      'address': v['address'],
      if (_role == 'shop') ...{'shopName': v['shopName'], 'city': v['city'], 'description': v['description']},
      if (_role == 'electrician') 'city': v['city'],
    };
  }

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);
    String? req(String? v) => (v ?? '').trim().length < 2 ? 'Required' : null;
    return authScaffold(
      title: 'Create your account',
      subtitle: 'Join Electro Market as a customer, shop or electrician.',
      icon: Icons.person_add_alt_1_rounded,
      children: [
        const Text('I am a', style: AppText.label),
        const SizedBox(height: AppSpacing.sm),
        ChoiceTiles<String>(
          options: const [
            ('customer', 'Customer', Icons.person_outline_rounded),
            ('shop', 'Shop', Icons.storefront_outlined),
            ('electrician', 'Electrician', Icons.engineering_outlined),
          ],
          selected: _role,
          onChanged: (v) => setState(() => _role = v),
        ),
        if (_role != 'customer')
          const Padding(
            padding: EdgeInsets.only(top: AppSpacing.sm),
            child: Text('We review new shops and electricians before they appear publicly.', style: AppText.small),
          ),
        const SizedBox(height: AppSpacing.xl),
        errorBox(),
        _field('fullName', 'Full name', validator: req, icon: Icons.person_outline_rounded),
        _field(
          'phone',
          'Phone number',
          hint: '911 223 344',
          type: TextInputType.phone,
          validator: _phoneV,
          icon: Icons.phone_outlined,
        ),
        _field(
          'password',
          'Password',
          obscure: true,
          icon: Icons.lock_outline_rounded,
          validator: (v) {
            final e = passwordError(v ?? '');
            return e.isEmpty ? null : e;
          },
        ),
        _field('telegramUsername', 'Telegram username (optional)', hint: '@username', icon: Icons.send_outlined),
        _field('address', 'Address (optional)', icon: Icons.place_outlined),
        if (_role == 'shop') ...[
          _field('shopName', 'Shop name', validator: req, icon: Icons.storefront_outlined),
          _field('city', 'City', validator: req, icon: Icons.location_city_outlined),
          _field('description', 'About the shop (optional)', lines: 3),
        ],
        if (_role == 'electrician') _field('city', 'City (optional)', icon: Icons.location_city_outlined),
        FilledButton(
          onPressed: busy ? null : () => submit(() => ref.read(sessionProvider.notifier).register(_role, _body())),
          child: BusyLabel(busy: busy, child: Text(l.register)),
        ),
        const SizedBox(height: AppSpacing.sm),
        TextButton(
          onPressed: () => context.pushReplacement('/login'),
          child: const Text('Already have an account? Log in'),
        ),
      ],
    );
  }
}

/// Animated brand panel under the login card: navy like the hero, with floating glacier and
/// lemon shapes, bobbing product icons and the three reasons to use the app.
class AuthShowcase extends StatefulWidget {
  const AuthShowcase({super.key, this.saved = false});

  /// Login opened from Saved: talk about saving items instead of the general pitch.
  final bool saved;
  @override
  State<AuthShowcase> createState() => _AuthShowcaseState();
}

class _AuthShowcaseState extends State<AuthShowcase> with SingleTickerProviderStateMixin {
  late final _c = AnimationController(vsync: this, duration: const Duration(seconds: 6))..repeat();

  @override
  void dispose() {
    _c.dispose();
    super.dispose();
  }

  static const _savedIcons = [
    Icons.favorite_rounded,
    Icons.bookmark_rounded,
    Icons.shopping_bag_outlined,
    Icons.compare_arrows_rounded,
  ];
  static const _savedPoints = [
    (Icons.favorite_rounded, 'Save items with one tap'),
    (Icons.devices_rounded, 'Find them again on any device'),
    (Icons.price_check_rounded, 'Compare prices before you call'),
  ];
  static const _icons = [
    Icons.bolt_rounded,
    Icons.lightbulb_outline_rounded,
    Icons.cable_rounded,
    Icons.solar_power_outlined,
  ];
  static const _points = [
    (Icons.storefront_rounded, 'Verified local shops'),
    (Icons.engineering_rounded, 'Trusted electricians'),
    (Icons.phone_in_talk_rounded, 'Call or Telegram directly'),
  ];

  Widget _blob(double size, Color color) => Container(
    width: size,
    height: size,
    decoration: BoxDecoration(shape: BoxShape.circle, color: color),
  );

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.fromLTRB(AppSpacing.lg, 0, AppSpacing.lg, AppSpacing.xl),
    child: AnimatedBuilder(
      animation: _c,
      builder: (context, _) {
        final t = _c.value * 2 * pi;
        return Container(
          clipBehavior: Clip.antiAlias,
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(24),
            gradient: const LinearGradient(
              begin: Alignment.topLeft,
              end: Alignment.bottomRight,
              colors: [AppColors.voltInk, AppColors.ink],
            ),
            boxShadow: [
              BoxShadow(color: AppColors.ink.withValues(alpha: 0.18), blurRadius: 24, offset: const Offset(0, 10)),
            ],
          ),
          child: Stack(
            children: [
              // Slowly drifting shapes.
              Positioned(
                right: -40 + 10 * sin(t),
                top: -50 + 8 * cos(t),
                child: _blob(150, AppColors.volt.withValues(alpha: 0.16)),
              ),
              Positioned(
                left: -30 + 8 * cos(t),
                bottom: -40 + 10 * sin(t),
                child: _blob(110, AppColors.accent.withValues(alpha: 0.10)),
              ),
              Positioned(
                right: 30 + 6 * sin(t * 2),
                bottom: 24,
                child: _blob(14, AppColors.accent.withValues(alpha: 0.5)),
              ),
              Positioned(left: 150 + 6 * cos(t), top: 18, child: _blob(8, AppColors.volt.withValues(alpha: 0.7))),
              Padding(
                padding: const EdgeInsets.fromLTRB(20, 20, 20, 22),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      widget.saved ? 'YOUR SAVED LIST' : 'EVERYTHING ELECTRICAL',
                      style: const TextStyle(
                        color: AppColors.accent,
                        fontSize: 11,
                        fontWeight: FontWeight.w800,
                        letterSpacing: 1.4,
                      ),
                    ),
                    const SizedBox(height: 6),
                    Text(
                      widget.saved
                          ? 'Keep the items you like,\nready when you need them.'
                          : 'Supplies and skilled hands,\nin one place.',
                      style: const TextStyle(
                        color: Colors.white,
                        fontSize: 18,
                        height: 1.25,
                        fontWeight: FontWeight.w800,
                      ),
                    ),
                    const SizedBox(height: 16),
                    Row(
                      children: [
                        for (final (i, icon) in (widget.saved ? _savedIcons : _icons).indexed) ...[
                          if (i > 0) const SizedBox(width: 10),
                          Transform.translate(
                            offset: Offset(0, -4 * sin(t * 2 - i * 0.9).clamp(0, 1)),
                            child: Container(
                              width: 46,
                              height: 46,
                              decoration: BoxDecoration(
                                color: Colors.white.withValues(alpha: 0.10),
                                borderRadius: BorderRadius.circular(14),
                                border: Border.all(color: Colors.white.withValues(alpha: 0.16)),
                              ),
                              child: Icon(icon, color: i.isEven ? AppColors.accent : AppColors.volt, size: 22),
                            ),
                          ),
                        ],
                      ],
                    ),
                    const SizedBox(height: 18),
                    for (final (icon, text) in (widget.saved ? _savedPoints : _points))
                      Padding(
                        padding: const EdgeInsets.only(top: 8),
                        child: Row(
                          children: [
                            Container(
                              width: 28,
                              height: 28,
                              decoration: const BoxDecoration(shape: BoxShape.circle, color: AppColors.accent),
                              child: Icon(icon, size: 15, color: AppColors.ink),
                            ),
                            const SizedBox(width: 10),
                            Text(
                              text,
                              style: const TextStyle(color: Colors.white, fontSize: 14, fontWeight: FontWeight.w600),
                            ),
                          ],
                        ),
                      ),
                  ],
                ),
              ),
            ],
          ),
        );
      },
    ),
  );
}
