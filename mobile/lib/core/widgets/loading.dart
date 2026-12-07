import 'package:flutter/material.dart';

import '../theme/app_theme.dart';
import 'states.dart';

/// Button content that swaps to a spinner + bouncing dots while [busy].
class BusyLabel extends StatelessWidget {
  const BusyLabel({super.key, required this.busy, required this.child});
  final bool busy;
  final Widget child;

  @override
  Widget build(BuildContext context) => AnimatedSwitcher(
    duration: const Duration(milliseconds: 220),
    transitionBuilder: (c, a) => FadeTransition(
      opacity: a,
      child: ScaleTransition(scale: Tween(begin: 0.85, end: 1.0).animate(a), child: c),
    ),
    child: busy
        ? Row(
            key: const ValueKey('busy'),
            mainAxisSize: MainAxisSize.min,
            children: [
              SizedBox.square(
                dimension: 18,
                child: CircularProgressIndicator(
                  strokeWidth: 2.4,
                  strokeCap: StrokeCap.round,
                  color: DefaultTextStyle.of(context).style.color,
                ),
              ),
              const SizedBox(width: 10),
              const BouncingDots(),
            ],
          )
        : KeyedSubtree(key: const ValueKey('idle'), child: child),
  );
}

/// Three dots that bounce in turn; uses the current text colour.
class BouncingDots extends StatefulWidget {
  const BouncingDots({super.key, this.size = 6});
  final double size;
  @override
  State<BouncingDots> createState() => _BouncingDotsState();
}

class _BouncingDotsState extends State<BouncingDots> with SingleTickerProviderStateMixin {
  late final _c = AnimationController(vsync: this, duration: const Duration(milliseconds: 900))..repeat();

  @override
  void dispose() {
    _c.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final color = DefaultTextStyle.of(context).style.color ?? AppColors.voltInk;
    return AnimatedBuilder(
      animation: _c,
      builder: (_, _) => Row(
        mainAxisSize: MainAxisSize.min,
        children: List.generate(3, (i) {
          // Each dot peaks a third of a cycle after the previous one.
          final t = ((_c.value - i * 0.18) % 1.0);
          final lift = t < 0.4 ? Curves.easeInOut.transform(1 - (t - 0.2).abs() / 0.2) : 0.0;
          return Padding(
            padding: const EdgeInsets.symmetric(horizontal: 2),
            child: Transform.translate(
              offset: Offset(0, -4 * lift),
              child: Opacity(
                opacity: 0.45 + 0.55 * lift,
                child: Container(
                  width: widget.size,
                  height: widget.size,
                  decoration: BoxDecoration(color: color, shape: BoxShape.circle),
                ),
              ),
            ),
          );
        }),
      ),
    );
  }
}

/// FilledButton.icon that runs an async action and shows [BusyLabel] until it finishes.
class AsyncFilledButton extends StatefulWidget {
  const AsyncFilledButton({super.key, required this.onPressed, required this.label, this.icon});
  final Future<void> Function() onPressed;
  final Widget label;
  final Widget? icon;
  @override
  State<AsyncFilledButton> createState() => _AsyncFilledButtonState();
}

class _AsyncFilledButtonState extends State<AsyncFilledButton> {
  bool _busy = false;

  Future<void> _run() async {
    setState(() => _busy = true);
    try {
      await widget.onPressed();
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) => FilledButton(
    onPressed: _busy ? null : _run,
    child: BusyLabel(
      busy: _busy,
      child: widget.icon == null
          ? widget.label
          : Row(mainAxisSize: MainAxisSize.min, children: [widget.icon!, const SizedBox(width: 8), widget.label]),
    ),
  );
}

/// Detail-page skeleton: hero image, title lines, chips and text blocks.
class SkeletonDetail extends StatelessWidget {
  const SkeletonDetail({super.key});
  @override
  Widget build(BuildContext context) => ListView(
    physics: const NeverScrollableScrollPhysics(),
    padding: const EdgeInsets.all(AppSpacing.lg),
    children: const [
      AspectRatio(
        aspectRatio: 1.25,
        child: Skeleton(height: double.infinity, radius: AppSpacing.radiusLg),
      ),
      SizedBox(height: AppSpacing.lg),
      Skeleton(height: 22, width: 220),
      SizedBox(height: 10),
      Skeleton(height: 16, width: 140),
      SizedBox(height: AppSpacing.lg),
      Row(
        children: [
          Skeleton(height: 30, width: 80, radius: 999),
          SizedBox(width: 8),
          Skeleton(height: 30, width: 96, radius: 999),
          SizedBox(width: 8),
          Skeleton(height: 30, width: 70, radius: 999),
        ],
      ),
      SizedBox(height: AppSpacing.xl),
      Skeleton(height: 72, radius: AppSpacing.radiusLg),
      SizedBox(height: AppSpacing.md),
      Skeleton(height: 14),
      SizedBox(height: 8),
      Skeleton(height: 14),
      SizedBox(height: 8),
      Skeleton(height: 14, width: 200),
    ],
  );
}

/// Form skeleton: label + field pairs.
class SkeletonForm extends StatelessWidget {
  const SkeletonForm({super.key, this.fields = 5});
  final int fields;
  @override
  Widget build(BuildContext context) => ListView(
    physics: const NeverScrollableScrollPhysics(),
    padding: const EdgeInsets.all(AppSpacing.lg),
    children: [
      for (var i = 0; i < fields; i++) ...[
        const Skeleton(height: 12, width: 110),
        const SizedBox(height: 8),
        const Skeleton(height: 48),
        const SizedBox(height: AppSpacing.lg),
      ],
    ],
  );
}
