import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../theme/app_theme.dart';
import 'cards.dart';
import 'states.dart';

/// Navy brand gradient used by the home mini cards, page heroes and selected tiles.
const brandNavyGradient = LinearGradient(
  begin: Alignment.topLeft,
  end: Alignment.bottomRight,
  colors: [AppColors.voltInk, AppColors.ink],
);

/// Two soft glacier glows that give navy surfaces depth.
class _Glow extends StatelessWidget {
  const _Glow();
  @override
  Widget build(BuildContext context) => Stack(
    children: [
      Positioned(right: -50, top: -60, child: _dot(190, 0.20)),
      Positioned(left: -40, bottom: -70, child: _dot(150, 0.10)),
    ],
  );
  static Widget _dot(double s, double a) => Container(
    width: s,
    height: s,
    decoration: BoxDecoration(
      shape: BoxShape.circle,
      color: AppColors.volt.withValues(alpha: a),
    ),
  );
}

/// Round see-through button for navy surfaces (back, edit, share).
class HeroIconButton extends StatelessWidget {
  const HeroIconButton({super.key, required this.icon, required this.onPressed, this.tooltip});
  final IconData icon;
  final VoidCallback? onPressed;
  final String? tooltip;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.symmetric(horizontal: 3),
    child: Material(
      color: Colors.white.withValues(alpha: 0.12),
      shape: CircleBorder(side: BorderSide(color: Colors.white.withValues(alpha: 0.18))),
      child: InkWell(
        customBorder: const CircleBorder(),
        onTap: onPressed,
        child: Tooltip(
          message: tooltip ?? '',
          child: SizedBox.square(dimension: 40, child: Icon(icon, size: 20, color: Colors.white)),
        ),
      ),
    ),
  );
}

/// Navy page header shared by dashboards, account and public profiles:
/// top row (back + actions), then avatar/icon, eyebrow, title, subtitle and an optional [child]
/// (stats, a switch, buttons) on the gradient.
class NavyHero extends StatelessWidget {
  const NavyHero({
    super.key,
    required this.title,
    this.subtitle,
    this.eyebrow,
    this.leading,
    this.actions = const [],
    this.back = false,
    this.child,
  });
  final String title;
  final String? subtitle;
  final String? eyebrow;
  final Widget? leading;
  final List<Widget> actions;
  final bool back;
  final Widget? child;

  @override
  Widget build(BuildContext context) {
    final canPop = back && context.canPop();
    return Container(
      decoration: BoxDecoration(
        gradient: brandNavyGradient,
        borderRadius: const BorderRadius.vertical(bottom: Radius.circular(28)),
        boxShadow: [
          BoxShadow(color: AppColors.ink.withValues(alpha: 0.18), blurRadius: 18, offset: const Offset(0, 8)),
        ],
      ),
      clipBehavior: Clip.antiAlias,
      child: Stack(
        children: [
          const Positioned.fill(child: _Glow()),
          Padding(
            padding: EdgeInsets.fromLTRB(AppSpacing.lg, MediaQuery.paddingOf(context).top + 8, AppSpacing.lg, 20),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                if (canPop || actions.isNotEmpty)
                  Row(
                    children: [
                      if (canPop) HeroIconButton(icon: Icons.arrow_back_rounded, onPressed: () => context.pop()),
                      const Spacer(),
                      ...actions,
                    ],
                  ),
                const SizedBox(height: 10),
                Row(
                  children: [
                    if (leading != null) ...[leading!, const SizedBox(width: 14)],
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          if (eyebrow != null)
                            Text(
                              eyebrow!.toUpperCase(),
                              style: const TextStyle(
                                color: AppColors.accent,
                                fontSize: 11,
                                fontWeight: FontWeight.w800,
                                letterSpacing: 1.4,
                              ),
                            ),
                          Text(
                            title,
                            maxLines: 2,
                            overflow: TextOverflow.ellipsis,
                            style: AppText.h1.copyWith(color: Colors.white, fontSize: 23),
                          ),
                          if (subtitle != null && subtitle!.isNotEmpty) ...[
                            const SizedBox(height: 3),
                            Text(
                              subtitle!,
                              maxLines: 2,
                              overflow: TextOverflow.ellipsis,
                              style: TextStyle(color: Colors.white.withValues(alpha: 0.75), fontSize: 13.5),
                            ),
                          ],
                        ],
                      ),
                    ),
                  ],
                ),
                if (child != null) ...[const SizedBox(height: 18), child!],
              ],
            ),
          ),
        ],
      ),
    );
  }
}

/// Square icon badge for [NavyHero.leading]: lemon icon on glass.
class HeroBadge extends StatelessWidget {
  const HeroBadge(this.icon, {super.key});
  final IconData icon;
  @override
  Widget build(BuildContext context) => Container(
    width: 54,
    height: 54,
    decoration: BoxDecoration(
      color: Colors.white.withValues(alpha: 0.12),
      borderRadius: BorderRadius.circular(18),
      border: Border.all(color: Colors.white.withValues(alpha: 0.2)),
    ),
    child: Icon(icon, color: AppColors.accent, size: 28),
  );
}

/// One number on a navy hero, e.g. "128 · Views (30d)". A null value shows a shimmer bar.
class HeroStat extends StatelessWidget {
  const HeroStat({super.key, required this.icon, required this.label, required this.value});
  final IconData icon;
  final String label;
  final String? value;

  @override
  Widget build(BuildContext context) => Expanded(
    child: Container(
      margin: const EdgeInsets.symmetric(horizontal: 4),
      padding: const EdgeInsets.fromLTRB(12, 10, 10, 10),
      decoration: BoxDecoration(
        color: Colors.white.withValues(alpha: 0.09),
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: Colors.white.withValues(alpha: 0.14)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(icon, color: AppColors.accent, size: 18),
          const SizedBox(height: 6),
          value == null
              ? Container(
                  height: 20,
                  width: 40,
                  decoration: BoxDecoration(
                    color: Colors.white.withValues(alpha: 0.15),
                    borderRadius: BorderRadius.circular(6),
                  ),
                )
              : Text(
                  value!,
                  maxLines: 1,
                  style: const TextStyle(
                    color: Colors.white,
                    fontSize: 20,
                    fontWeight: FontWeight.w800,
                    fontFeatures: [FontFeature.tabularFigures()],
                  ),
                ),
          const SizedBox(height: 2),
          Text(
            label,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: TextStyle(color: Colors.white.withValues(alpha: 0.7), fontSize: 11.5),
          ),
        ],
      ),
    ),
  );
}

/// Row of [HeroStat]s with the outer margins evened out.
class HeroStats extends StatelessWidget {
  const HeroStats(this.stats, {super.key});
  final List<HeroStat> stats;
  @override
  Widget build(BuildContext context) => Row(children: stats);
}

/// Slim navy app bar for sub-pages (forms, settings), matching [NavyHero].
class NavyAppBar extends StatelessWidget implements PreferredSizeWidget {
  const NavyAppBar({super.key, required this.title, this.actions = const []});
  final String title;
  final List<Widget> actions;

  @override
  Size get preferredSize => const Size.fromHeight(kToolbarHeight);

  @override
  Widget build(BuildContext context) => AppBar(
    title: Text(
      title,
      style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w800, fontSize: 18),
    ),
    foregroundColor: Colors.white,
    iconTheme: const IconThemeData(color: Colors.white),
    actionsIconTheme: const IconThemeData(color: Colors.white),
    backgroundColor: AppColors.ink,
    surfaceTintColor: Colors.transparent,
    elevation: 0,
    scrolledUnderElevation: 0,
    flexibleSpace: Container(decoration: const BoxDecoration(gradient: brandNavyGradient)),
    actions: [...actions, const SizedBox(width: 6)],
  );
}

/// White card with an icon + title header, used to group form fields and info.
class SectionCard extends StatelessWidget {
  const SectionCard({
    super.key,
    required this.title,
    required this.icon,
    required this.child,
    this.subtitle,
    this.trailing,
    this.margin = const EdgeInsets.only(bottom: AppSpacing.md),
  });
  final String title;
  final IconData icon;
  final String? subtitle;
  final Widget? trailing;
  final Widget child;
  final EdgeInsets margin;

  @override
  Widget build(BuildContext context) => Container(
    margin: margin,
    padding: const EdgeInsets.fromLTRB(AppSpacing.lg, 14, AppSpacing.lg, AppSpacing.lg),
    decoration: cardDecoration(radius: 20).copyWith(
      boxShadow: [BoxShadow(color: AppColors.ink.withValues(alpha: 0.04), blurRadius: 12, offset: const Offset(0, 4))],
    ),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Row(
          children: [
            TintIcon(icon, size: 32),
            const SizedBox(width: 10),
            Expanded(child: Text(title, style: AppText.h2.copyWith(fontSize: 16))),
            ?trailing,
          ],
        ),
        if (subtitle != null) ...[const SizedBox(height: 6), Text(subtitle!, style: AppText.small)],
        const SizedBox(height: 14),
        child,
      ],
    ),
  );
}

/// Pick-one tiles (role, condition, stock): navy + lemon when selected, white otherwise.
class ChoiceTiles<T> extends StatelessWidget {
  const ChoiceTiles({super.key, required this.options, required this.selected, required this.onChanged});
  final List<(T, String, IconData)> options;
  final T selected;
  final ValueChanged<T> onChanged;

  @override
  Widget build(BuildContext context) => Row(
    children: [
      for (final (i, (v, label, icon)) in options.indexed) ...[
        if (i > 0) const SizedBox(width: 8),
        Expanded(
          child: _ChoiceTile(label: label, icon: icon, selected: v == selected, onTap: () => onChanged(v)),
        ),
      ],
    ],
  );
}

class _ChoiceTile extends StatelessWidget {
  const _ChoiceTile({required this.label, required this.icon, required this.selected, required this.onTap});
  final String label;
  final IconData icon;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => AnimatedContainer(
    duration: const Duration(milliseconds: 200),
    decoration: BoxDecoration(
      gradient: selected ? brandNavyGradient : null,
      color: selected ? null : AppColors.surface,
      borderRadius: BorderRadius.circular(16),
      border: Border.all(color: selected ? AppColors.ink : AppColors.line),
      boxShadow: selected
          ? [BoxShadow(color: AppColors.ink.withValues(alpha: 0.2), blurRadius: 10, offset: const Offset(0, 4))]
          : null,
    ),
    child: Material(
      color: Colors.transparent,
      child: InkWell(
        borderRadius: BorderRadius.circular(16),
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.symmetric(vertical: 12, horizontal: 6),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Container(
                width: 34,
                height: 34,
                decoration: BoxDecoration(
                  color: selected ? Colors.white.withValues(alpha: 0.12) : AppColors.voltTint,
                  shape: BoxShape.circle,
                ),
                child: Icon(icon, size: 19, color: selected ? AppColors.accent : AppColors.voltInk),
              ),
              const SizedBox(height: 6),
              Text(
                label,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: TextStyle(
                  fontSize: 12.5,
                  fontWeight: FontWeight.w700,
                  color: selected ? Colors.white : AppColors.ink,
                ),
              ),
            ],
          ),
        ),
      ),
    ),
  );
}

/// Row in a grouped menu card: tinted icon, label, optional subtitle and a chevron.
class MenuRow extends StatelessWidget {
  const MenuRow({super.key, required this.icon, required this.label, this.subtitle, this.onTap, this.danger = false});
  final IconData icon;
  final String label;
  final String? subtitle;
  final VoidCallback? onTap;
  final bool danger;

  @override
  Widget build(BuildContext context) => InkWell(
    onTap: onTap,
    child: Padding(
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
      child: Row(
        children: [
          Container(
            width: 36,
            height: 36,
            decoration: BoxDecoration(
              color: danger ? AppColors.dangerTint : AppColors.voltTint,
              borderRadius: BorderRadius.circular(11),
            ),
            child: Icon(icon, size: 19, color: danger ? AppColors.danger : AppColors.voltInk),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(label, style: AppText.label.copyWith(color: danger ? AppColors.danger : AppColors.ink)),
                if (subtitle != null) Text(subtitle!, style: AppText.small.copyWith(fontSize: 12)),
              ],
            ),
          ),
          if (!danger && onTap != null) const Icon(Icons.chevron_right_rounded, color: AppColors.muted),
        ],
      ),
    ),
  );
}

/// White card holding [MenuRow]s with hairlines between them.
class MenuCard extends StatelessWidget {
  const MenuCard(this.rows, {super.key});
  final List<Widget> rows;
  @override
  Widget build(BuildContext context) => Container(
    margin: const EdgeInsets.only(bottom: AppSpacing.md),
    decoration: cardDecoration(radius: 20),
    clipBehavior: Clip.antiAlias,
    child: Material(
      color: Colors.transparent,
      child: Column(
        children: [
          for (final (i, r) in rows.indexed) ...[
            if (i > 0) const Divider(height: 1, indent: 62, color: AppColors.line),
            r,
          ],
        ],
      ),
    ),
  );
}

/// Sticky bottom bar with one main action (save, contact).
class BottomActionBar extends StatelessWidget {
  const BottomActionBar({super.key, required this.child});
  final Widget child;
  @override
  Widget build(BuildContext context) => Container(
    decoration: BoxDecoration(
      color: AppColors.surface,
      border: const Border(top: BorderSide(color: AppColors.line)),
      boxShadow: [BoxShadow(color: AppColors.ink.withValues(alpha: 0.06), blurRadius: 14, offset: const Offset(0, -4))],
    ),
    child: SafeArea(
      top: false,
      child: Padding(padding: const EdgeInsets.fromLTRB(AppSpacing.lg, 12, AppSpacing.lg, 12), child: child),
    ),
  );
}

/// Small glass pill for facts inside a [NavyHero] (city, verified, years…).
class HeroChip extends StatelessWidget {
  const HeroChip(this.icon, this.text, {super.key});
  final IconData icon;
  final String text;

  @override
  Widget build(BuildContext context) => Container(
    padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
    decoration: BoxDecoration(color: Colors.white.withValues(alpha: 0.12), borderRadius: BorderRadius.circular(99)),
    child: Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Icon(icon, size: 14, color: AppColors.accent),
        const SizedBox(width: 5),
        Text(
          text,
          style: const TextStyle(color: Colors.white, fontSize: 12.5, fontWeight: FontWeight.w600),
        ),
      ],
    ),
  );
}

/// Avatar with the lemon ring used on navy heroes.
class RingAvatar extends StatelessWidget {
  const RingAvatar({super.key, this.url, required this.name, this.size = 58});
  final String? url;
  final String name;
  final double size;

  @override
  Widget build(BuildContext context) => Container(
    padding: const EdgeInsets.all(3),
    decoration: const BoxDecoration(color: AppColors.accent, shape: BoxShape.circle),
    child: Avatar(url: url, name: name, size: size),
  );
}
