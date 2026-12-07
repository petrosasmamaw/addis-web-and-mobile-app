import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart' show ScrollDirection;
import 'package:flutter/services.dart';

import '../theme/app_theme.dart';

enum _Phase { idle, pulling, armed, refreshing, done }

/// Branded pull-to-refresh: pull the page down (finger or mouse) to reveal a
/// lightning badge whose ring fills as you pull; release past the line to reload.
/// The bolt spins while loading, then a check pops before the page settles back.
/// Wrap any vertical scroll view (its physics must allow overscroll, e.g.
/// [AlwaysScrollableScrollPhysics]).
class AppRefresh extends StatefulWidget {
  const AppRefresh({super.key, required this.onRefresh, required this.child});

  final Future<void> Function() onRefresh;
  final Widget child;

  @override
  State<AppRefresh> createState() => _AppRefreshState();
}

class _AppRefreshState extends State<AppRefresh> with TickerProviderStateMixin {
  static const _trigger = 80.0; // pull distance that arms a refresh
  static const _hold = 64.0; // offset the page rests at while loading
  static const _max = 140.0;

  double _drag = 0;
  bool _bounce = false; // list itself is overscrolling (iOS physics), so don't shift it again
  _Phase _phase = _Phase.idle;
  late final AnimationController _spin = AnimationController(vsync: this, duration: const Duration(milliseconds: 900));
  late final AnimationController _settle = AnimationController(vsync: this, duration: const Duration(milliseconds: 280))
    ..addListener(() => setState(() => _drag = _settleFrom * (1 - Curves.easeOutCubic.transform(_settle.value))));
  late final AnimationController _pop = AnimationController(vsync: this, duration: const Duration(milliseconds: 420));
  double _settleFrom = 0;

  @override
  void dispose() {
    _spin.dispose();
    _settle.dispose();
    _pop.dispose();
    super.dispose();
  }

  bool get _busy => _phase == _Phase.refreshing || _phase == _Phase.done;

  void _setDrag(double v) {
    final d = v.clamp(0.0, _max);
    final armed = d >= _trigger;
    if (armed && _phase != _Phase.armed) HapticFeedback.mediumImpact();
    setState(() {
      _drag = d;
      _phase = d == 0 ? _Phase.idle : (armed ? _Phase.armed : _Phase.pulling);
    });
  }

  // Rubber-band resistance: the further you pull, the harder it gets.
  double _resist(double delta) => delta * (1 - (_drag / _max)).clamp(0.15, 1.0) * 0.6;

  bool _onScroll(ScrollNotification n) {
    if (n.depth != 0 || n.metrics.axis != Axis.vertical || _busy) return false;
    final m = n.metrics;
    if (n is OverscrollNotification && n.dragDetails != null && n.overscroll < 0 && m.pixels <= m.minScrollExtent) {
      _settle.stop();
      _setDrag(_drag + _resist(-n.overscroll));
    } else if (n is ScrollUpdateNotification && n.dragDetails != null) {
      if (m.pixels < m.minScrollExtent) {
        _bounce = true;
        _setDrag(m.minScrollExtent - m.pixels); // bouncing physics (iOS)
      } else if (_drag > 0 && (n.scrollDelta ?? 0) > 0) {
        _setDrag(_drag - n.scrollDelta!); // pushed back up before releasing
      }
    } else if (n is ScrollEndNotification || (n is UserScrollNotification && n.direction == ScrollDirection.idle)) {
      _release();
    }
    return false;
  }

  Future<void> _release() async {
    if (_busy || _drag == 0) return;
    if (_phase != _Phase.armed) return _animateTo0();
    setState(() {
      _phase = _Phase.refreshing;
      _bounce = false;
      _drag = _hold;
    });
    _spin.repeat();
    try {
      await widget.onRefresh();
    } catch (_) {
      // The screen shows its own error state.
    }
    if (!mounted) return;
    _spin.stop();
    setState(() => _phase = _Phase.done);
    await _pop.forward(from: 0);
    await Future<void>.delayed(const Duration(milliseconds: 250));
    if (!mounted) return;
    await _animateTo0();
  }

  Future<void> _animateTo0() async {
    _settleFrom = _drag;
    await _settle.forward(from: 0);
    if (mounted) {
      setState(() {
        _phase = _Phase.idle;
        _bounce = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final progress = (_drag / _trigger).clamp(0.0, 1.0);
    return NotificationListener<ScrollNotification>(
      onNotification: _onScroll,
      child: Stack(
        clipBehavior: Clip.hardEdge,
        children: [
          Transform.translate(offset: Offset(0, _bounce ? 0 : _drag), child: widget.child),
          if (_drag > 0)
            Positioned(
              top: _drag / 2 - 22,
              left: 0,
              right: 0,
              child: IgnorePointer(
                child: Center(
                  child: Opacity(
                    opacity: Curves.easeOut.transform(progress),
                    child: Transform.scale(
                      scale: 0.55 + 0.45 * Curves.easeOutBack.transform(progress),
                      child: _Badge(phase: _phase, progress: progress, spin: _spin, pop: _pop),
                    ),
                  ),
                ),
              ),
            ),
        ],
      ),
    );
  }
}

class _Badge extends StatelessWidget {
  const _Badge({required this.phase, required this.progress, required this.spin, required this.pop});

  final _Phase phase;
  final double progress;
  final Animation<double> spin;
  final Animation<double> pop;

  @override
  Widget build(BuildContext context) {
    final done = phase == _Phase.done;
    final armed = phase == _Phase.armed;
    return AnimatedBuilder(
      animation: Listenable.merge([spin, pop]),
      builder: (_, _) {
        final loading = phase == _Phase.refreshing;
        final pulse = loading ? 1 + 0.08 * math.sin(spin.value * math.pi * 4) : 1.0;
        return SizedBox(
          width: 44,
          height: 44,
          child: Stack(
            alignment: Alignment.center,
            children: [
              // Ring: fills with the pull, then becomes a spinning arc.
              Transform.rotate(
                angle: loading ? spin.value * 2 * math.pi : 0,
                child: CustomPaint(
                  size: const Size(44, 44),
                  painter: _Ring(
                    value: loading ? 0.3 : (done ? 1 : progress),
                    color: done ? AppColors.success : AppColors.volt,
                  ),
                ),
              ),
              Transform.scale(
                scale: pulse * (done ? 0.8 + 0.2 * Curves.elasticOut.transform(pop.value) : 1),
                child: AnimatedContainer(
                  duration: const Duration(milliseconds: 200),
                  width: 34,
                  height: 34,
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    color: done ? AppColors.success : AppColors.ink,
                    boxShadow: [
                      BoxShadow(
                        color: (armed || loading ? AppColors.volt : AppColors.ink).withValues(alpha: 0.35),
                        blurRadius: armed || loading ? 14 : 6,
                      ),
                    ],
                  ),
                  child: AnimatedSwitcher(
                    duration: const Duration(milliseconds: 180),
                    transitionBuilder: (c, a) => ScaleTransition(scale: a, child: c),
                    child: done
                        ? const Icon(Icons.check_rounded, key: ValueKey('ok'), size: 20, color: Colors.white)
                        : Transform.rotate(
                            key: const ValueKey('bolt'),
                            angle: loading ? 0 : (1 - progress) * -math.pi,
                            child: Icon(
                              Icons.bolt_rounded,
                              size: 22,
                              color: armed || loading ? AppColors.accent : Colors.white,
                            ),
                          ),
                  ),
                ),
              ),
            ],
          ),
        );
      },
    );
  }
}

class _Ring extends CustomPainter {
  _Ring({required this.value, required this.color});
  final double value;
  final Color color;

  @override
  void paint(Canvas canvas, Size size) {
    final rect = Offset.zero & size;
    final p = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = 3
      ..strokeCap = StrokeCap.round;
    canvas.drawArc(rect.deflate(1.5), 0, 2 * math.pi, false, p..color = color.withValues(alpha: 0.18));
    canvas.drawArc(rect.deflate(1.5), -math.pi / 2, 2 * math.pi * value, false, p..color = color);
  }

  @override
  bool shouldRepaint(_Ring old) => old.value != value || old.color != color;
}
