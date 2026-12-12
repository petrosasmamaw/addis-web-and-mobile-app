import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:image_picker/image_picker.dart';

import '../../../core/network/api_client.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/utils/format.dart';
import '../../../core/widgets/brand_ui.dart';
import '../../../core/widgets/cards.dart';
import '../../../core/widgets/paged_list.dart';
import '../../../core/widgets/states.dart';
import '../../auth/presentation/session.dart';
import '../../billing/billing.dart';
import '../../catalog/data/catalog_repository.dart';
import '../../catalog/data/models.dart';
import '../../profile/presentation/electrician_editor.dart';
import '../data/shop_repository.dart';
import '../../../core/widgets/loading.dart';

const maxImages = 8;

/// Dashboard tab: shop or electrician overview by role.
class DashboardScreen extends ConsumerWidget {
  const DashboardScreen({super.key});
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final user = ref.watch(currentUserProvider);
    if (user?.isElectrician == true) return const ElectricianDashboard();
    return const ShopDashboard();
  }
}

class ShopDashboard extends ConsumerStatefulWidget {
  const ShopDashboard({super.key});
  @override
  ConsumerState<ShopDashboard> createState() => _ShopDashboardState();
}

class _ShopDashboardState extends ConsumerState<ShopDashboard> {
  final _list = GlobalKey<PagedListState<OwnProductRow>>();
  String? _status;

  Future<void> _open(String path) async {
    await context.push(path);
    _list.currentState?.reload();
    ref.invalidate(shopStatsProvider);
  }

  @override
  Widget build(BuildContext context) {
    final user = ref.watch(currentUserProvider);
    final stats = ref.watch(shopStatsProvider);
    final approved = user?.account?.approved == true;
    final locked = activeBill(ref)?.locked == true;
    final repo = ref.watch(shopRepoProvider);
    String? n(int? v) => v == null ? null : '$v';
    return Scaffold(
      floatingActionButton: FloatingActionButton.extended(
        key: const Key('add-product'),
        onPressed: locked
            ? () => payNag(context)
            : approved
            ? () => _open('/dashboard/products/new')
            : () => showSnack(context, 'You can add products once your shop is approved.', error: true),
        backgroundColor: approved && !locked ? AppColors.ink : AppColors.muted,
        foregroundColor: Colors.white,
        icon: Icon(locked ? Icons.lock_rounded : Icons.add_rounded, color: AppColors.accent),
        label: const Text('Add product'),
      ),
      body: Column(
        children: [
          Expanded(
            child: PagedList<OwnProductRow>(
              key: _list,
              reloadKey: _status,
              onRefresh: () async {
                ref.invalidate(shopStatsProvider);
                ref.invalidate(myBillingProvider);
                await Future.wait([
                  ref.read(shopStatsProvider.future).then((_) {}, onError: (_) {}),
                  ref.read(sessionProvider.notifier).refresh(),
                ]);
              },
              padding: const EdgeInsets.fromLTRB(16, 4, 16, 96),
              gap: 10,
              header: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  NavyHero(
                    eyebrow: 'My shop',
                    title: user?.shopName ?? 'My shop',
                    subtitle: 'Manage your products and see how they do.',
                    leading: const HeroBadge(Icons.storefront_rounded),
                    actions: [
                      if ((user?.shopSlug ?? '').isNotEmpty)
                        HeroIconButton(
                          icon: Icons.visibility_outlined,
                          tooltip: 'View my public shop',
                          onPressed: () => context.push('/shops/${user!.shopSlug}'),
                        ),
                    ],
                    child: stats.hasError
                        ? TextButton.icon(
                            style: TextButton.styleFrom(foregroundColor: AppColors.accent),
                            onPressed: () => ref.invalidate(shopStatsProvider),
                            icon: const Icon(Icons.refresh),
                            label: const Text('Stats unavailable. Retry'),
                          )
                        : HeroStats([
                            HeroStat(
                              icon: Icons.inventory_2_outlined,
                              label: 'Products',
                              value: n(stats.value?.products),
                            ),
                            HeroStat(
                              icon: Icons.visibility_outlined,
                              label: 'Views (30d)',
                              value: n(stats.value?.views),
                            ),
                            HeroStat(
                              icon: Icons.call_outlined,
                              label: 'Contacts (30d)',
                              value: n(stats.value?.contactClicks),
                            ),
                          ]),
                  ),
                  StatusBanner(user),
                  const BillingBanner(),
                  const SectionHeader('Your products'),
                  SizedBox(
                    height: 40,
                    child: ListView(
                      scrollDirection: Axis.horizontal,
                      padding: const EdgeInsets.symmetric(horizontal: 16),
                      children: [
                        for (final (v, l) in [
                          (null, 'All'),
                          ('published', 'Published'),
                          ('draft', 'Drafts'),
                          ('archived', 'Archived'),
                          ('hidden', 'Hidden'),
                        ])
                          Padding(
                            padding: const EdgeInsets.only(right: 8),
                            child: ChoiceChip(
                              label: Text(l),
                              selected: _status == v,
                              onSelected: (_) => setState(() => _status = v),
                            ),
                          ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 8),
                ],
              ),
              load: (page) => repo.products(status: _status, page: page),
              empty: const EmptyState(
                icon: Icons.inventory_2_outlined,
                title: 'No products yet',
                message: 'Add your first product with the button below.',
              ),
              itemBuilder: (_, p) => Opacity(
                opacity: locked ? 0.55 : 1,
                child: Material(
                  color: AppColors.surface,
                  clipBehavior: Clip.antiAlias,
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(AppSpacing.radiusLg),
                    side: const BorderSide(color: AppColors.line),
                  ),
                  child: InkWell(
                    onTap: () => locked
                        ? payNag(context)
                        : approved
                        ? _open('/dashboard/products/${p.id}')
                        : null,
                    child: Padding(
                      padding: const EdgeInsets.all(10),
                      child: Row(
                        children: [
                          SizedBox.square(
                            dimension: 64,
                            child: NetImage(p.coverImage, width: 160, radius: AppSpacing.radius),
                          ),
                          const SizedBox(width: AppSpacing.md),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(p.title, style: AppText.label, maxLines: 2, overflow: TextOverflow.ellipsis),
                                Text(formatPrice(p.price, p.currency), style: AppText.price.copyWith(fontSize: 14)),
                                const SizedBox(height: 4),
                                Row(
                                  children: [
                                    StatusPill(p.status),
                                    const SizedBox(width: 8),
                                    Text('${p.viewCount} views', style: AppText.small),
                                  ],
                                ),
                              ],
                            ),
                          ),
                          Icon(locked ? Icons.lock_outline_rounded : Icons.chevron_right, color: AppColors.voltInk),
                        ],
                      ),
                    ),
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

class ProductFormScreen extends ConsumerStatefulWidget {
  const ProductFormScreen({super.key, this.id});
  final String? id;
  @override
  ConsumerState<ProductFormScreen> createState() => _ProductFormState();
}

class _ProductFormState extends ConsumerState<ProductFormScreen> with SingleTickerProviderStateMixin {
  final _form = GlobalKey<FormState>();
  final _c = {
    for (final k in ['title', 'brand', 'model', 'price', 'quantity', 'warrantyMonths', 'description'])
      k: TextEditingController(),
  };
  int? _categoryId;
  String _condition = 'new';
  String _stock = 'in_stock';
  bool _negotiable = false;
  bool _publish = true;
  List<ProductImage> _images = [];
  final List<UploadFile> _pending = [];
  String? _id;
  bool _loading = false;
  bool _busy = false;
  bool _photoUploading = false;
  Object? _loadError;
  Map<String, String> _fieldErrors = {};

  ShopRepository get _repo => ref.read(shopRepoProvider);
  late final AnimationController _photoPulse = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 2200),
  )..repeat(reverse: true);

  @override
  void initState() {
    super.initState();
    _id = widget.id;
    if (_id != null) _load();
  }

  @override
  void dispose() {
    _photoPulse.dispose();
    for (final c in _c.values) {
      c.dispose();
    }
    super.dispose();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _loadError = null;
    });
    try {
      _fill(await _repo.product(_id!));
    } catch (e) {
      _loadError = e;
    }
    if (mounted) setState(() => _loading = false);
  }

  void _fill(OwnProduct p) {
    final f = p.fields;
    for (final k in _c.keys) {
      final v = f[k];
      _c[k]!.text = v == null ? '' : (v is double && v % 1 == 0 ? v.toStringAsFixed(0) : '$v');
    }
    _categoryId = (f['categoryId'] as num?)?.toInt();
    _condition = f['condition'] as String;
    _stock = f['stockStatus'] as String;
    _negotiable = f['isNegotiable'] == true;
    _publish = p.status == 'published';
    _images = p.images;
  }

  Map<String, dynamic> _body() {
    String? t(String k) => _c[k]!.text.trim().isEmpty ? null : _c[k]!.text.trim();
    int? n(String k) => int.tryParse(_c[k]!.text.trim());
    return {
      'title': t('title'),
      'categoryId': _categoryId,
      'brand': t('brand'),
      'model': t('model'),
      'price': double.tryParse(_c['price']!.text.trim()),
      'isNegotiable': _negotiable,
      'condition': _condition,
      'stockStatus': _stock,
      'quantity': n('quantity'),
      'warrantyMonths': n('warrantyMonths'),
      'description': t('description'),
      'status': _publish ? 'published' : 'draft',
    };
  }

  Future<void> _save() async {
    setState(() => _fieldErrors = {});
    if (!_form.currentState!.validate()) return;
    setState(() => _busy = true);
    try {
      final body = _body();
      if (_id == null) {
        body.removeWhere((_, v) => v == null);
        final created = await _repo.create(body);
        _id = created.id;
      } else {
        await _repo.update(_id!, body);
      }
      if (_pending.isNotEmpty) {
        if (mounted) setState(() => _photoUploading = true);
        await _repo.uploadImages(_id!, List.of(_pending));
        _pending.clear();
        _images = (await _repo.product(_id!)).images;
      }
      if (mounted) {
        showSnack(context, 'Product saved');
        context.pop();
      }
    } catch (e) {
      final ex = AppException.from(e);
      if (!mounted) return;
      setState(() => _fieldErrors = ex.fields);
      showSnack(context, ex.message, error: true);
    } finally {
      if (mounted) {
        setState(() {
          _busy = false;
          _photoUploading = false;
        });
      }
    }
  }

  Future<void> _pick() async {
    final room = maxImages - _images.length - _pending.length;
    if (room <= 0) return showSnack(context, 'Up to $maxImages photos', error: true);
    final files = await ImagePicker().pickMultiImage(imageQuality: 85, maxWidth: 2000, limit: room);
    if (files.isEmpty) return;
    final picked = [for (final f in files.take(room)) (path: f.path, name: f.name)];
    if (_id == null) return setState(() => _pending.addAll(picked));
    setState(() {
      _busy = true;
      _photoUploading = true;
    });
    try {
      await _repo.uploadImages(_id!, picked);
      final refreshed = await _repo.product(_id!);
      if (mounted) setState(() => _images = refreshed.images);
    } catch (e) {
      if (mounted) showSnack(context, AppException.from(e).message, error: true);
    } finally {
      if (mounted) {
        setState(() {
          _busy = false;
          _photoUploading = false;
        });
      }
    }
  }

  Future<void> _guard(Future<void> Function() fn) async {
    setState(() => _busy = true);
    try {
      await fn();
    } catch (e) {
      if (mounted) showSnack(context, AppException.from(e).message, error: true);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _saveOrder(List<ProductImage> next, String coverId) => _guard(() async {
    final prev = _images;
    setState(
      () => _images = [
        for (final (i, img) in next.indexed)
          ProductImage(id: img.id, url: img.url, position: i, isPrimary: img.id == coverId),
      ],
    );
    try {
      await _repo.orderImages(_id!, [for (final i in next) i.id], coverId);
    } catch (_) {
      setState(() => _images = prev);
      rethrow;
    }
  });

  String get _coverId => (_images.where((i) => i.isPrimary).firstOrNull ?? _images.first).id;

  Future<void> _delete() async {
    final ok = await showDialog<bool>(
      context: context,
      builder: (c) => AlertDialog(
        title: const Text('Delete this product?'),
        content: const Text('This removes it and its photos for good.'),
        actions: [
          TextButton(onPressed: () => Navigator.pop(c, false), child: const Text('Cancel')),
          FilledButton(
            style: FilledButton.styleFrom(backgroundColor: AppColors.danger),
            onPressed: () => Navigator.pop(c, true),
            child: const Text('Delete'),
          ),
        ],
      ),
    );
    if (ok != true) return;
    await _guard(() async {
      await _repo.delete(_id!);
      if (mounted) context.pop();
    });
  }

  Widget _text(String k, String label, {TextInputType? type, int lines = 1, String? Function(String?)? validator}) =>
      Padding(
        padding: const EdgeInsets.only(bottom: AppSpacing.lg),
        child: TextFormField(
          key: Key('pf-$k'),
          controller: _c[k],
          keyboardType: type,
          maxLines: lines,
          decoration: InputDecoration(labelText: label, errorText: _fieldErrors[k]),
          validator: validator,
        ),
      );

  Widget _photoUploadingBanner() => Container(
        width: double.infinity,
        padding: const EdgeInsets.symmetric(vertical: AppSpacing.xl, horizontal: AppSpacing.lg),
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(AppSpacing.radius),
          border: Border.all(color: AppColors.volt.withValues(alpha: 0.5)),
          color: AppColors.voltTint.withValues(alpha: 0.35),
        ),
        child: const Row(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            SizedBox(width: 22, height: 22, child: CircularProgressIndicator(strokeWidth: 2)),
            SizedBox(width: AppSpacing.md),
            Text('Uploading…', style: AppText.label),
          ],
        ),
      );

  Widget _photos() {
    final tiles = <Widget>[
      for (final img in _images)
        Padding(
          key: ValueKey(img.id),
          padding: const EdgeInsets.only(right: 8),
          child: SizedBox.square(
            dimension: 96,
            child: Stack(
              fit: StackFit.expand,
              children: [
                NetImage(img.url, width: 240, radius: AppSpacing.radius),
                Positioned(
                  left: 0,
                  top: 0,
                  child: IconButton(
                    tooltip: 'Make cover',
                    onPressed: _busy || img.id == _coverId ? null : () => _saveOrder(_images, img.id),
                    icon: Icon(img.id == _coverId ? Icons.star : Icons.star_border, color: AppColors.volt),
                  ),
                ),
                Positioned(
                  right: 0,
                  top: 0,
                  child: IconButton(
                    tooltip: 'Remove',
                    onPressed: _busy
                        ? null
                        : () => _guard(() async {
                            await _repo.deleteImage(_id!, img.id);
                            setState(() => _images = _images.where((i) => i.id != img.id).toList());
                          }),
                    icon: const Icon(Icons.close, color: Colors.white),
                  ),
                ),
              ],
            ),
          ),
        ),
    ];
    final hasAny = _images.isNotEmpty || _pending.isNotEmpty;
    return SectionCard(
      title: 'Photos',
      icon: Icons.photo_library_outlined,
      subtitle: 'Long-press and drag to reorder. The star marks the cover.',
      trailing: hasAny
          ? ScaleTransition(
              scale: Tween<double>(begin: 1, end: 1.04).animate(
                CurvedAnimation(parent: _photoPulse, curve: Curves.easeInOut),
              ),
              child: TextButton.icon(
                key: const Key('pf-add-photos'),
                onPressed: _busy ? null : _pick,
                icon: const Icon(Icons.add_photo_alternate_outlined),
                label: BusyLabel(busy: _busy, child: const Text('Add')),
              ),
            )
          : null,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          if (_photoUploading) _photoUploadingBanner(),
          if (_photoUploading) const SizedBox(height: AppSpacing.sm),
          if (_images.isEmpty && _pending.isEmpty && !_photoUploading)
            ScaleTransition(
              scale: Tween<double>(begin: 1, end: 1.03).animate(
                CurvedAnimation(parent: _photoPulse, curve: Curves.easeInOut),
              ),
              child: InkWell(
                onTap: _busy ? null : _pick,
                borderRadius: BorderRadius.circular(AppSpacing.radius),
                child: Container(
                  width: double.infinity,
                  height: 140,
                  decoration: BoxDecoration(
                    gradient: brandTintGradient,
                    borderRadius: BorderRadius.circular(AppSpacing.radius),
                    border: Border.all(color: AppColors.volt.withValues(alpha: 0.45)),
                  ),
                  child: const Column(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      Icon(Icons.add_a_photo_outlined, color: AppColors.voltInk, size: 32),
                      SizedBox(height: 8),
                      Text('Tap to add up to $maxImages photos', style: AppText.small),
                    ],
                  ),
                ),
              ),
            ),
          if (_images.isNotEmpty)
            SizedBox(
              height: 96,
              child: ReorderableListView(
                scrollDirection: Axis.horizontal,
                buildDefaultDragHandles: false,
                onReorderItem: (from, to) {
                  final next = List.of(_images);
                  final item = next.removeAt(from);
                  next.insert(to, item);
                  _saveOrder(next, _coverId);
                },
                children: [
                  for (final (i, t) in tiles.indexed)
                    ReorderableDelayedDragStartListener(key: t.key, index: i, child: t),
                ],
              ),
            ),
          if (_pending.isNotEmpty) ...[
            const SizedBox(height: AppSpacing.sm),
            SizedBox(
              height: 96,
              child: ListView(
                scrollDirection: Axis.horizontal,
                children: [
                  for (final f in _pending)
                    Padding(
                      padding: const EdgeInsets.only(right: 8),
                      child: SizedBox.square(
                        dimension: 96,
                        child: Stack(
                          fit: StackFit.expand,
                          children: [
                            ClipRRect(
                              borderRadius: BorderRadius.circular(AppSpacing.radius),
                              child: Image.file(File(f.path), fit: BoxFit.cover),
                            ),
                            Positioned(
                              right: 0,
                              top: 0,
                              child: IconButton(
                                tooltip: 'Remove',
                                onPressed: _busy ? null : () => setState(() => _pending.remove(f)),
                                icon: const Icon(Icons.close, color: Colors.white, size: 20),
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                ],
              ),
            ),
            const Text('Photos upload when you save or publish.', style: AppText.small),
          ],
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final cats = ref.watch(categoriesProvider);
    final editing = widget.id != null;
    return Scaffold(
      backgroundColor: AppColors.canvas,
      appBar: NavyAppBar(
        title: editing ? 'Edit product' : 'New product',
        actions: [
          if (editing)
            HeroIconButton(icon: Icons.delete_outline_rounded, tooltip: 'Delete', onPressed: _busy ? null : _delete),
        ],
      ),
      body: _loading
          ? const SkeletonForm(fields: 6)
          : _loadError != null
          ? ErrorState(error: _loadError!, onRetry: _load)
          : cats.when(
              loading: () => const SkeletonForm(fields: 6),
              error: (e, _) => ErrorState(error: e, onRetry: () => ref.invalidate(categoriesProvider)),
              data: (list) => Form(
                key: _form,
                child: ListView(
                  padding: const EdgeInsets.all(AppSpacing.lg),
                  children: [
                    SectionCard(
                      title: 'Basics',
                      icon: Icons.sell_outlined,
                      child: Column(
                        children: [
                          _text(
                            'title',
                            'Title',
                            validator: (v) => (v ?? '').trim().length < 3 ? 'At least 3 characters' : null,
                          ),
                          Padding(
                            padding: const EdgeInsets.only(bottom: AppSpacing.lg),
                            child: DropdownButtonFormField<int>(
                              key: const Key('pf-category'),
                              initialValue: _categoryId,
                              isExpanded: true,
                              decoration: InputDecoration(
                                labelText: 'Category',
                                errorText: _fieldErrors['categoryId'],
                                prefixIcon: const Icon(Icons.category_outlined, color: AppColors.voltInk),
                              ),
                              items: [
                                for (final Category c in list) ...[
                                  DropdownMenuItem(
                                    value: c.id,
                                    child: Text(c.name, style: AppText.label),
                                  ),
                                  for (final ch in c.children)
                                    DropdownMenuItem(value: ch.id, child: Text('   ${ch.name}')),
                                ],
                              ],
                              onChanged: (v) => setState(() => _categoryId = v),
                              validator: (v) => v == null ? 'Choose a category' : null,
                            ),
                          ),
                          _text(
                            'price',
                            'Price (ETB)',
                            type: const TextInputType.numberWithOptions(decimal: true),
                            validator: (v) {
                              final n = double.tryParse((v ?? '').trim());
                              return n == null || n < 0 ? 'Enter a price' : null;
                            },
                          ),
                          SwitchListTile(
                            contentPadding: EdgeInsets.zero,
                            title: const Text('Price is negotiable', style: AppText.label),
                            value: _negotiable,
                            onChanged: (v) => setState(() => _negotiable = v),
                          ),
                        ],
                      ),
                    ),
                    SectionCard(
                      title: 'Condition & stock',
                      icon: Icons.inventory_2_outlined,
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          const Text('Condition', style: AppText.label),
                          const SizedBox(height: AppSpacing.sm),
                          ChoiceTiles<String>(
                            options: const [
                              ('new', 'New', Icons.auto_awesome_outlined),
                              ('used', 'Used', Icons.history_rounded),
                              ('refurbished', 'Refurb.', Icons.build_circle_outlined),
                            ],
                            selected: _condition,
                            onChanged: (v) => setState(() => _condition = v),
                          ),
                          const SizedBox(height: AppSpacing.lg),
                          const Text('Availability', style: AppText.label),
                          const SizedBox(height: AppSpacing.sm),
                          ChoiceTiles<String>(
                            options: const [
                              ('in_stock', 'In stock', Icons.check_circle_outline_rounded),
                              ('low_stock', 'Low', Icons.warning_amber_rounded),
                              ('out_of_stock', 'Out', Icons.remove_circle_outline_rounded),
                            ],
                            selected: _stock,
                            onChanged: (v) => setState(() => _stock = v),
                          ),
                        ],
                      ),
                    ),
                    SectionCard(
                      title: 'Details',
                      icon: Icons.description_outlined,
                      child: Column(
                        children: [
                          Row(
                            children: [
                              Expanded(child: _text('brand', 'Brand')),
                              const SizedBox(width: AppSpacing.md),
                              Expanded(child: _text('model', 'Model')),
                            ],
                          ),
                          Row(
                            children: [
                              Expanded(child: _text('quantity', 'Quantity', type: TextInputType.number)),
                              const SizedBox(width: AppSpacing.md),
                              Expanded(child: _text('warrantyMonths', 'Warranty (months)', type: TextInputType.number)),
                            ],
                          ),
                          _text('description', 'Description', lines: 5),
                        ],
                      ),
                    ),
                    SectionCard(
                      title: 'Visibility',
                      icon: Icons.public_rounded,
                      child: SwitchListTile(
                        contentPadding: EdgeInsets.zero,
                        title: const Text('Publish now', style: AppText.label),
                        subtitle: const Text('Off saves it as a draft only you can see.'),
                        value: _publish,
                        onChanged: (v) => setState(() => _publish = v),
                      ),
                    ),
                    const SizedBox(height: AppSpacing.md),
                    _photos(),
                    const SizedBox(height: AppSpacing.lg),
                  ],
                ),
              ),
            ),
      bottomNavigationBar: BottomActionBar(
        child: FilledButton.icon(
          key: const Key('pf-save'),
          onPressed: _busy || _loading ? null : _save,
          icon: const Icon(Icons.check_rounded),
          label: BusyLabel(busy: _busy, child: const Text('Save product')),
        ),
      ),
    );
  }
}
