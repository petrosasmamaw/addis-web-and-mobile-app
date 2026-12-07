import 'dart:math' as math;

import 'package:flutter/material.dart';

import '../theme/app_theme.dart';

/// Soft brand-coloured blobs drifting slowly behind [child].
class BlobBackground extends StatefulWidget {
  const BlobBackground({super.key, required this.child});
  final Widget child;

  @override
  State<BlobBackground> createState() => _BlobBackgroundState();
}

class _BlobBackgroundState extends State<BlobBackground> with SingleTickerProviderStateMixin {
  late final _c = AnimationController(vsync: this, duration: const Duration(seconds: 18))..repeat();

  @override
  void dispose() {
    _c.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => Stack(
    children: [
      Positioned.fill(
        child: RepaintBoundary(child: CustomPaint(painter: _BlobPainter(_c))),
      ),
      widget.child,
    ],
  );
}

class _Blob {
  const _Blob(this.color, this.x, this.y, this.r, this.dx, this.dy, this.phase);
  final Color color;
  final double x, y, r, dx, dy, phase; // centre and radius as fractions of the width / height
}

class _BlobPainter extends CustomPainter {
  _BlobPainter(this.t) : super(repaint: t);
  final Animation<double> t;

  static final _blobs = [
    _Blob(AppColors.volt.withValues(alpha: 0.55), 0.10, 0.10, 0.55, 0.10, 0.05, 0.0),
    _Blob(AppColors.accent.withValues(alpha: 0.55), 0.95, 0.28, 0.45, -0.08, 0.06, 1.7),
    _Blob(AppColors.voltInk.withValues(alpha: 0.22), 0.20, 0.78, 0.60, 0.07, -0.05, 3.1),
    _Blob(AppColors.volt.withValues(alpha: 0.40), 0.90, 0.95, 0.50, -0.06, -0.04, 4.4),
  ];

  @override
  void paint(Canvas canvas, Size size) {
    canvas.drawRect(Offset.zero & size, Paint()..color = AppColors.canvas);
    final a = t.value * 2 * math.pi;
    for (final b in _blobs) {
      final cx = (b.x + b.dx * math.sin(a + b.phase)) * size.width;
      final cy = (b.y + b.dy * math.cos(a * 1.3 + b.phase)) * size.height;
      final r = b.r * size.width * (1 + 0.08 * math.sin(a * 2 + b.phase));
      canvas.drawCircle(
        Offset(cx, cy),
        r,
        Paint()
          ..color = b.color
          ..maskFilter = MaskFilter.blur(BlurStyle.normal, r * 0.45),
      );
    }
  }

  @override
  bool shouldRepaint(_BlobPainter old) => false;
}

/// Logo row + white rounded card used by the login and register pages.
class AuthLayout extends StatelessWidget {
  const AuthLayout({
    super.key,
    required this.title,
    required this.subtitle,
    required this.children,
    this.icon = Icons.lock_outline_rounded,
  });
  final String title, subtitle;
  final IconData icon;
  final List<Widget> children;

  @override
  Widget build(BuildContext context) => ListView(
    padding: const EdgeInsets.fromLTRB(AppSpacing.lg, AppSpacing.sm, AppSpacing.lg, AppSpacing.xl),
    children: [
      const SizedBox(height: AppSpacing.lg),
      Center(
        child: Container(
          width: 64,
          height: 64,
          decoration: BoxDecoration(
            color: AppColors.ink,
            borderRadius: BorderRadius.circular(20),
            boxShadow: [
              BoxShadow(color: AppColors.ink.withValues(alpha: 0.25), blurRadius: 18, offset: const Offset(0, 8)),
            ],
          ),
          child: Icon(icon, color: AppColors.accent, size: 30),
        ),
      ),
      const SizedBox(height: AppSpacing.lg),
      Text(title, textAlign: TextAlign.center, style: AppText.h1.copyWith(fontSize: 24)),
      const SizedBox(height: 6),
      Text(subtitle, textAlign: TextAlign.center, style: AppText.body.copyWith(fontSize: 14)),
      const SizedBox(height: AppSpacing.xl),
      Container(
        padding: const EdgeInsets.all(AppSpacing.lg + 2),
        decoration: BoxDecoration(
          color: AppColors.surface.withValues(alpha: 0.94),
          borderRadius: BorderRadius.circular(24),
          border: Border.all(color: AppColors.line),
          boxShadow: [
            BoxShadow(color: AppColors.ink.withValues(alpha: 0.08), blurRadius: 30, offset: const Offset(0, 12)),
          ],
        ),
        child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: children),
      ),
    ],
  );
}

/// Light "3D" backdrop: a soft diagonal wash with glossy, shaded spheres floating slowly.
class OrbBackground extends StatefulWidget {
  const OrbBackground({super.key, required this.child});
  final Widget child;

  @override
  State<OrbBackground> createState() => _OrbBackgroundState();
}

class _OrbBackgroundState extends State<OrbBackground> with SingleTickerProviderStateMixin {
  late final _c = AnimationController(vsync: this, duration: const Duration(seconds: 14))..repeat();

  @override
  void dispose() {
    _c.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => Stack(
    children: [
      Positioned.fill(
        child: RepaintBoundary(child: CustomPaint(painter: _OrbPainter(_c))),
      ),
      widget.child,
    ],
  );
}

class _Orb {
  const _Orb(this.x, this.y, this.r, this.colors, this.phase);
  final double x, y, r, phase; // fractions of width; y of height
  final List<Color> colors; // highlight → body → shadow
}

class _OrbPainter extends CustomPainter {
  _OrbPainter(this.t) : super(repaint: t);
  final Animation<double> t;

  static const _orbs = [
    _Orb(1.02, 0.16, 0.42, [Colors.white, AppColors.volt, AppColors.voltInk], 0.0),
    _Orb(-0.08, 0.55, 0.30, [Colors.white, AppColors.accent, Color(0xFFD9C64F)], 2.0),
    _Orb(0.92, 0.86, 0.36, [Colors.white, Color(0xFFB7D2EC), AppColors.volt], 4.0),
    _Orb(0.28, 0.06, 0.12, [Colors.white, AppColors.volt, AppColors.voltInk], 1.0),
  ];

  @override
  void paint(Canvas canvas, Size size) {
    final rect = Offset.zero & size;
    canvas.drawRect(
      rect,
      Paint()
        ..shader = const LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [Color(0xFFE3EEF9), AppColors.canvas, Color(0xFFFBF7DF)],
          stops: [0, 0.55, 1],
        ).createShader(rect),
    );
    final a = t.value * 2 * math.pi;
    for (final o in _orbs) {
      final r = o.r * size.width;
      final c = Offset(o.x * size.width, o.y * size.height + math.sin(a + o.phase) * 10);
      // Soft drop shadow under the sphere.
      canvas.drawCircle(
        c + Offset(r * 0.18, r * 0.22),
        r,
        Paint()
          ..color = AppColors.ink.withValues(alpha: 0.10)
          ..maskFilter = MaskFilter.blur(BlurStyle.normal, r * 0.25),
      );
      // Shaded sphere: light from the top-left.
      final box = Rect.fromCircle(center: c, radius: r);
      canvas.drawCircle(
        c,
        r,
        Paint()
          ..shader = RadialGradient(
            center: const Alignment(-0.4, -0.45),
            radius: 1.05,
            colors: [for (final col in o.colors) col.withValues(alpha: 0.85)],
            stops: const [0, 0.45, 1],
          ).createShader(box),
      );
      // Specular highlight.
      canvas.drawCircle(
        c + Offset(-r * 0.38, -r * 0.42),
        r * 0.16,
        Paint()
          ..color = Colors.white.withValues(alpha: 0.7)
          ..maskFilter = MaskFilter.blur(BlurStyle.normal, r * 0.08),
      );
    }
  }

  @override
  bool shouldRepaint(_OrbPainter old) => false;
}
