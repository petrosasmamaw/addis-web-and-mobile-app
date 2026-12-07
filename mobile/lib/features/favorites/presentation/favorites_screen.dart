import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/widgets/cards.dart';
import '../../../core/widgets/paged_list.dart';
import '../../../core/widgets/states.dart';
import '../../../l10n/app_localizations.dart';
import '../../catalog/data/catalog_repository.dart';
import '../../catalog/data/models.dart';

class FavoritesScreen extends ConsumerStatefulWidget {
  const FavoritesScreen({super.key});
  @override
  ConsumerState<FavoritesScreen> createState() => _FavoritesState();
}

class _FavoritesState extends ConsumerState<FavoritesScreen> {
  final _key = GlobalKey<PagedListState<ProductCard>>();

  @override
  Widget build(BuildContext context) {
    final repo = ref.watch(catalogRepoProvider);
    return Scaffold(
      body: Column(
        children: [
          BrandHeader(
            actions: [CircleIconButton(icon: Icons.person_outline_rounded, onPressed: () => context.go('/account'))],
          ),
          Expanded(
            child: PagedList<ProductCard>(
              key: _key,
              grid: true,
              header: Padding(
                padding: const EdgeInsets.fromLTRB(16, 20, 16, 0),
                child: Row(
                  children: [
                    Expanded(child: SectionTitle(AppLocalizations.of(context).navSaved)),
                    const TintIcon(Icons.favorite_rounded, size: 34),
                  ],
                ),
              ),
              load: (page) => repo.favorites(page: page),
              itemBuilder: (_, p) => GestureDetector(
                // Refresh after returning, in case it was unsaved on the detail page.
                onTap: () => context.push('/product/${p.slug}').then((_) => _key.currentState?.reload()),
                child: AbsorbPointer(child: ProductTile(p)),
              ),
              empty: EmptyState(
                icon: Icons.favorite_border,
                title: 'No saved products',
                message: 'Tap the heart on a product to keep it here.',
                action: OutlinedButton(onPressed: () => context.go('/browse'), child: const Text('Browse products')),
              ),
            ),
          ),
        ],
      ),
    );
  }
}
