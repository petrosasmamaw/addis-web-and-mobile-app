import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/api_client.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/widgets/brand_ui.dart';
import '../../../core/widgets/cards.dart';
import '../../../core/widgets/loading.dart';
import '../../../core/widgets/paged_list.dart';
import '../../../core/widgets/states.dart';
import '../../../l10n/app_localizations.dart';
import '../../product/presentation/product_screens.dart';
import '../data/catalog_repository.dart';
import '../data/models.dart';

/// Public shop page: navy header, about card, items grid and a sticky Contact bar.
class ShopScreen extends ConsumerWidget {
  const ShopScreen({super.key, required this.slug});
  final String slug;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final async = ref.watch(shopProvider(slug));
    final repo = ref.watch(catalogRepoProvider);
    ref.watch(contactPrefetchProvider('shops/$slug')); // so "Contact" opens instantly
    return Scaffold(
      backgroundColor: AppColors.canvas,
      body: async.when(
        loading: () => const Center(child: CircularProgressIndicator()),
        error: (e, _) => SafeArea(
          child: Column(
            children: [
              const Align(alignment: Alignment.centerLeft, child: BackButton()),
              Expanded(
                child: AppException.from(e).status == 404
                    ? const EmptyState(icon: Icons.storefront_outlined, title: 'Shop not found')
                    : ErrorState(error: e, onRetry: () => ref.invalidate(shopProvider(slug))),
              ),
            ],
          ),
        ),
        data: (s) => PagedList<ProductCard>(
          grid: true,
          reloadKey: slug,
          load: (page) => repo.shopProducts(slug, page: page),
          onRefresh: () async => ref.invalidate(shopProvider(slug)),
          itemBuilder: (_, p) => ProductTile(p),
          empty: const EmptyState(
            icon: Icons.inventory_2_outlined,
            title: 'No items yet',
            message: 'This shop has not listed any products.',
          ),
          header: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              NavyHero(
                back: true,
                eyebrow: 'Shop',
                title: s.name,
                leading: RingAvatar(url: s.logoUrl, name: s.name),
                child: Padding(
                  padding: const EdgeInsets.only(top: AppSpacing.md),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Wrap(
                        spacing: 8,
                        runSpacing: 8,
                        children: [
                          const HeroChip(Icons.verified_rounded, 'Verified shop'),
                          if (s.city != null) HeroChip(Icons.place_outlined, s.city!),
                        ],
                      ),
                      const SizedBox(height: AppSpacing.lg),
                      HeroStats([
                        HeroStat(icon: Icons.inventory_2_outlined, label: 'Items', value: '${s.productCount}'),
                        HeroStat(icon: Icons.place_outlined, label: 'City', value: s.city ?? '—'),
                      ]),
                    ],
                  ),
                ),
              ),
              if (s.description != null && s.description!.trim().isNotEmpty)
                SectionCard(
                  title: 'About',
                  icon: Icons.info_outline_rounded,
                  margin: const EdgeInsets.fromLTRB(AppSpacing.lg, AppSpacing.lg, AppSpacing.lg, 0),
                  child: Text(s.description!, style: AppText.body),
                ),
              const Padding(
                padding: EdgeInsets.fromLTRB(AppSpacing.lg, AppSpacing.xl, AppSpacing.lg, 0),
                child: SectionTitle('Products'),
              ),
            ],
          ),
        ),
      ),
      bottomNavigationBar: async.value == null
          ? null
          : BottomActionBar(
              child: AsyncFilledButton(
                onPressed: () => revealContact(context, ref, 'shops', slug),
                icon: const Icon(Icons.phone_outlined),
                label: Text(AppLocalizations.of(context).contact),
              ),
            ),
    );
  }
}
