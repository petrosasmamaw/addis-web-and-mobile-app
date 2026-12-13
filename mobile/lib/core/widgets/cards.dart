import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../features/auth/data/auth_repository.dart';
import '../../features/catalog/data/models.dart';
import '../../l10n/app_localizations.dart';
import '../theme/app_theme.dart';
import '../utils/format.dart';
import 'states.dart';

/// White rounded card with a hairline border, used across the app.
BoxDecoration cardDecoration({double radius = AppSpacing.radiusLg}) => BoxDecoration(
  color: AppColors.surface,
  borderRadius: BorderRadius.circular(radius),
  border: Border.all(color: AppColors.line),
);

class ProductTile extends StatelessWidget {
  const ProductTile(this.p, {super.key});
  final ProductCard p;

  @override
  Widget build(BuildContext context) => Material(
    color: AppColors.surface,
    clipBehavior: Clip.antiAlias,
    shape: RoundedRectangleBorder(
      borderRadius: BorderRadius.circular(AppSpacing.radiusLg),
      side: const BorderSide(color: AppColors.line),
    ),
    child: InkWell(
      onTap: () => context.push('/product/${p.slug}'),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Expanded(
            child: Stack(
              children: [
                Positioned.fill(
                  child: DecoratedBox(
                    decoration: const BoxDecoration(gradient: brandTintGradient),
                    child: NetImage(p.coverImage, radius: 0),
                  ),
                ),
                if (p.stockStatus != 'in_stock') Positioned(top: 8, left: 8, child: StatusPill(p.stockStatus)),
              ],
            ),
          ),
          Padding(
            padding: const EdgeInsets.fromLTRB(10, 9, 10, 10),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                SizedBox(
                  height: 36,
                  child: Text(p.title, maxLines: 2, overflow: TextOverflow.ellipsis, style: AppText.label),
                ),
                const SizedBox(height: 4),
                Row(
                  crossAxisAlignment: CrossAxisAlignment.end,
                  children: [
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            formatPrice(p.price, p.currency),
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: AppText.price,
                          ),
                          Text(
                            '${p.shop.name} · ${p.shop.city}',
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: AppText.small.copyWith(fontSize: 11.5),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(width: 6),
                    const TintIcon(Icons.arrow_forward_rounded, size: 32),
                  ],
                ),
              ],
            ),
          ),
        ],
      ),
    ),
  );
}

class ElectricianTile extends StatelessWidget {
  const ElectricianTile(this.e, {super.key});
  final ElectricianCard e;

  @override
  Widget build(BuildContext context) => Material(
    color: AppColors.surface,
    clipBehavior: Clip.antiAlias,
    shape: RoundedRectangleBorder(
      borderRadius: BorderRadius.circular(AppSpacing.radiusLg),
      side: const BorderSide(color: AppColors.line),
    ),
    child: InkWell(
      onTap: () => context.push('/electricians/${e.id}'),
      child: Padding(
        padding: const EdgeInsets.all(AppSpacing.md),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Avatar(url: e.avatarUrl, name: e.fullName, size: 54),
            const SizedBox(width: AppSpacing.md),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Expanded(
                        child: Text(
                          e.fullName,
                          style: AppText.label.copyWith(fontSize: 15, fontWeight: FontWeight.w700),
                        ),
                      ),
                      if (e.isAvailable) const StatusPill('available'),
                    ],
                  ),
                  if (e.headline != null) ...[
                    const SizedBox(height: 2),
                    Text(
                      e.headline!,
                      style: AppText.body.copyWith(fontSize: 13.5),
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                    ),
                  ],
                  const SizedBox(height: 2),
                  Text(
                    [
                      if (e.city != null) e.city!,
                      if (e.yearsExperience != null) '${e.yearsExperience} yrs experience',
                    ].join(' · '),
                    style: AppText.small.copyWith(fontSize: 12),
                  ),
                  if (e.skills.isNotEmpty) ...[
                    const SizedBox(height: 8),
                    Wrap(
                      spacing: 6,
                      runSpacing: 6,
                      children: [
                        for (final s in e.skills.take(4))
                          Container(
                            padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 4),
                            decoration: BoxDecoration(
                              color: AppColors.voltTint,
                              borderRadius: BorderRadius.circular(999),
                            ),
                            child: Text(
                              s.name,
                              style: const TextStyle(
                                fontSize: 11.5,
                                fontWeight: FontWeight.w600,
                                color: AppColors.voltInk,
                              ),
                            ),
                          ),
                      ],
                    ),
                  ],
                ],
              ),
            ),
          ],
        ),
      ),
    ),
  );
}

/// Super admin signed in on mobile (management is web-only).
class AdminWebOnlyBanner extends StatelessWidget {
  const AdminWebOnlyBanner({super.key});

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);
    return Container(
      width: double.infinity,
      margin: const EdgeInsets.fromLTRB(AppSpacing.lg, AppSpacing.sm, AppSpacing.lg, 0),
      decoration: BoxDecoration(
        color: AppColors.voltTint,
        borderRadius: BorderRadius.circular(AppSpacing.radius),
        border: Border.all(color: AppColors.volt.withValues(alpha: 0.35)),
      ),
      padding: const EdgeInsets.symmetric(horizontal: AppSpacing.md, vertical: AppSpacing.md),
      child: Row(
        children: [
          const Icon(Icons.computer_outlined, color: AppColors.voltInk, size: 22),
          const SizedBox(width: AppSpacing.sm),
          Expanded(
            child: Text(
              l.adminWebOnlyBanner,
              style: const TextStyle(color: AppColors.voltInk, fontSize: 13, fontWeight: FontWeight.w600),
            ),
          ),
        ],
      ),
    );
  }
}

/// Pending / rejected / suspended banner for shop and electrician accounts.
class StatusBanner extends StatelessWidget {
  const StatusBanner(this.user, {super.key});
  final User? user;

  @override
  Widget build(BuildContext context) {
    final acc = user?.account;
    if (acc == null || acc.approved) return const SizedBox.shrink();
    final l = AppLocalizations.of(context);
    final reason = acc.rejectionReason ?? '';
    final (text, fg, bg) = switch (acc.status) {
      'rejected' => (l.statusRejected(reason), AppColors.danger, AppColors.dangerTint),
      'suspended' => (l.statusSuspended(reason), AppColors.danger, AppColors.dangerTint),
      _ => (l.statusPending, AppColors.warning, AppColors.warningTint),
    };
    return Container(
      width: double.infinity,
      margin: const EdgeInsets.fromLTRB(AppSpacing.lg, AppSpacing.sm, AppSpacing.lg, 0),
      decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(AppSpacing.radius)),
      padding: const EdgeInsets.symmetric(horizontal: AppSpacing.md, vertical: AppSpacing.md),
      child: Row(
        children: [
          Icon(Icons.info_outline, color: fg, size: 20),
          const SizedBox(width: AppSpacing.sm),
          Expanded(
            child: Text(
              text,
              style: TextStyle(color: fg, fontSize: 13, fontWeight: FontWeight.w500),
            ),
          ),
        ],
      ),
    );
  }
}

/// Title with the brand side bar, e.g. "▍Popular products".
class SectionTitle extends StatelessWidget {
  const SectionTitle(this.title, {super.key});
  final String title;

  @override
  Widget build(BuildContext context) => Row(
    mainAxisSize: MainAxisSize.min,
    children: [
      Container(
        width: 4,
        height: 18,
        decoration: BoxDecoration(color: AppColors.voltInk, borderRadius: BorderRadius.circular(2)),
      ),
      const SizedBox(width: 8),
      Flexible(
        child: Text(title, style: AppText.h2, overflow: TextOverflow.ellipsis),
      ),
    ],
  );
}

class SectionHeader extends StatelessWidget {
  const SectionHeader(this.title, {super.key, this.action, this.onAction});
  final String title;
  final String? action;
  final VoidCallback? onAction;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.fromLTRB(AppSpacing.lg, 20, AppSpacing.sm, 10),
    child: Row(
      children: [
        Expanded(child: SectionTitle(title)),
        if (action != null)
          TextButton(
            onPressed: onAction,
            style: TextButton.styleFrom(visualDensity: VisualDensity.compact),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [Text(action!), const SizedBox(width: 3), const Icon(Icons.arrow_forward_rounded, size: 16)],
            ),
          ),
      ],
    ),
  );
}

/// Small rounded square with a tinted background and a brand icon.
class TintIcon extends StatelessWidget {
  const TintIcon(this.icon, {super.key, this.size = 36, this.onTap});
  final IconData icon;
  final double size;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) => Material(
    color: AppColors.voltTint,
    borderRadius: BorderRadius.circular(size * 0.3),
    child: InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(size * 0.3),
      child: SizedBox.square(
        dimension: size,
        child: Icon(icon, size: size * 0.52, color: AppColors.voltInk),
      ),
    ),
  );
}

/// Round white icon button used on top bars (back, share, favourite).
class CircleIconButton extends StatelessWidget {
  const CircleIconButton({super.key, required this.icon, required this.onPressed, this.color = AppColors.ink});
  final IconData icon;
  final VoidCallback? onPressed;
  final Color color;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.symmetric(horizontal: 4),
    child: Material(
      color: AppColors.surface,
      shape: const CircleBorder(side: BorderSide(color: AppColors.line)),
      child: InkWell(
        customBorder: const CircleBorder(),
        onTap: onPressed,
        child: SizedBox.square(dimension: 40, child: Icon(icon, size: 20, color: color)),
      ),
    ),
  );
}

/// Round logo mark with the two-line ELECTRO / MARKET wordmark.
class BrandLogo extends StatelessWidget {
  const BrandLogo({super.key});

  @override
  Widget build(BuildContext context) => Row(
    mainAxisSize: MainAxisSize.min,
    children: [
      Container(
        width: 40,
        height: 40,
        decoration: BoxDecoration(
          color: AppColors.surface,
          shape: BoxShape.circle,
          border: Border.all(color: AppColors.voltInk, width: 2),
        ),
        child: const Icon(Icons.bolt_rounded, color: AppColors.voltInk, size: 24),
      ),
      const SizedBox(width: 8),
      const Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisSize: MainAxisSize.min,
        children: [
          Text(
            'ELECTRO',
            style: TextStyle(
              fontSize: 16,
              height: 1,
              fontWeight: FontWeight.w900,
              letterSpacing: 0.5,
              color: AppColors.voltInk,
            ),
          ),
          SizedBox(height: 3),
          Text(
            'MARKET',
            style: TextStyle(
              fontSize: 9.5,
              height: 1,
              fontWeight: FontWeight.w800,
              letterSpacing: 3,
              color: AppColors.ink,
            ),
          ),
        ],
      ),
    ],
  );
}

/// Top area shared by the main tabs: logo row, then a search card.
class BrandHeader extends StatelessWidget {
  const BrandHeader({super.key, this.actions = const [], this.search, this.transparent = false});
  final bool transparent;
  final List<Widget> actions;
  final Widget? search;

  @override
  Widget build(BuildContext context) => Container(
    decoration: transparent
        ? null
        : const BoxDecoration(
            color: AppColors.canvas,
            border: Border(bottom: BorderSide(color: AppColors.line)),
          ),
    padding: EdgeInsets.fromLTRB(AppSpacing.lg, MediaQuery.paddingOf(context).top + 8, AppSpacing.sm, AppSpacing.md),
    child: Column(
      children: [
        Row(children: [const BrandLogo(), const Spacer(), ...actions]),
        if (search != null) ...[
          const SizedBox(height: AppSpacing.md),
          Padding(
            padding: const EdgeInsets.only(right: AppSpacing.sm),
            child: search!,
          ),
        ],
      ],
    ),
  );
}

/// White search card: search icon, a field, and an optional filter button.
class BrandSearchBar extends StatelessWidget {
  const BrandSearchBar({super.key, required this.field, this.onFilter, this.filterKey, this.filterCount = 0});
  final int filterCount;
  final Widget field;
  final VoidCallback? onFilter;
  final Key? filterKey;

  @override
  Widget build(BuildContext context) => Container(
    padding: const EdgeInsets.fromLTRB(12, 6, 6, 6),
    decoration: cardDecoration(),
    child: Row(
      children: [
        const Icon(Icons.search_rounded, color: AppColors.voltInk, size: 24),
        const SizedBox(width: 8),
        Expanded(child: field),
        if (onFilter != null) ...[
          const SizedBox(width: 8),
          Badge(
            isLabelVisible: filterCount > 0,
            label: Text('$filterCount'),
            backgroundColor: AppColors.voltInk,
            child: TintIcon(Icons.tune_rounded, key: filterKey, size: 40, onTap: onFilter),
          ),
        ],
      ],
    ),
  );
}

/// Read-only field inside [BrandSearchBar] that opens the search screen.
class SearchHintField extends StatelessWidget {
  const SearchHintField({super.key, required this.hint, required this.onTap});
  final String hint;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => InkWell(
    onTap: onTap,
    borderRadius: BorderRadius.circular(AppSpacing.radius),
    child: Container(
      height: 42,
      alignment: Alignment.centerLeft,
      padding: const EdgeInsets.symmetric(horizontal: 12),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(AppSpacing.radius),
        border: Border.all(color: AppColors.line),
      ),
      child: Text(hint, maxLines: 1, overflow: TextOverflow.ellipsis, style: AppText.small.copyWith(fontSize: 14)),
    ),
  );
}

IconData categoryIcon(String? name) => switch (name) {
  'lightbulb' => Icons.lightbulb_outline_rounded,
  'cable' => Icons.cable_rounded,
  'plug' => Icons.power_outlined,
  'toggle-right' => Icons.toggle_on_outlined,
  'shield-check' => Icons.verified_user_outlined,
  'sun' => Icons.wb_sunny_outlined,
  'cctv' => Icons.videocam_outlined,
  'battery-charging' => Icons.battery_charging_full_rounded,
  'network' => Icons.lan_outlined,
  'cog' => Icons.settings_outlined,
  'wrench' => Icons.build_outlined,
  'box' => Icons.inventory_2_outlined,
  _ => Icons.category_outlined,
};

IconData skillIcon(String slug) {
  bool has(String k) => slug.contains(k);
  if (has('solar')) return Icons.solar_power_outlined;
  if (has('generator') || has('backup')) return Icons.battery_charging_full_rounded;
  if (has('ev-charger')) return Icons.ev_station_outlined;
  if (has('network') || has('data')) return Icons.lan_outlined;
  if (has('commercial')) return Icons.business_outlined;
  if (has('panel') || has('board')) return Icons.developer_board_outlined;
  if (has('lighting-installation')) return Icons.lightbulb_outline_rounded;
  if (has('cctv') || has('security')) return Icons.videocam_outlined;
  if (has('motor')) return Icons.settings_suggest_outlined;
  if (has('appliance')) return Icons.kitchen_outlined;
  if (has('earthing') || has('lightning')) return Icons.flash_on_rounded;
  if (has('inspection') || has('testing')) return Icons.fact_check_outlined;
  if (has('maintenance')) return Icons.handyman_outlined;
  if (has('industrial')) return Icons.factory_outlined;
  if (has('house')) return Icons.home_work_outlined;
  return Icons.engineering_outlined;
}

/// Image-style tile: tinted icon area on top, label below. Used for categories and skills.
class IconTile extends StatelessWidget {
  const IconTile({
    super.key,
    required this.icon,
    required this.label,
    required this.onTap,
    this.selected = false,
    this.imageUrl,
  });
  final IconData icon;

  /// Cover image; the icon is shown when there is none.
  final String? imageUrl;
  final String label;
  final VoidCallback onTap;
  final bool selected;

  @override
  Widget build(BuildContext context) => SizedBox(
    width: 100,
    child: Material(
      color: AppColors.surface,
      clipBehavior: Clip.antiAlias,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(14),
        side: BorderSide(color: selected ? AppColors.voltInk : AppColors.line, width: selected ? 2 : 1),
      ),
      child: InkWell(
        onTap: onTap,
        child: Column(
          children: [
            if (imageUrl != null && imageUrl!.isNotEmpty)
              SizedBox(
                height: 66,
                width: double.infinity,
                child: Stack(
                  fit: StackFit.expand,
                  children: [
                    NetImage(imageUrl, width: 240, radius: 0),
                    AnimatedOpacity(
                      duration: const Duration(milliseconds: 200),
                      opacity: selected ? 1 : 0,
                      child: ColoredBox(
                        color: AppColors.ink.withValues(alpha: 0.55),
                        child: const Icon(Icons.check_rounded, size: 28, color: AppColors.accent),
                      ),
                    ),
                  ],
                ),
              )
            else
              AnimatedContainer(
                duration: const Duration(milliseconds: 200),
                height: 66,
                width: double.infinity,
                decoration: BoxDecoration(
                  gradient: selected
                      ? const LinearGradient(colors: [AppColors.voltInk, AppColors.ink])
                      : brandTintGradient,
                ),
                child: Icon(icon, size: 32, color: selected ? AppColors.accent : AppColors.voltInk),
              ),
            Expanded(
              child: Center(
                child: Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 6),
                  child: Text(
                    label,
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    textAlign: TextAlign.center,
                    style: AppText.label.copyWith(
                      fontSize: 12,
                      height: 1.2,
                      color: selected ? AppColors.voltInk : AppColors.ink,
                      fontWeight: selected ? FontWeight.w800 : FontWeight.w600,
                    ),
                  ),
                ),
              ),
            ),
          ],
        ),
      ),
    ),
  );
}

class CategoryTile extends StatelessWidget {
  const CategoryTile(this.c, {super.key, required this.onTap, this.selected = false});
  final Category c;
  final VoidCallback onTap;
  final bool selected;

  @override
  Widget build(BuildContext context) =>
      IconTile(icon: categoryIcon(c.icon), imageUrl: c.imageUrl, label: c.name, onTap: onTap, selected: selected);
}

/// Compact navy card for the home page's electricians row: photo, name, headline,
/// city and experience. Skills are left to the full list and profile.
class ElectricianMiniCard extends StatelessWidget {
  const ElectricianMiniCard(this.e, {super.key});
  final ElectricianCard e;

  @override
  Widget build(BuildContext context) => Container(
    width: 190,
    // Light card under the navy banner: white surface, navy text, glacier tint and a lemon highlight.
    decoration: BoxDecoration(
      color: AppColors.surface,
      borderRadius: BorderRadius.circular(20),
      border: Border.all(color: AppColors.line),
      boxShadow: [BoxShadow(color: AppColors.ink.withValues(alpha: 0.06), blurRadius: 14, offset: const Offset(0, 6))],
    ),
    clipBehavior: Clip.antiAlias,
    child: Material(
      color: Colors.transparent,
      child: InkWell(
        onTap: () => context.push('/electricians/${e.id}'),
        child: ClipRRect(
          borderRadius: BorderRadius.circular(20),
          child: Stack(
            children: [
              // Glacier-tint band behind the avatar.
              Positioned(
                left: 0,
                right: 0,
                top: 0,
                height: 62,
                child: DecoratedBox(
                  decoration: BoxDecoration(
                    gradient: LinearGradient(
                      begin: Alignment.topCenter,
                      end: Alignment.bottomCenter,
                      colors: [AppColors.voltTint, AppColors.voltTint.withValues(alpha: 0)],
                    ),
                  ),
                ),
              ),
              Padding(
                padding: const EdgeInsets.fromLTRB(12, 16, 12, 14),
                child: Column(
                  children: [
                    Stack(
                      clipBehavior: Clip.none,
                      children: [
                        Container(
                          padding: const EdgeInsets.all(3),
                          decoration: const BoxDecoration(
                            shape: BoxShape.circle,
                            gradient: LinearGradient(colors: [AppColors.accent, AppColors.volt]),
                          ),
                          child: Container(
                            padding: const EdgeInsets.all(2),
                            decoration: const BoxDecoration(shape: BoxShape.circle, color: AppColors.surface),
                            child: Avatar(url: e.avatarUrl, name: e.fullName, size: 62),
                          ),
                        ),
                        Positioned(
                          right: 2,
                          bottom: 2,
                          child: Container(
                            width: 16,
                            height: 16,
                            decoration: BoxDecoration(
                              shape: BoxShape.circle,
                              color: e.isAvailable ? const Color(0xFF22C55E) : AppColors.muted,
                              border: Border.all(color: AppColors.surface, width: 3),
                            ),
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 10),
                    Text(
                      e.fullName,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(color: AppColors.ink, fontSize: 15, fontWeight: FontWeight.w800),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      e.headline ?? 'Electrician',
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(color: AppColors.muted, fontSize: 12),
                    ),
                    const SizedBox(height: 12),
                    Row(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        if (e.city != null)
                          Flexible(
                            child: _MiniPill(icon: Icons.place_rounded, text: e.city!),
                          ),
                        if (e.city != null && e.yearsExperience != null) const SizedBox(width: 6),
                        if (e.yearsExperience != null)
                          _MiniPill(
                            icon: Icons.workspace_premium_rounded,
                            text: '${e.yearsExperience} yrs',
                            accent: true,
                          ),
                      ],
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    ),
  );
}

class _MiniPill extends StatelessWidget {
  const _MiniPill({required this.icon, required this.text, this.accent = false});
  final IconData icon;
  final String text;
  final bool accent;

  @override
  Widget build(BuildContext context) => Container(
    padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
    decoration: BoxDecoration(
      color: accent ? AppColors.accent : AppColors.voltTint,
      borderRadius: BorderRadius.circular(20),
    ),
    child: Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Icon(icon, size: 12, color: accent ? AppColors.ink : AppColors.voltInk),
        const SizedBox(width: 3),
        Flexible(
          child: Text(
            text,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: TextStyle(
              fontSize: 11,
              fontWeight: FontWeight.w700,
              color: accent ? AppColors.ink : AppColors.voltInk,
            ),
          ),
        ),
      ],
    ),
  );
}

/// Info-first card for the Electricians page: small photo, then the facts people
/// compare (experience, city, skills, service area) laid out to scan, not to read.
class ElectricianInfoCard extends StatelessWidget {
  const ElectricianInfoCard(this.e, {super.key});
  final ElectricianCard e;

  @override
  Widget build(BuildContext context) {
    final shown = e.skills.take(3).toList();
    final more = e.skills.length - shown.length;
    return Container(
      decoration: BoxDecoration(
        color: AppColors.surface,
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: AppColors.line),
        boxShadow: [
          BoxShadow(color: AppColors.ink.withValues(alpha: 0.06), blurRadius: 14, offset: const Offset(0, 6)),
        ],
      ),
      clipBehavior: Clip.antiAlias,
      child: Material(
        color: Colors.transparent,
        child: InkWell(
          onTap: () => context.push('/electricians/${e.id}'),
          // Same look as the home ElectricianMiniCard: glacier-tint band, ringed avatar, navy text.
          child: Stack(
            children: [
              Positioned(
                left: 0,
                right: 0,
                top: 0,
                height: 70,
                child: DecoratedBox(
                  decoration: BoxDecoration(
                    gradient: LinearGradient(
                      begin: Alignment.topCenter,
                      end: Alignment.bottomCenter,
                      colors: [AppColors.voltTint, AppColors.voltTint.withValues(alpha: 0)],
                    ),
                  ),
                ),
              ),
              Padding(
                padding: const EdgeInsets.fromLTRB(14, 14, 14, 14),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Row(
                      children: [
                        Stack(
                          clipBehavior: Clip.none,
                          children: [
                            Container(
                              padding: const EdgeInsets.all(2.5),
                              decoration: const BoxDecoration(
                                shape: BoxShape.circle,
                                gradient: LinearGradient(colors: [AppColors.accent, AppColors.volt]),
                              ),
                              child: Container(
                                padding: const EdgeInsets.all(2),
                                decoration: const BoxDecoration(shape: BoxShape.circle, color: AppColors.surface),
                                child: Avatar(url: e.avatarUrl, name: e.fullName, size: 48),
                              ),
                            ),
                            Positioned(
                              right: 1,
                              bottom: 1,
                              child: Container(
                                width: 14,
                                height: 14,
                                decoration: BoxDecoration(
                                  shape: BoxShape.circle,
                                  color: e.isAvailable ? const Color(0xFF22C55E) : AppColors.muted,
                                  border: Border.all(color: AppColors.surface, width: 2.5),
                                ),
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(width: 12),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                e.fullName,
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: const TextStyle(
                                  color: AppColors.ink,
                                  fontSize: 15.5,
                                  fontWeight: FontWeight.w800,
                                ),
                              ),
                              const SizedBox(height: 1),
                              Text(
                                e.headline ?? 'Electrician',
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: const TextStyle(color: AppColors.muted, fontSize: 12.5),
                              ),
                            ],
                          ),
                        ),
                        const SizedBox(width: 8),
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 4),
                          decoration: BoxDecoration(
                            color: e.isAvailable ? AppColors.successTint : AppColors.canvas,
                            borderRadius: BorderRadius.circular(20),
                            border: Border.all(
                              color: e.isAvailable ? AppColors.success.withValues(alpha: 0.25) : AppColors.line,
                            ),
                          ),
                          child: Text(
                            e.isAvailable ? 'Available' : 'Busy',
                            style: TextStyle(
                              fontSize: 11,
                              fontWeight: FontWeight.w800,
                              color: e.isAvailable ? AppColors.success : AppColors.muted,
                            ),
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 12),
                    // Key facts, side by side.
                    Container(
                      padding: const EdgeInsets.symmetric(vertical: 10),
                      decoration: BoxDecoration(
                        color: AppColors.surface,
                        border: Border.all(color: AppColors.line),
                        borderRadius: BorderRadius.circular(14),
                      ),
                      child: Row(
                        children: [
                          _Fact(
                            icon: Icons.workspace_premium_rounded,
                            value: e.yearsExperience == null ? '—' : '${e.yearsExperience} yrs',
                            label: 'Experience',
                          ),
                          const _FactDivider(),
                          _Fact(icon: Icons.place_rounded, value: e.city ?? '—', label: 'City'),
                          const _FactDivider(),
                          _Fact(icon: Icons.handyman_rounded, value: '${e.skills.length}', label: 'Skills'),
                        ],
                      ),
                    ),
                    if (shown.isNotEmpty) ...[
                      const SizedBox(height: 12),
                      Wrap(
                        spacing: 6,
                        runSpacing: 6,
                        children: [
                          for (final s in shown)
                            Container(
                              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                              decoration: BoxDecoration(
                                color: AppColors.voltTint,
                                borderRadius: BorderRadius.circular(20),
                              ),
                              child: Text(
                                s.name,
                                style: const TextStyle(
                                  fontSize: 11.5,
                                  fontWeight: FontWeight.w700,
                                  color: AppColors.voltInk,
                                ),
                              ),
                            ),
                          if (more > 0)
                            Container(
                              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                              decoration: BoxDecoration(
                                color: AppColors.accent,
                                borderRadius: BorderRadius.circular(20),
                              ),
                              child: Text(
                                '+$more more',
                                style: const TextStyle(
                                  fontSize: 11.5,
                                  fontWeight: FontWeight.w800,
                                  color: AppColors.ink,
                                ),
                              ),
                            ),
                        ],
                      ),
                    ],
                    const SizedBox(height: 12),
                    Row(
                      children: [
                        const Icon(Icons.map_outlined, size: 15, color: AppColors.muted),
                        const SizedBox(width: 5),
                        Expanded(
                          child: Text(
                            e.serviceArea == null ? 'Service area not set' : 'Serves ${e.serviceArea}',
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: AppText.small,
                          ),
                        ),
                        const SizedBox(width: 8),
                        Container(
                          padding: const EdgeInsets.fromLTRB(12, 7, 8, 7),
                          decoration: BoxDecoration(color: AppColors.ink, borderRadius: BorderRadius.circular(20)),
                          child: const Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Text(
                                'View',
                                style: TextStyle(fontSize: 12, fontWeight: FontWeight.w800, color: Colors.white),
                              ),
                              SizedBox(width: 2),
                              Icon(Icons.chevron_right_rounded, size: 18, color: AppColors.accent),
                            ],
                          ),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _Fact extends StatelessWidget {
  const _Fact({required this.icon, required this.value, required this.label});
  final IconData icon;
  final String value;
  final String label;

  @override
  Widget build(BuildContext context) => Expanded(
    child: Column(
      children: [
        Icon(icon, size: 17, color: AppColors.voltInk),
        const SizedBox(height: 3),
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 4),
          child: Text(
            value,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w800, color: AppColors.ink),
          ),
        ),
        Text(label, style: AppText.small.copyWith(fontSize: 10.5)),
      ],
    ),
  );
}

class _FactDivider extends StatelessWidget {
  const _FactDivider();
  @override
  Widget build(BuildContext context) => Container(width: 1, height: 34, color: AppColors.volt.withValues(alpha: 0.45));
}
