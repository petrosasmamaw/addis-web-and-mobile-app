import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../../core/widgets/app_refresh.dart';
import '../../../core/network/api_client.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/utils/format.dart';
import '../../../core/widgets/cards.dart';
import '../../../core/widgets/states.dart';
import '../../../l10n/app_localizations.dart';
import '../../auth/presentation/session.dart';
import '../../catalog/data/catalog_repository.dart';
import '../../catalog/data/models.dart';
import '../../../core/widgets/loading.dart';

/// Reveals contact for [kind]/[id]. Guests are sent to login and back.
Future<void> revealContact(BuildContext context, WidgetRef ref, String kind, String id) async {
  final repo = ref.read(catalogRepoProvider);
  try {
    // Preloaded by the screen: open at once and record the click in the background.
    final ready = ref.read(contactPrefetchProvider('$kind/$id')).value;
    if (ready != null) unawaited(repo.contactClick(kind, id).catchError((_) {}));
    final c = ready ?? await repo.contact(kind, id);
    if (context.mounted) {
      await showModalBottomSheet<void>(
        context: context,
        builder: (_) => ContactSheet(contact: c),
      );
    }
  } catch (e) {
    if (context.mounted) showSnack(context, AppException.from(e).message, error: true);
  }
}

class ContactSheet extends StatelessWidget {
  const ContactSheet({super.key, required this.contact});
  final Contact contact;

  Future<void> _open(BuildContext context, Uri uri) async {
    final ok = await launchUrl(uri, mode: LaunchMode.externalApplication);
    if (!ok && context.mounted) showSnack(context, 'No app can open this link', error: true);
  }

  /// One contact line: tap anywhere on it to copy the value.
  Widget _row(BuildContext context, IconData icon, String value, {String? display, Key? textKey}) => Padding(
    padding: const EdgeInsets.only(bottom: AppSpacing.sm),
    child: Material(
      color: AppColors.canvas,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(AppSpacing.radiusLg),
        side: const BorderSide(color: AppColors.line),
      ),
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: () async {
          await Clipboard.setData(ClipboardData(text: value));
          if (context.mounted) showSnack(context, 'Copied to clipboard');
        },
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: AppSpacing.md, vertical: 10),
          child: Row(
            children: [
              Icon(icon, size: 20, color: AppColors.muted),
              const SizedBox(width: AppSpacing.md),
              Expanded(
                child: Text(display ?? value, key: textKey, style: AppText.body),
              ),
              const SizedBox(width: AppSpacing.sm),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                decoration: BoxDecoration(color: AppColors.ink, borderRadius: BorderRadius.circular(999)),
                child: const Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Icon(Icons.copy_rounded, size: 14, color: Colors.white),
                    SizedBox(width: 4),
                    Text(
                      'Copy',
                      style: TextStyle(color: Colors.white, fontSize: 12, fontWeight: FontWeight.w600),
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

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);
    final c = contact;
    return SafeArea(
      child: Padding(
        padding: const EdgeInsets.fromLTRB(AppSpacing.xl, 0, AppSpacing.xl, AppSpacing.xl),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text(c.name, style: AppText.h1),
            const SizedBox(height: AppSpacing.md),
            _row(
              context,
              Icons.phone_outlined,
              c.phone,
              display: formatPhone(c.phone),
              textKey: const Key('contact-phone'),
            ),
            if (c.telegramUsername != null && c.telegramUsername!.isNotEmpty)
              _row(context, Icons.send_outlined, '@${telegramHandle(c.telegramUsername!)}'),
            if (c.address != null && c.address!.trim().isNotEmpty) _row(context, Icons.place_outlined, c.address!),
            const SizedBox(height: AppSpacing.xl),
            FilledButton.icon(
              key: const Key('contact-call'),
              onPressed: () => _open(context, Uri(scheme: 'tel', path: c.phone)),
              icon: const Icon(Icons.call),
              label: Text(l.call),
            ),
            if (c.telegramUsername != null && c.telegramUsername!.isNotEmpty) ...[
              const SizedBox(height: AppSpacing.md),
              OutlinedButton.icon(
                key: const Key('contact-telegram'),
                onPressed: () => _open(context, Uri.parse('https://t.me/${telegramHandle(c.telegramUsername!)}')),
                icon: const Icon(Icons.send),
                label: Text(l.telegram),
              ),
            ],
          ],
        ),
      ),
    );
  }
}

class ProductDetailScreen extends ConsumerStatefulWidget {
  const ProductDetailScreen({super.key, required this.idOrSlug});
  final String idOrSlug;
  @override
  ConsumerState<ProductDetailScreen> createState() => _ProductDetailState();
}

class _ProductDetailState extends ConsumerState<ProductDetailScreen> {
  bool? _fav;
  int _page = 0;
  final _pc = PageController();

  @override
  void dispose() {
    _pc.dispose();
    super.dispose();
  }

  Future<void> _toggleFav(ProductDetail p) async {
    if (ref.read(currentUserProvider) == null) {
      context.push(Uri(path: '/login', queryParameters: {'next': '/product/${widget.idOrSlug}'}).toString());
      return;
    }
    final next = !(_fav ?? p.isFavorite);
    setState(() => _fav = next);
    try {
      await ref.read(catalogRepoProvider).setFavorite(p.card.id, next);
      if (mounted) showSnack(context, next ? 'Saved' : 'Removed from saved');
    } catch (e) {
      if (!mounted) return;
      setState(() => _fav = !next);
      showSnack(context, AppException.from(e).message, error: true);
    }
  }

  @override
  Widget build(BuildContext context) {
    final async = ref.watch(productProvider(widget.idOrSlug));
    // Preload the contact once the product is known, so "Contact" opens instantly.
    final pid = async.value?.card.id;
    if (pid != null) ref.watch(contactPrefetchProvider('products/$pid'));
    final l = AppLocalizations.of(context);
    return Scaffold(
      appBar: AppBar(
        automaticallyImplyLeading: false,
        titleSpacing: AppSpacing.md,
        shape: const Border(bottom: BorderSide(color: AppColors.line)),
        title: Row(
          children: [
            if (context.canPop()) ...[
              CircleIconButton(icon: Icons.arrow_back_rounded, onPressed: () => context.pop()),
              const SizedBox(width: 6),
            ],
            const BrandLogo(),
          ],
        ),
        actions: [
          if (async.value != null)
            CircleIconButton(
              key: const Key('fav-btn'),
              onPressed: () => _toggleFav(async.value!),
              icon: (_fav ?? async.value!.isFavorite) ? Icons.favorite_rounded : Icons.favorite_border_rounded,
              color: (_fav ?? async.value!.isFavorite) ? AppColors.danger : AppColors.ink,
            ),
          const SizedBox(width: 12),
        ],
      ),
      body: AppRefresh(
        onRefresh: () async {
          ref.invalidate(productProvider(widget.idOrSlug));
          ref.invalidate(productRowProvider);
          await ref.read(productProvider(widget.idOrSlug).future);
        },
        child: AsyncView(
          value: async,
          onRetry: () => ref.invalidate(productProvider(widget.idOrSlug)),
          loading: const SkeletonDetail(),
          data: (p) => ListView(
            padding: const EdgeInsets.only(bottom: 100),
            children: [
              Padding(
                padding: const EdgeInsets.fromLTRB(AppSpacing.lg, AppSpacing.sm, AppSpacing.lg, 0),
                child: AspectRatio(
                  aspectRatio: 1,
                  child: Container(
                    clipBehavior: Clip.antiAlias,
                    decoration: cardDecoration().copyWith(gradient: brandTintGradient),
                    child: Stack(
                      children: [
                        PageView(
                          controller: _pc,
                          onPageChanged: (i) => setState(() => _page = i),
                          children: [
                            if (p.images.isEmpty) const NetImage(null, radius: 0),
                            for (final img in p.images) NetImage(img.url, width: 1000, radius: 0, fit: BoxFit.contain),
                          ],
                        ),
                        if (p.images.length > 1)
                          Positioned(
                            left: 0,
                            right: 0,
                            bottom: 12,
                            child: Row(
                              mainAxisAlignment: MainAxisAlignment.center,
                              children: [
                                for (var i = 0; i < p.images.length; i++)
                                  AnimatedContainer(
                                    duration: const Duration(milliseconds: 200),
                                    margin: const EdgeInsets.symmetric(horizontal: 3),
                                    width: i == _page ? 18 : 7,
                                    height: 7,
                                    decoration: BoxDecoration(
                                      color: i == _page ? AppColors.voltInk : AppColors.line,
                                      borderRadius: BorderRadius.circular(4),
                                    ),
                                  ),
                              ],
                            ),
                          ),
                        Positioned(
                          right: 12,
                          top: 12,
                          child: Container(
                            padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 3),
                            decoration: BoxDecoration(
                              color: AppColors.ink.withValues(alpha: 0.75),
                              borderRadius: BorderRadius.circular(999),
                            ),
                            child: Text(
                              '${p.images.isEmpty ? 0 : _page + 1}/${p.images.length}',
                              style: const TextStyle(color: Colors.white, fontSize: 12, fontWeight: FontWeight.w600),
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
              if (p.images.length > 1)
                SizedBox(
                  height: 76,
                  child: ListView.separated(
                    scrollDirection: Axis.horizontal,
                    padding: const EdgeInsets.fromLTRB(AppSpacing.lg, AppSpacing.md, AppSpacing.lg, 0),
                    itemCount: p.images.length,
                    separatorBuilder: (_, _) => const SizedBox(width: 8),
                    itemBuilder: (_, i) => GestureDetector(
                      onTap: () =>
                          _pc.animateToPage(i, duration: const Duration(milliseconds: 300), curve: Curves.easeOut),
                      child: AnimatedContainer(
                        duration: const Duration(milliseconds: 200),
                        width: 64,
                        clipBehavior: Clip.antiAlias,
                        decoration: BoxDecoration(
                          color: AppColors.surface,
                          borderRadius: BorderRadius.circular(12),
                          border: Border.all(
                            color: i == _page ? AppColors.voltInk : AppColors.line,
                            width: i == _page ? 2 : 1,
                          ),
                        ),
                        child: NetImage(p.images[i].url, width: 200, radius: 0),
                      ),
                    ),
                  ),
                ),
              Padding(
                padding: const EdgeInsets.all(AppSpacing.lg),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Container(
                      width: double.infinity,
                      padding: const EdgeInsets.all(AppSpacing.lg),
                      decoration: cardDecoration(),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(p.card.title, style: AppText.h1),
                          const SizedBox(height: AppSpacing.md),
                          Row(
                            children: [
                              Flexible(child: Text(formatPrice(p.card.price, p.card.currency), style: AppText.priceLg)),
                              if (p.card.isNegotiable) ...[
                                const SizedBox(width: 10),
                                Container(
                                  padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                                  decoration: BoxDecoration(
                                    color: AppColors.accentTint,
                                    borderRadius: BorderRadius.circular(999),
                                  ),
                                  child: const Text(
                                    'Negotiable',
                                    style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: AppColors.ink),
                                  ),
                                ),
                              ],
                            ],
                          ),
                          const SizedBox(height: AppSpacing.md),
                          Wrap(spacing: 8, children: [StatusPill(p.card.stockStatus), StatusPill(p.card.condition)]),
                        ],
                      ),
                    ),
                    const SizedBox(height: AppSpacing.xl),
                    const SectionTitle('Seller'),
                    const SizedBox(height: AppSpacing.md),
                    ListTile(
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(AppSpacing.radiusLg),
                        side: const BorderSide(color: AppColors.line),
                      ),
                      tileColor: AppColors.surface,
                      contentPadding: const EdgeInsets.symmetric(horizontal: AppSpacing.md),
                      leading: Avatar(url: p.card.shop.logoUrl, name: p.card.shop.name),
                      title: Text(p.card.shop.name, style: AppText.label),
                      subtitle: Text(p.card.shop.city),
                      trailing: const TintIcon(Icons.storefront_outlined, size: 34),
                      onTap: () => context.push('/shops/${p.card.shop.slug}'),
                    ),
                    if (p.description != null) ...[
                      const SizedBox(height: AppSpacing.xl),
                      const SectionTitle('Description'),
                      const SizedBox(height: AppSpacing.md),
                      Container(
                        width: double.infinity,
                        padding: const EdgeInsets.all(AppSpacing.lg),
                        decoration: cardDecoration(),
                        child: Text(p.description!, style: AppText.body),
                      ),
                    ],
                    const SizedBox(height: AppSpacing.xl),
                    const SectionTitle('Details'),
                    const SizedBox(height: AppSpacing.md),
                    Container(
                      width: double.infinity,
                      padding: const EdgeInsets.symmetric(horizontal: AppSpacing.md, vertical: AppSpacing.sm),
                      decoration: cardDecoration(),
                      child: Column(
                        children: [
                          for (final (k, v) in [
                            ('Category', p.categoryName),
                            if (p.card.brand != null) ('Brand', p.card.brand!),
                            if (p.model != null) ('Model', p.model!),
                            if (p.warrantyMonths != null) ('Warranty', '${p.warrantyMonths} months'),
                            for (final e in p.specs.entries) (e.key, e.value),
                          ])
                            Padding(
                              padding: const EdgeInsets.symmetric(vertical: 6),
                              child: Row(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  SizedBox(width: 130, child: Text(k, style: AppText.small)),
                                  Expanded(
                                    child: Text(
                                      v,
                                      style: AppText.body.copyWith(color: AppColors.ink, fontWeight: FontWeight.w500),
                                    ),
                                  ),
                                ],
                              ),
                            ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
              _SubCategories(p.categorySlug),
              ProductRow(
                title: 'More in ${p.categoryName}',
                filter: ProductFilter(category: p.categorySlug),
                exclude: p.card.id,
                seeAll: '/browse?category=${p.categorySlug}',
              ),
              ProductRow(
                title: 'More from ${p.card.shop.name}',
                filter: ProductFilter(shop: p.card.shop.slug),
                exclude: p.card.id,
                icon: Icons.storefront_outlined,
              ),
              const SizedBox(height: AppSpacing.lg),
            ],
          ),
        ),
      ),
      bottomNavigationBar: async.value == null
          ? null
          : DecoratedBox(
              decoration: const BoxDecoration(
                color: AppColors.surface,
                border: Border(top: BorderSide(color: AppColors.line)),
              ),
              child: SafeArea(
                child: Padding(
                  padding: const EdgeInsets.fromLTRB(AppSpacing.lg, AppSpacing.md, AppSpacing.lg, AppSpacing.md),
                  child: AsyncFilledButton(
                    key: const Key('contact-btn'),
                    onPressed: () => revealContact(context, ref, 'products', async.value!.card.id),
                    icon: const Icon(Icons.phone_outlined),
                    label: Text(l.contact),
                  ),
                ),
              ),
            ),
    );
  }
}

/// The product's sub-category and its sibling sub-categories as chips; tap one to browse it.
class _SubCategories extends ConsumerWidget {
  const _SubCategories(this.slug);
  final String slug;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final cats = ref.watch(categoriesProvider).value ?? const <Category>[];
    final parent =
        cats.where((c) => c.children.any((k) => k.slug == slug)).firstOrNull ??
        cats.where((c) => c.slug == slug).firstOrNull;
    if (parent == null || parent.children.isEmpty) return const SizedBox.shrink();
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        SectionHeader(parent.name, action: 'See all', onAction: () => context.go('/browse?category=${parent.slug}')),
        SizedBox(
          height: 40,
          child: ListView.separated(
            scrollDirection: Axis.horizontal,
            padding: const EdgeInsets.symmetric(horizontal: AppSpacing.lg),
            itemCount: parent.children.length,
            separatorBuilder: (_, _) => const SizedBox(width: 8),
            itemBuilder: (_, i) {
              final c = parent.children[i];
              return ChoiceChip(
                avatar: Icon(categoryIcon(c.icon ?? parent.icon), size: 16),
                label: Text(c.name),
                selected: c.slug == slug,
                onSelected: (_) => context.go('/browse?category=${c.slug}'),
              );
            },
          ),
        ),
      ],
    );
  }
}

/// One horizontal row of product cards for a filter, minus the product being viewed.
class ProductRow extends ConsumerWidget {
  const ProductRow({super.key, required this.title, required this.filter, this.exclude, this.seeAll, this.icon});
  final String title;
  final ProductFilter filter;
  final String? exclude;
  final String? seeAll;
  final IconData? icon;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final async = ref.watch(productRowProvider(filter));
    final list = async.value?.where((x) => x.id != exclude).toList();
    if (list != null && list.isEmpty) return const SizedBox.shrink();
    if (list == null && async.hasError) return const SizedBox.shrink();
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        SectionHeader(
          title,
          action: seeAll == null ? null : 'See all',
          onAction: seeAll == null ? null : () => context.go(seeAll!),
        ),
        SizedBox(
          height: 270,
          child: AnimatedSwitcher(
            duration: const Duration(milliseconds: 250),
            child: list == null
                ? ListView.separated(
                    key: const ValueKey('loading'),
                    scrollDirection: Axis.horizontal,
                    physics: const NeverScrollableScrollPhysics(),
                    padding: const EdgeInsets.symmetric(horizontal: AppSpacing.lg),
                    itemCount: 3,
                    separatorBuilder: (_, _) => const SizedBox(width: AppSpacing.md),
                    itemBuilder: (_, _) => const Skeleton(width: 160, height: 270),
                  )
                : ListView.separated(
                    key: const ValueKey('data'),
                    scrollDirection: Axis.horizontal,
                    padding: const EdgeInsets.symmetric(horizontal: AppSpacing.lg),
                    itemCount: list.length,
                    separatorBuilder: (_, _) => const SizedBox(width: AppSpacing.md),
                    itemBuilder: (_, i) => SizedBox(width: 160, child: ProductTile(list[i])),
                  ),
          ),
        ),
      ],
    );
  }
}
