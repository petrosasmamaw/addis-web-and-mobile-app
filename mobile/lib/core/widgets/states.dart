import 'package:cached_network_image/cached_network_image.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:shimmer/shimmer.dart';

import '../../l10n/app_localizations.dart';
import '../network/api_client.dart';
import '../theme/app_theme.dart';
import '../utils/format.dart';

class Skeleton extends StatelessWidget {
  const Skeleton({super.key, this.height = 16, this.width, this.radius = AppSpacing.radius});
  final double height;
  final double? width;
  final double radius;

  @override
  Widget build(BuildContext context) => Shimmer.fromColors(
    baseColor: const Color(0xFFDCE7F3),
    highlightColor: const Color(0xFFF7FAFE),
    period: const Duration(milliseconds: 1300),
    child: Container(
      height: height,
      width: width,
      decoration: BoxDecoration(color: AppColors.voltTint, borderRadius: BorderRadius.circular(radius)),
    ),
  );
}

/// Grid of card-shaped skeletons used while lists load.
class SkeletonGrid extends StatelessWidget {
  const SkeletonGrid({super.key, this.count = 6});
  final int count;
  @override
  Widget build(BuildContext context) => GridView.builder(
    padding: const EdgeInsets.all(AppSpacing.lg),
    physics: const NeverScrollableScrollPhysics(),
    shrinkWrap: true,
    gridDelegate: productGridDelegate,
    itemCount: count,
    itemBuilder: (_, _) => Container(
      padding: const EdgeInsets.all(8),
      decoration: BoxDecoration(
        color: AppColors.surface,
        border: Border.all(color: AppColors.line),
        borderRadius: BorderRadius.circular(AppSpacing.radiusLg),
      ),
      child: const Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          AspectRatio(aspectRatio: 1, child: Skeleton(height: double.infinity, radius: 12)),
          SizedBox(height: 10),
          Skeleton(height: 13),
          SizedBox(height: 6),
          Skeleton(height: 13, width: 70),
          Spacer(),
          Row(
            children: [
              Expanded(child: Skeleton(height: 16, width: 60)),
              SizedBox(width: 8),
              Skeleton(height: 28, width: 28, radius: 9),
            ],
          ),
        ],
      ),
    ),
  );
}

const productGridDelegate = SliverGridDelegateWithMaxCrossAxisExtent(
  maxCrossAxisExtent: 220,
  mainAxisSpacing: AppSpacing.lg,
  crossAxisSpacing: AppSpacing.md,
  childAspectRatio: 0.62,
);

class EmptyState extends StatelessWidget {
  const EmptyState({super.key, required this.title, this.message, this.icon = Icons.inbox_outlined, this.action});
  final String title;
  final String? message;
  final IconData icon;
  final Widget? action;

  @override
  Widget build(BuildContext context) => Center(
    child: Padding(
      padding: const EdgeInsets.all(AppSpacing.xxl),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(icon, size: 40, color: AppColors.muted),
          const SizedBox(height: AppSpacing.md),
          Text(title, style: AppText.h2, textAlign: TextAlign.center),
          if (message != null) ...[
            const SizedBox(height: AppSpacing.sm),
            Text(message!, style: AppText.small, textAlign: TextAlign.center),
          ],
          if (action != null) ...[const SizedBox(height: AppSpacing.lg), action!],
        ],
      ),
    ),
  );
}

class ErrorState extends StatelessWidget {
  const ErrorState({super.key, required this.error, required this.onRetry});
  final Object error;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);
    final e = AppException.from(error);
    return EmptyState(
      icon: e.isNetwork ? Icons.wifi_off_rounded : Icons.error_outline,
      title: e.isNetwork ? l.offline : l.errorTitle,
      message: e.isNetwork ? null : e.message,
      action: OutlinedButton.icon(onPressed: onRetry, icon: const Icon(Icons.refresh), label: Text(l.retry)),
    );
  }
}

/// Renders an [AsyncValue] with a skeleton, an error state with Retry, or [data].
class AsyncView<T> extends StatelessWidget {
  const AsyncView({super.key, required this.value, required this.data, required this.onRetry, this.loading});
  final AsyncValue<T> value;
  final Widget Function(T) data;
  final VoidCallback onRetry;
  final Widget? loading;

  @override
  Widget build(BuildContext context) => value.when(
    data: data,
    skipLoadingOnRefresh: false,
    loading: () => loading ?? const SkeletonGrid(),
    error: (e, _) => ErrorState(error: e, onRetry: onRetry),
  );
}

class NetImage extends StatelessWidget {
  const NetImage(this.url, {super.key, this.width = 400, this.fit = BoxFit.cover, this.radius = AppSpacing.radiusLg});
  final String? url;
  final int width;
  final BoxFit fit;
  final double radius;

  @override
  Widget build(BuildContext context) {
    final src = thumb(url, width: width);
    final placeholder = Container(
      color: AppColors.canvas,
      alignment: Alignment.center,
      child: const Icon(Icons.image_outlined, color: AppColors.muted),
    );
    return ClipRRect(
      borderRadius: BorderRadius.circular(radius),
      child: src.isEmpty
          ? placeholder
          : CachedNetworkImage(
              imageUrl: src,
              fit: fit,
              placeholder: (_, _) => const Skeleton(height: double.infinity, radius: 0),
              errorWidget: (_, _, _) => placeholder,
            ),
    );
  }
}

class Avatar extends StatelessWidget {
  const Avatar({super.key, this.url, required this.name, this.size = 44});
  final String? url;
  final String name;
  final double size;

  @override
  Widget build(BuildContext context) {
    return SizedBox.square(
      dimension: size,
      child: url == null || url!.isEmpty
          ? CircleAvatar(
              backgroundColor: AppColors.voltTint,
              child: Icon(Icons.person_rounded, color: AppColors.voltInk, size: size * 0.58),
            )
          : NetImage(url, width: (size * 3).round(), radius: size),
    );
  }
}

/// Coloured pill for review/product/stock statuses.
class StatusPill extends StatelessWidget {
  const StatusPill(this.status, {super.key});
  final String status;

  @override
  Widget build(BuildContext context) {
    final (fg, bg) = switch (status) {
      'approved' || 'published' || 'in_stock' => (AppColors.success, AppColors.successTint),
      'pending' || 'draft' || 'low_stock' => (AppColors.warning, AppColors.warningTint),
      'rejected' || 'suspended' || 'hidden' || 'out_of_stock' => (AppColors.danger, AppColors.dangerTint),
      _ => (AppColors.inkSoft, AppColors.canvas),
    };
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
      decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(999)),
      child: Text(
        humanize(status),
        style: TextStyle(color: fg, fontSize: 12, fontWeight: FontWeight.w600),
      ),
    );
  }
}

void showSnack(BuildContext context, String message, {bool error = false}) {
  ScaffoldMessenger.of(context)
    ..hideCurrentSnackBar()
    ..showSnackBar(SnackBar(content: Text(message), backgroundColor: error ? AppColors.danger : AppColors.ink));
}
