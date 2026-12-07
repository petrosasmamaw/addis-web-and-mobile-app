import 'dart:async';
import 'dart:math';

import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/api_client.dart';
import '../../../core/providers.dart';
import 'models.dart';

Map<String, dynamic> _m(dynamic d) => d as Map<String, dynamic>;
List<T> _list<T>(dynamic d, T Function(Map<String, dynamic>) f) => (d as List).map((e) => f(_m(e))).toList();

/// Public catalog, contact reveal, favorites and electricians.
class CatalogRepository {
  CatalogRepository(this._api);
  final Api _api;

  Future<List<Category>> categories() => _api.get('/categories', (d) => _list(d, Category.fromJson));
  Future<List<Skill>> skills() => _api.get('/skills', (d) => _list(d, Skill.fromJson));

  Future<Paged<ProductCard>> products(ProductFilter f, {int page = 1, int limit = 20}) =>
      _api.paged('/products', ProductCard.fromJson, query: {...f.toQuery(), 'page': page, 'limit': limit});

  Future<ProductDetail> product(String idOrSlug) =>
      _api.get('/products/$idOrSlug', (d) => ProductDetail.fromJson(_m(d)));
  Future<List<ProductCard>> related(String id) =>
      _api.get('/products/$id/related', (d) => _list(d, ProductCard.fromJson));
  Future<SearchResult> search(String q) => _api.get('/search', (d) => SearchResult.fromJson(_m(d)), query: {'q': q});

  /// [kind] is `products`, `shops` or `electricians`.
  Future<Contact> contact(String kind, String id) => _api.post('/$kind/$id/contact', (d) => Contact.fromJson(_m(d)));

  /// Loads the contact with the page without counting a click, so "Contact" opens instantly.
  Future<Contact> prefetchContact(String kind, String id) =>
      _api.post('/$kind/$id/contact?prefetch=1', (d) => Contact.fromJson(_m(d)));

  /// Records a contact click for the owner's stats.
  Future<void> contactClick(String kind, String id) => _api.post('/$kind/$id/contact/click', (_) {});

  Future<Paged<ProductCard>> favorites({int page = 1}) =>
      _api.paged('/favorites', ProductCard.fromJson, query: {'page': page, 'limit': 20});
  Future<void> setFavorite(String productId, bool on) =>
      on ? _api.put('/favorites/$productId', (_) {}) : _api.delete('/favorites/$productId', (_) {});

  Future<Paged<ElectricianCard>> electricians({
    String? q,
    String? skill,
    bool available = false,
    int? seed,
    int page = 1,
  }) => _api.paged(
    '/electricians',
    ElectricianCard.fromJson,
    query: {'q': q, 'skill': skill, 'available': available ? 'true' : null, 'seed': seed, 'page': page, 'limit': 20},
  );
  Future<ShopProfile> shop(String slug) => _api.get('/shops/$slug', (d) => ShopProfile.fromJson(_m(d)));
  Future<Paged<ProductCard>> shopProducts(String slug, {int page = 1}) =>
      _api.paged('/shops/$slug/products', ProductCard.fromJson, query: {'page': page, 'limit': 20});
  Future<ElectricianCard> electrician(String id) =>
      _api.get('/electricians/$id', (d) => ElectricianCard.fromJson(_m(d)));
}

final catalogRepoProvider = Provider((ref) => CatalogRepository(ref.watch(apiProvider)));

final categoriesProvider = FutureProvider<List<Category>>((ref) => ref.watch(catalogRepoProvider).categories());
final skillsProvider = FutureProvider<List<Skill>>((ref) => ref.watch(catalogRepoProvider).skills());

/// Contact preloaded by a detail screen; key is `kind/id`. Kept 10 minutes after the screen closes.
final contactPrefetchProvider = FutureProvider.autoDispose.family<Contact, String>((ref, key) {
  final link = ref.keepAlive();
  final timer = Timer(const Duration(minutes: 10), link.close);
  ref.onDispose(timer.cancel);
  final i = key.indexOf('/');
  return ref.watch(catalogRepoProvider).prefetchContact(key.substring(0, i), key.substring(i + 1));
});
final productProvider = FutureProvider.autoDispose.family<ProductDetail, String>(
  (ref, id) => ref.watch(catalogRepoProvider).product(id),
);
final relatedProvider = FutureProvider.autoDispose.family<List<ProductCard>, String>(
  (ref, id) => ref.watch(catalogRepoProvider).related(id),
);

/// A short row of items (one page) for a filter, e.g. same sub-category or same shop.
final productRowProvider = FutureProvider.autoDispose.family<List<ProductCard>, ProductFilter>(
  (ref, f) async => (await ref.watch(catalogRepoProvider).products(f, limit: 12)).items,
);
final electricianProvider = FutureProvider.autoDispose.family<ElectricianCard, String>(
  (ref, id) => ref.watch(catalogRepoProvider).electrician(id),
);
final homeProductsProvider = FutureProvider.autoDispose<List<ProductCard>>(
  (ref) async => (await ref.watch(catalogRepoProvider).products(const ProductFilter(), limit: 10)).items,
);
final homeElectriciansProvider = FutureProvider.autoDispose<List<ElectricianCard>>(
  (ref) async => (await ref.watch(catalogRepoProvider).electricians(available: true, seed: Random().nextInt(1 << 30)))
      .items
      .take(8)
      .toList(),
);
final shopProvider = FutureProvider.autoDispose.family<ShopProfile, String>(
  (ref, slug) => ref.watch(catalogRepoProvider).shop(slug),
);
