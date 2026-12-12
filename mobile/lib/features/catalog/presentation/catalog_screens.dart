import 'dart:async';
import 'dart:math' as math;
import 'dart:ui';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/theme/app_theme.dart';
import '../../../core/utils/format.dart';
import '../../../core/widgets/app_refresh.dart';
import '../../../core/widgets/cards.dart';
import '../../../core/widgets/loading.dart';
import '../../../core/widgets/paged_list.dart';
import '../../../core/widgets/states.dart';
import '../../../l10n/app_localizations.dart';
import '../../auth/presentation/session.dart';
import '../data/catalog_repository.dart';
import '../data/models.dart';

/// Search card shared by Home: tap the field to search, the tune button to browse with filters.
class _SearchField extends StatelessWidget {
  const _SearchField();
  @override
  Widget build(BuildContext context) => BrandSearchBar(
    field: SearchHintField(
      key: const Key('search-field'),
      hint: AppLocalizations.of(context).searchHint,
      onTap: () => context.push('/search'),
    ),
    onFilter: () => context.go('/browse'),
  );
}

/// Header actions shared by the main tabs (saved for customers, account for all).
List<Widget> brandActions(BuildContext context, {required bool provider}) => [
  if (!provider) CircleIconButton(icon: Icons.favorite_border_rounded, onPressed: () => context.go('/saved')),
  CircleIconButton(icon: Icons.person_outline_rounded, onPressed: () => context.go('/account')),
];

class _Promo {
  const _Promo(this.title, this.text, this.image, this.actions, [this.alignment = Alignment.center]);
  final String title, text, image;
  final Alignment alignment;

  /// Buttons on the slide: (label, route); the first is filled accent, the rest glass outline.
  final List<(String, String)> actions;
}

const _promoTextShadow = [
  Shadow(color: Color(0xAA101D49), blurRadius: 10, offset: Offset(0, 1)),
  Shadow(color: Color(0x55101D49), blurRadius: 18, offset: Offset(0, 2)),
];

/// Frosted pill — only on promo CTAs, not on the headline copy.
class _PromoGlassButton extends StatelessWidget {
  const _PromoGlassButton({required this.label, required this.primary, required this.onTap});
  final String label;
  final bool primary;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => ClipRRect(
    borderRadius: BorderRadius.circular(99),
    child: BackdropFilter(
      filter: ImageFilter.blur(sigmaX: 14, sigmaY: 14),
      child: Material(
        color: Colors.white.withValues(alpha: primary ? 0.18 : 0.12),
        shape: StadiumBorder(
          side: BorderSide(color: Colors.white.withValues(alpha: primary ? 0.55 : 0.4), width: 1.1),
        ),
        child: InkWell(
          onTap: onTap,
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 7),
            child: Text(
              label,
              style: const TextStyle(
                fontSize: 12,
                fontWeight: FontWeight.w800,
                color: Colors.white,
              ),
            ),
          ),
        ),
      ),
    ),
  );
}

class _PromoCarousel extends StatefulWidget {
  const _PromoCarousel();
  @override
  State<_PromoCarousel> createState() => _PromoCarouselState();
}

class _PromoCarouselState extends State<_PromoCarousel> {
  static const _slides = [
    _Promo(
      'Quality electrical\nsupplies',
      'Cables, lighting, solar and tools from verified local shops.',
      'assets/promo/promo-supplies.jpg',
      [('Shop now', '/browse')],
      Alignment(0.4, 0),
    ),
    _Promo(
      'Trusted electricians\nnear you',
      'Filter by skill and contact pros in your area.',
      'assets/promo/promo-electricians.jpg',
      [('Find now', '/electricians')],
      Alignment(0.62, -0.55),
    ),
    _Promo(
      'Open your shop\nhere',
      'List products, manage stock, and reach buyers nationwide.',
      'assets/promo/promo-shop.jpg',
      [('Register as shop', '/register?role=shop')],
      Alignment(0.35, -0.35),
    ),
    _Promo(
      'Get hired as an\nelectrician',
      'Show your skills, portfolio and get direct calls from customers.',
      'assets/promo/promo-hire.jpg',
      [('Register as electrician', '/register?role=electrician')],
      Alignment(0.62, -0.82),
    ),
  ];
  final _pc = PageController();
  int _i = 0;
  Timer? _t;

  @override
  void initState() {
    super.initState();
    _t = Timer.periodic(const Duration(seconds: 5), (_) {
      if (_pc.hasClients) {
        _pc.animateToPage(
          (_i + 1) % _slides.length,
          duration: const Duration(milliseconds: 450),
          curve: Curves.easeOut,
        );
      }
    });
  }

  @override
  void dispose() {
    _t?.cancel();
    _pc.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => Column(
    children: [
      SizedBox(
        height: 176,
        child: PageView.builder(
          controller: _pc,
          itemCount: _slides.length,
          onPageChanged: (i) => setState(() => _i = i),
          itemBuilder: (_, i) {
            final s = _slides[i];
            final textW = math.min(MediaQuery.sizeOf(context).width - 56, 280.0);
            return Padding(
              padding: const EdgeInsets.symmetric(horizontal: AppSpacing.lg),
              child: ClipRRect(
                borderRadius: BorderRadius.circular(AppSpacing.radiusLg),
                child: DecoratedBox(
                  decoration: const BoxDecoration(color: Color(0xFF0A162E)),
                  child: Stack(
                    fit: StackFit.expand,
                    children: [
                      Image.asset(s.image, fit: BoxFit.cover, alignment: s.alignment),
                      DecoratedBox(
                        decoration: BoxDecoration(
                          gradient: LinearGradient(
                            begin: Alignment.centerLeft,
                            end: Alignment.centerRight,
                            colors: [
                              const Color(0xFF0A162E).withValues(alpha: 0.85),
                              const Color(0xFF0A162E).withValues(alpha: 0.32),
                              Colors.transparent,
                            ],
                            stops: const [0, 0.52, 1],
                          ),
                        ),
                      ),
                      DecoratedBox(
                        decoration: BoxDecoration(
                          gradient: LinearGradient(
                            begin: Alignment.bottomCenter,
                            end: Alignment.topCenter,
                            colors: [
                              const Color(0xFF0A162E).withValues(alpha: 0.35),
                              Colors.transparent,
                            ],
                            stops: const [0, 0.45],
                          ),
                        ),
                      ),
                      Padding(
                        padding: const EdgeInsets.fromLTRB(16, 14, 14, 14),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            SizedBox(
                              width: textW,
                              child: Text(
                                s.title,
                                style: const TextStyle(
                                  fontSize: 18,
                                  height: 1.15,
                                  fontWeight: FontWeight.w800,
                                  color: Colors.white,
                                  shadows: _promoTextShadow,
                                ),
                              ),
                            ),
                            const SizedBox(height: 5),
                            SizedBox(
                              width: textW,
                              child: Text(
                                s.text,
                                maxLines: 2,
                                style: const TextStyle(
                                  fontSize: 11.5,
                                  height: 1.3,
                                  fontWeight: FontWeight.w600,
                                  color: AppColors.accent,
                                  shadows: _promoTextShadow,
                                ),
                              ),
                            ),
                            const Spacer(),
                            Row(
                              children: [
                                for (final (j, (label, route)) in s.actions.indexed) ...[
                                  if (j > 0) const SizedBox(width: 8),
                                  Flexible(
                                    child: FittedBox(
                                      fit: BoxFit.scaleDown,
                                      alignment: Alignment.centerLeft,
                                      child: _PromoGlassButton(
                                        label: label,
                                        primary: j == 0,
                                        onTap: () =>
                                            route.startsWith('/register') ? context.push(route) : context.go(route),
                                      ),
                                    ),
                                  ),
                                ],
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
          },
        ),
      ),
      const SizedBox(height: 10),
      Row(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          for (var i = 0; i < _slides.length; i++)
            AnimatedContainer(
              duration: const Duration(milliseconds: 250),
              margin: const EdgeInsets.symmetric(horizontal: 3),
              width: i == _i ? 20 : 7,
              height: 7,
              decoration: BoxDecoration(
                color: i == _i ? AppColors.voltInk : AppColors.line,
                borderRadius: BorderRadius.circular(4),
              ),
            ),
        ],
      ),
    ],
  );
}

class HomeScreen extends ConsumerStatefulWidget {
  const HomeScreen({super.key});
  @override
  ConsumerState<HomeScreen> createState() => _HomeState();
}

class _HomeState extends ConsumerState<HomeScreen> {
  final _sc = ScrollController();
  bool _showTop = false;

  // Category filter: a top-level category and, optionally, one of its sub-categories.
  Category? _cat;
  String? _sub;

  // Every item for the filter, loaded a page at a time as you scroll.
  final _items = <ProductCard>[];
  int _page = 0;
  int _total = 0;
  bool _hasMore = true;
  bool _loading = false;
  Object? _error;
  int _gen = 0; // bumps on each filter change so late answers for an old filter are dropped
  int _seed = newShuffleSeed(); // random order for the "All" list; new on every refresh

  @override
  void initState() {
    super.initState();
    _sc.addListener(() {
      final show = _sc.offset > 600;
      if (show != _showTop) setState(() => _showTop = show);
      if (_sc.position.extentAfter < 800) _more();
    });
    _more();
  }

  @override
  void dispose() {
    _sc.dispose();
    super.dispose();
  }

  Future<void> _reset() async {
    _gen++;
    _seed = newShuffleSeed();
    setState(() {
      _items.clear();
      _page = 0;
      _total = 0;
      _hasMore = true;
      _loading = false;
      _error = null;
    });
    await _more();
  }

  Future<void> _more() async {
    if (_loading || !_hasMore) return;
    final gen = _gen;
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final r = await ref
          .read(catalogRepoProvider)
          .products(
            ProductFilter(category: _sub ?? _cat?.slug, seed: _seed),
            page: _page + 1,
          );
      if (!mounted || gen != _gen) return;
      setState(() {
        _items.addAll(r.items);
        _page = r.meta.page;
        _total = r.meta.total;
        _hasMore = r.hasMore;
        _loading = false;
      });
      // Short page: keep filling until it scrolls or runs out.
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted && _sc.hasClients && _sc.position.extentAfter < 800) _more();
      });
    } catch (e) {
      if (mounted && gen == _gen) {
        setState(() {
          _error = e;
          _loading = false;
        });
      }
    }
  }

  void _pick(Category? c) {
    if (c?.slug == _cat?.slug && _sub == null) return;
    setState(() {
      _cat = c;
      _sub = null;
    });
    _reset();
  }

  void _pickSub(String? slug) {
    if (slug == _sub) return;
    setState(() => _sub = slug);
    _reset();
  }

  @override
  Widget build(BuildContext context) {
    final cats = ref.watch(categoriesProvider);
    final electricians = ref.watch(homeElectriciansProvider);
    final user = ref.watch(currentUserProvider);
    final cat = _cat;
    final title = cat == null
        ? 'All items'
        : (_sub == null ? cat.name : cat.children.where((c) => c.slug == _sub).firstOrNull?.name ?? cat.name);

    return Scaffold(
      floatingActionButton: _showTop
          ? FloatingActionButton.small(
              heroTag: 'home-top',
              shape: const CircleBorder(),
              onPressed: () => _sc.animateTo(0, duration: const Duration(milliseconds: 400), curve: Curves.easeOut),
              child: const Icon(Icons.keyboard_arrow_up_rounded),
            )
          : null,
      body: Column(
        children: [
          BrandHeader(
            actions: brandActions(context, provider: user?.isProvider == true),
            search: const _SearchField(),
          ),
          StatusBanner(user),
          Expanded(
            child: AppRefresh(
              onRefresh: () async {
                ref.invalidate(categoriesProvider);
                ref.invalidate(homeElectriciansProvider);
                await _reset();
              },
              child: CustomScrollView(
                controller: _sc,
                physics: const AlwaysScrollableScrollPhysics(),
                slivers: [
                  const SliverToBoxAdapter(
                    child: Padding(
                      padding: EdgeInsets.only(top: AppSpacing.lg),
                      child: _PromoCarousel(),
                    ),
                  ),
                  SliverToBoxAdapter(
                    child: electricians.maybeWhen(
                      data: (list) => list.isEmpty
                          ? const SizedBox.shrink()
                          : Column(
                              crossAxisAlignment: CrossAxisAlignment.stretch,
                              children: [
                                SectionHeader(
                                  'Available electricians',
                                  action: 'See all',
                                  onAction: () => context.go('/electricians'),
                                ),
                                SizedBox(
                                  height: 196,
                                  child: ListView.separated(
                                    scrollDirection: Axis.horizontal,
                                    clipBehavior: Clip.none,
                                    padding: const EdgeInsets.symmetric(horizontal: AppSpacing.lg),
                                    itemCount: list.length,
                                    separatorBuilder: (_, _) => const SizedBox(width: AppSpacing.md),
                                    itemBuilder: (_, i) => ElectricianMiniCard(list[i]),
                                  ),
                                ),
                              ],
                            ),
                      orElse: () => const SizedBox.shrink(),
                    ),
                  ),
                  SliverToBoxAdapter(
                    child: cats.when(
                      data: (list) => Column(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          SectionHeader('Categories', action: 'See all', onAction: () => context.go('/browse')),
                          SizedBox(
                            height: 112,
                            child: ListView.separated(
                              scrollDirection: Axis.horizontal,
                              padding: const EdgeInsets.symmetric(horizontal: AppSpacing.lg),
                              itemCount: list.length + 1,
                              separatorBuilder: (_, _) => const SizedBox(width: 10),
                              itemBuilder: (_, i) => i == 0
                                  ? IconTile(
                                      icon: Icons.apps_rounded,
                                      label: 'All',
                                      selected: cat == null,
                                      onTap: () => _pick(null),
                                    )
                                  : CategoryTile(
                                      list[i - 1],
                                      selected: cat?.slug == list[i - 1].slug,
                                      onTap: () => _pick(list[i - 1]),
                                    ),
                            ),
                          ),
                          AnimatedSize(
                            duration: const Duration(milliseconds: 250),
                            curve: Curves.easeOut,
                            alignment: Alignment.topCenter,
                            child: cat == null || cat.children.isEmpty
                                ? const SizedBox(width: double.infinity)
                                : SizedBox(
                                    height: 52,
                                    child: ListView(
                                      scrollDirection: Axis.horizontal,
                                      padding: const EdgeInsets.fromLTRB(AppSpacing.lg, 12, AppSpacing.lg, 0),
                                      children: [
                                        for (final (slug, name) in [
                                          (null, 'All ${cat.name}'),
                                          for (final c in cat.children) (c.slug, c.name),
                                        ])
                                          Padding(
                                            padding: const EdgeInsets.only(right: 8),
                                            child: ChoiceChip(
                                              label: Text(name),
                                              selected: _sub == slug,
                                              onSelected: (_) => _pickSub(slug),
                                            ),
                                          ),
                                      ],
                                    ),
                                  ),
                          ),
                        ],
                      ),
                      loading: () =>
                          const Padding(padding: EdgeInsets.fromLTRB(16, 20, 16, 0), child: Skeleton(height: 112)),
                      error: (_, _) => const SizedBox.shrink(),
                    ),
                  ),
                  SliverToBoxAdapter(
                    child: SectionHeader(
                      _total > 0 ? '$title · $_total' : title,
                      action: 'See all',
                      onAction: () =>
                          context.go((_sub ?? cat?.slug) == null ? '/browse' : '/browse?category=${_sub ?? cat!.slug}'),
                    ),
                  ),
                  if (_items.isEmpty && _loading)
                    const SliverToBoxAdapter(child: SkeletonGrid(count: 4))
                  else if (_items.isEmpty && _error != null)
                    SliverToBoxAdapter(
                      child: ErrorState(error: _error!, onRetry: _reset),
                    )
                  else if (_items.isEmpty)
                    const SliverToBoxAdapter(
                      child: EmptyState(icon: Icons.inventory_2_outlined, title: 'No items in this category yet'),
                    )
                  else
                    SliverPadding(
                      padding: const EdgeInsets.symmetric(horizontal: AppSpacing.lg),
                      sliver: SliverGrid.builder(
                        gridDelegate: productGridDelegate,
                        itemCount: _items.length,
                        itemBuilder: (_, i) => ProductTile(_items[i]),
                      ),
                    ),
                  SliverToBoxAdapter(
                    child: _items.isEmpty
                        ? const SizedBox(height: AppSpacing.xxl)
                        : _error != null
                        ? Center(
                            child: TextButton(onPressed: _more, child: const Text('Couldn\'t load more. Retry')),
                          )
                        : _hasMore
                        ? const Padding(
                            padding: EdgeInsets.all(AppSpacing.lg),
                            child: Center(child: BouncingDots(size: 8)),
                          )
                        : const SizedBox(height: AppSpacing.xxl),
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}

/// A fresh random-order key for product lists.
int newShuffleSeed() => math.Random().nextInt(1 << 30);

class BrowseScreen extends ConsumerStatefulWidget {
  const BrowseScreen({super.key, this.initial = const ProductFilter()});
  final ProductFilter initial;
  @override
  ConsumerState<BrowseScreen> createState() => _BrowseState();
}

class _BrowseState extends ConsumerState<BrowseScreen> {
  late ProductFilter _f = widget.initial;
  int _seed = newShuffleSeed();

  @override
  void didUpdateWidget(BrowseScreen old) {
    super.didUpdateWidget(old);
    if (old.initial != widget.initial) _f = widget.initial;
  }

  Future<void> _openFilters() async {
    final res = await showModalBottomSheet<ProductFilter>(
      context: context,
      isScrollControlled: true,
      builder: (_) => FilterSheet(initial: _f),
    );
    if (res != null) setState(() => _f = res);
  }

  @override
  Widget build(BuildContext context) {
    final repo = ref.watch(catalogRepoProvider);
    final l = AppLocalizations.of(context);
    final user = ref.watch(currentUserProvider);
    return Scaffold(
      body: Column(
        children: [
          BrandHeader(
            actions: brandActions(context, provider: user?.isProvider == true),
            search: BrandSearchBar(
              field: SearchHintField(hint: _f.q ?? l.searchHint, onTap: () => context.push('/search')),
              onFilter: _openFilters,
              filterKey: const Key('filters-btn'),
              filterCount: _f.activeCount,
            ),
          ),
          Expanded(
            child: PagedList<ProductCard>(
              header: Padding(
                padding: const EdgeInsets.fromLTRB(16, 20, 8, 0),
                child: Row(
                  children: [
                    Expanded(child: SectionTitle(_f.q != null ? '“${_f.q}”' : l.navBrowse)),
                    if (_f.activeCount > 0 || _f.q != null)
                      TextButton.icon(
                        onPressed: () => setState(() => _f = const ProductFilter()),
                        icon: const Icon(Icons.close_rounded, size: 16),
                        label: Text(l.reset),
                      ),
                  ],
                ),
              ),
              grid: true,
              reloadKey: (_f, _seed),
              load: (page) => repo.products(_f.shuffled(_seed), page: page),
              onRefresh: () async => setState(() => _seed = newShuffleSeed()),
              itemBuilder: (_, p) => ProductTile(p),
              empty: EmptyState(
                icon: Icons.search_off,
                title: 'No products match',
                message: 'Try removing a filter.',
                action: OutlinedButton(
                  onPressed: () => setState(() => _f = const ProductFilter()),
                  child: Text(l.reset),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class FilterSheet extends ConsumerStatefulWidget {
  const FilterSheet({super.key, required this.initial});
  final ProductFilter initial;
  @override
  ConsumerState<FilterSheet> createState() => _FilterSheetState();
}

class _FilterSheetState extends ConsumerState<FilterSheet> {
  late String? _cat = widget.initial.category;
  late String? _cond = widget.initial.condition;
  late bool _inStock = widget.initial.inStock;
  late String _sort = widget.initial.sort;
  late final _min = TextEditingController(text: widget.initial.minPrice?.toStringAsFixed(0) ?? '');
  late final _max = TextEditingController(text: widget.initial.maxPrice?.toStringAsFixed(0) ?? '');

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);
    final cats = ref.watch(categoriesProvider).value ?? const [];
    final flat = [
      for (final c in cats) ...[c, ...c.children],
    ];
    Widget chips<T>(List<(T, String)> opts, T? value, void Function(T?) set) => Wrap(
      spacing: 8,
      runSpacing: 8,
      children: [
        for (final (v, label) in opts)
          ChoiceChip(label: Text(label), selected: v == value, onSelected: (on) => setState(() => set(on ? v : null))),
      ],
    );

    return Padding(
      padding: EdgeInsets.only(bottom: MediaQuery.viewInsetsOf(context).bottom),
      child: DraggableScrollableSheet(
        expand: false,
        initialChildSize: 0.8,
        maxChildSize: 0.95,
        builder: (_, scroll) => Column(
          children: [
            Expanded(
              child: ListView(
                controller: scroll,
                padding: const EdgeInsets.symmetric(horizontal: AppSpacing.xl),
                children: [
                  Text(l.filters, style: AppText.h1),
                  const SizedBox(height: AppSpacing.xl),
                  const Text('Sort', style: AppText.label),
                  const SizedBox(height: AppSpacing.sm),
                  chips(
                    [
                      ('newest', 'Newest'),
                      ('price_asc', 'Price: low to high'),
                      ('price_desc', 'Price: high to low'),
                      ('popular', 'Popular'),
                    ],
                    _sort,
                    (v) => _sort = v ?? 'newest',
                  ),
                  const SizedBox(height: AppSpacing.xl),
                  const Text('Category', style: AppText.label),
                  const SizedBox(height: AppSpacing.sm),
                  DropdownButtonFormField<String?>(
                    initialValue: flat.any((c) => c.slug == _cat) ? _cat : null,
                    isExpanded: true,
                    items: [
                      const DropdownMenuItem(value: null, child: Text('All categories')),
                      for (final c in cats) ...[
                        DropdownMenuItem(
                          value: c.slug,
                          child: Text(c.name, style: AppText.label),
                        ),
                        for (final ch in c.children) DropdownMenuItem(value: ch.slug, child: Text('   ${ch.name}')),
                      ],
                    ],
                    onChanged: (v) => setState(() => _cat = v),
                  ),
                  const SizedBox(height: AppSpacing.xl),
                  const Text('Price (ETB)', style: AppText.label),
                  const SizedBox(height: AppSpacing.sm),
                  Row(
                    children: [
                      Expanded(
                        child: TextField(
                          controller: _min,
                          keyboardType: TextInputType.number,
                          decoration: const InputDecoration(hintText: 'Min'),
                        ),
                      ),
                      const SizedBox(width: AppSpacing.md),
                      Expanded(
                        child: TextField(
                          controller: _max,
                          keyboardType: TextInputType.number,
                          decoration: const InputDecoration(hintText: 'Max'),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: AppSpacing.xl),
                  const Text('Condition', style: AppText.label),
                  const SizedBox(height: AppSpacing.sm),
                  chips([('new', 'New'), ('used', 'Used'), ('refurbished', 'Refurbished')], _cond, (v) => _cond = v),
                  SwitchListTile(
                    contentPadding: EdgeInsets.zero,
                    title: const Text('In stock only'),
                    value: _inStock,
                    onChanged: (v) => setState(() => _inStock = v),
                  ),
                ],
              ),
            ),
            const Divider(),
            Padding(
              padding: const EdgeInsets.all(AppSpacing.lg),
              child: Row(
                children: [
                  Expanded(
                    child: OutlinedButton(
                      onPressed: () => Navigator.pop(context, ProductFilter(q: widget.initial.q)),
                      child: Text(l.reset),
                    ),
                  ),
                  const SizedBox(width: AppSpacing.md),
                  Expanded(
                    child: FilledButton(
                      key: const Key('filters-apply'),
                      onPressed: () => Navigator.pop(
                        context,
                        ProductFilter(
                          q: widget.initial.q,
                          category: _cat,
                          minPrice: double.tryParse(_min.text),
                          maxPrice: double.tryParse(_max.text),
                          condition: _cond,
                          inStock: _inStock,
                          sort: _sort,
                        ),
                      ),
                      child: Text(l.apply),
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class SearchScreen extends ConsumerStatefulWidget {
  const SearchScreen({super.key});
  @override
  ConsumerState<SearchScreen> createState() => _SearchState();
}

class _SearchState extends ConsumerState<SearchScreen> {
  final _q = TextEditingController();
  Timer? _debounce;
  Future<SearchResult>? _result;

  void _changed(String v) {
    _debounce?.cancel();
    _debounce = Timer(const Duration(milliseconds: 300), () {
      if (!mounted) return;
      setState(() => _result = v.trim().length < 2 ? null : ref.read(catalogRepoProvider).search(v.trim()));
    });
  }

  @override
  void dispose() {
    _debounce?.cancel();
    super.dispose();
  }

  void _submit() {
    final q = _q.text.trim();
    if (q.isNotEmpty) context.go(Uri(path: '/browse', queryParameters: {'q': q}).toString());
  }

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);
    return Scaffold(
      body: Column(
        children: [
          Container(
            decoration: const BoxDecoration(
              color: AppColors.canvas,
              border: Border(bottom: BorderSide(color: AppColors.line)),
            ),
            padding: EdgeInsets.fromLTRB(
              AppSpacing.md,
              MediaQuery.paddingOf(context).top + 8,
              AppSpacing.lg,
              AppSpacing.md,
            ),
            child: Column(
              children: [
                Row(
                  children: [
                    if (context.canPop()) ...[
                      CircleIconButton(icon: Icons.arrow_back_rounded, onPressed: () => context.pop()),
                      const SizedBox(width: 6),
                    ],
                    const BrandLogo(),
                  ],
                ),
                const SizedBox(height: AppSpacing.md),
                BrandSearchBar(
                  field: TextField(
                    controller: _q,
                    autofocus: true,
                    textInputAction: TextInputAction.search,
                    onChanged: _changed,
                    onSubmitted: (_) => _submit(),
                    decoration: InputDecoration(
                      hintText: l.searchHint,
                      isDense: true,
                      filled: false,
                      border: InputBorder.none,
                      enabledBorder: InputBorder.none,
                      focusedBorder: InputBorder.none,
                      contentPadding: const EdgeInsets.symmetric(vertical: 12),
                    ),
                  ),
                  onFilter: _submit,
                ),
              ],
            ),
          ),
          Expanded(
            child: _result == null
                ? ListView(
                    children: [
                      const SizedBox(height: 32),
                      const EmptyState(
                        icon: Icons.search,
                        title: 'Search the market',
                        message: 'Type at least 2 letters.',
                      ),
                      ref
                          .watch(categoriesProvider)
                          .maybeWhen(
                            data: (list) => list.isEmpty
                                ? const SizedBox.shrink()
                                : Column(
                                    crossAxisAlignment: CrossAxisAlignment.stretch,
                                    children: [
                                      const SectionHeader('Categories'),
                                      SizedBox(
                                        height: 112,
                                        child: ListView.separated(
                                          scrollDirection: Axis.horizontal,
                                          padding: const EdgeInsets.symmetric(horizontal: AppSpacing.lg),
                                          itemCount: list.length,
                                          separatorBuilder: (_, _) => const SizedBox(width: 10),
                                          itemBuilder: (_, i) => CategoryTile(
                                            list[i],
                                            onTap: () => context.go('/browse?category=${list[i].slug}'),
                                          ),
                                        ),
                                      ),
                                    ],
                                  ),
                            orElse: () => const SizedBox.shrink(),
                          ),
                    ],
                  )
                : FutureBuilder<SearchResult>(
                    future: _result,
                    builder: (context, snap) {
                      if (snap.hasError) return ErrorState(error: snap.error!, onRetry: () => _changed(_q.text));
                      if (!snap.hasData) return const LinearProgressIndicator();
                      final r = snap.data!;
                      if (r.isEmpty) {
                        return EmptyState(icon: Icons.search_off, title: 'No results for “${_q.text.trim()}”');
                      }
                      return ListView(
                        padding: const EdgeInsets.only(bottom: AppSpacing.xxl),
                        children: [
                          if (r.products.isNotEmpty) ...[
                            SectionHeader('Products', action: 'See all', onAction: _submit),
                            _ResultCard(
                              children: [
                                for (final p in r.products)
                                  _ResultRow(
                                    leading: SizedBox.square(
                                      dimension: 52,
                                      child: DecoratedBox(
                                        decoration: BoxDecoration(
                                          gradient: brandTintGradient,
                                          borderRadius: BorderRadius.circular(12),
                                        ),
                                        child: NetImage(p.coverImage, width: 120, radius: 12),
                                      ),
                                    ),
                                    title: p.title,
                                    subtitle: p.shop.name,
                                    trailing: Text(
                                      formatPrice(p.price, p.currency),
                                      style: AppText.price.copyWith(fontSize: 13.5),
                                    ),
                                    onTap: () => context.push('/product/${p.slug}'),
                                  ),
                              ],
                            ),
                          ],
                          if (r.shops.isNotEmpty) ...[
                            const SectionHeader('Shops'),
                            _ResultCard(
                              children: [
                                for (final s in r.shops)
                                  _ResultRow(
                                    leading: Avatar(url: s.logoUrl, name: s.name, size: 52),
                                    title: s.name,
                                    subtitle: s.city,
                                    onTap: () =>
                                        context.go(Uri(path: '/browse', queryParameters: {'q': s.name}).toString()),
                                  ),
                              ],
                            ),
                          ],
                          if (r.electricians.isNotEmpty) ...[
                            const SectionHeader('Electricians'),
                            _ResultCard(
                              children: [
                                for (final e in r.electricians)
                                  _ResultRow(
                                    leading: Avatar(url: e.avatarUrl, name: e.fullName, size: 52),
                                    title: e.fullName,
                                    subtitle: e.headline ?? e.city ?? '',
                                    onTap: () => context.push('/electricians/${e.id}'),
                                  ),
                              ],
                            ),
                          ],
                        ],
                      );
                    },
                  ),
          ),
        ],
      ),
    );
  }
}

/// White rounded card that groups search results.
class _ResultCard extends StatelessWidget {
  const _ResultCard({required this.children});
  final List<Widget> children;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.symmetric(horizontal: AppSpacing.lg),
    child: Material(
      color: AppColors.surface,
      clipBehavior: Clip.antiAlias,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(AppSpacing.radiusLg),
        side: const BorderSide(color: AppColors.line),
      ),
      child: Column(
        children: [
          for (var i = 0; i < children.length; i++) ...[if (i > 0) const Divider(indent: 76), children[i]],
        ],
      ),
    ),
  );
}

class _ResultRow extends StatelessWidget {
  const _ResultRow({
    required this.leading,
    required this.title,
    required this.subtitle,
    required this.onTap,
    this.trailing,
  });
  final Widget leading;
  final String title, subtitle;
  final Widget? trailing;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => InkWell(
    onTap: onTap,
    child: Padding(
      padding: const EdgeInsets.all(AppSpacing.md),
      child: Row(
        children: [
          leading,
          const SizedBox(width: AppSpacing.md),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  title,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: AppText.label.copyWith(fontSize: 14.5),
                ),
                if (subtitle.isNotEmpty)
                  Text(
                    subtitle,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: AppText.small.copyWith(fontSize: 12.5),
                  ),
              ],
            ),
          ),
          const SizedBox(width: 8),
          trailing ?? const Icon(Icons.chevron_right_rounded, color: AppColors.muted),
        ],
      ),
    ),
  );
}
