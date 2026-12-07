double _num(dynamic v) => v is num ? v.toDouble() : double.tryParse('$v') ?? 0;
int? _int(dynamic v) => v is num ? v.toInt() : int.tryParse('${v ?? ''}');

class Category {
  const Category({
    required this.id,
    required this.name,
    required this.slug,
    this.icon,
    this.imageUrl,
    this.children = const [],
  });
  final int id;
  final String name;
  final String slug;
  final String? icon;
  final String? imageUrl;
  final List<Category> children;

  factory Category.fromJson(Map<String, dynamic> j) => Category(
    id: (j['id'] as num).toInt(),
    name: j['name'] as String,
    slug: j['slug'] as String,
    icon: j['icon'] as String?,
    imageUrl: j['imageUrl'] as String?,
    children: ((j['children'] as List?) ?? const []).map((c) => Category.fromJson(c as Map<String, dynamic>)).toList(),
  );
}

class ShopLite {
  const ShopLite({required this.name, required this.slug, required this.city, this.logoUrl});
  final String name;
  final String slug;
  final String city;
  final String? logoUrl;
  factory ShopLite.fromJson(Map<String, dynamic> j) => ShopLite(
    name: j['name'] as String,
    slug: j['slug'] as String,
    city: (j['city'] as String?) ?? '',
    logoUrl: j['logoUrl'] as String?,
  );
}

class ProductCard {
  const ProductCard({
    required this.id,
    required this.slug,
    required this.title,
    required this.price,
    required this.currency,
    required this.isNegotiable,
    required this.condition,
    required this.stockStatus,
    required this.shop,
    this.coverImage,
    this.brand,
  });

  final String id;
  final String slug;
  final String title;
  final double price;
  final String currency;
  final bool isNegotiable;
  final String condition;
  final String stockStatus;
  final String? coverImage;
  final String? brand;
  final ShopLite shop;

  factory ProductCard.fromJson(Map<String, dynamic> j) => ProductCard(
    id: j['id'] as String,
    slug: j['slug'] as String,
    title: j['title'] as String,
    price: _num(j['price']),
    currency: (j['currency'] as String?) ?? 'ETB',
    isNegotiable: j['isNegotiable'] == true,
    condition: (j['condition'] as String?) ?? 'new',
    stockStatus: (j['stockStatus'] as String?) ?? 'in_stock',
    coverImage: j['coverImage'] as String?,
    brand: j['brand'] as String?,
    shop: ShopLite.fromJson(j['shop'] as Map<String, dynamic>),
  );
}

class ProductImage {
  const ProductImage({required this.id, required this.url, required this.position, required this.isPrimary});
  final String id;
  final String url;
  final int position;
  final bool isPrimary;
  factory ProductImage.fromJson(Map<String, dynamic> j) => ProductImage(
    id: j['id'] as String,
    url: j['url'] as String,
    position: _int(j['position']) ?? 0,
    isPrimary: j['isPrimary'] == true,
  );
}

class ProductDetail {
  const ProductDetail({
    required this.card,
    required this.images,
    required this.specs,
    required this.categoryName,
    required this.categorySlug,
    this.description,
    this.model,
    this.warrantyMonths,
    this.isFavorite = false,
  });

  final ProductCard card;
  final List<ProductImage> images;
  final Map<String, String> specs;
  final String categoryName;
  final String categorySlug;
  final String? description;
  final String? model;
  final int? warrantyMonths;
  final bool isFavorite;

  factory ProductDetail.fromJson(Map<String, dynamic> j) {
    final images =
        ((j['images'] as List?) ?? const []).map((i) => ProductImage.fromJson(i as Map<String, dynamic>)).toList()
          ..sort((a, b) => a.position.compareTo(b.position));
    final cover = images.where((i) => i.isPrimary).firstOrNull ?? images.firstOrNull;
    final cat = (j['category'] as Map<String, dynamic>?) ?? const {};
    return ProductDetail(
      card: ProductCard.fromJson({...j, 'coverImage': cover?.url}),
      images: images,
      specs: ((j['specs'] as Map?) ?? const {}).map((k, v) => MapEntry('$k', '$v')),
      categoryName: (cat['name'] as String?) ?? '',
      categorySlug: (cat['slug'] as String?) ?? '',
      description: j['description'] as String?,
      model: j['model'] as String?,
      warrantyMonths: _int(j['warrantyMonths']),
      isFavorite: j['isFavorite'] == true,
    );
  }
}

class Contact {
  const Contact({required this.name, required this.phone, this.telegramUsername, this.address});
  final String name;
  final String phone;
  final String? telegramUsername;
  final String? address;
  factory Contact.fromJson(Map<String, dynamic> j) => Contact(
    name: j['name'] as String,
    phone: j['phone'] as String,
    telegramUsername: j['telegramUsername'] as String?,
    address: j['address'] as String?,
  );
}

class Skill {
  const Skill({required this.id, required this.name, required this.slug, this.imageUrl});
  final int id;
  final String name;
  final String slug;
  final String? imageUrl;
  factory Skill.fromJson(Map<String, dynamic> j) => Skill(
    id: (j['id'] as num).toInt(),
    name: j['name'] as String,
    slug: j['slug'] as String,
    imageUrl: j['imageUrl'] as String?,
  );
}

class ElectricianCard {
  const ElectricianCard({
    required this.id,
    required this.fullName,
    required this.isAvailable,
    required this.skills,
    this.avatarUrl,
    this.city,
    this.headline,
    this.yearsExperience,
    this.serviceArea,
    this.bio,
    this.portfolio = const [],
  });

  final String id;
  final String fullName;
  final String? avatarUrl;
  final String? city;
  final String? headline;
  final int? yearsExperience;
  final String? serviceArea;
  final bool isAvailable;
  final List<Skill> skills;
  final String? bio;
  final List<String> portfolio;

  factory ElectricianCard.fromJson(Map<String, dynamic> j) => ElectricianCard(
    id: j['id'] as String,
    fullName: (j['fullName'] as String?) ?? '',
    avatarUrl: j['avatarUrl'] as String?,
    city: j['city'] as String?,
    headline: j['headline'] as String?,
    yearsExperience: _int(j['yearsExperience']),
    serviceArea: j['serviceArea'] as String?,
    isAvailable: j['isAvailable'] == true,
    skills: ((j['skills'] as List?) ?? const []).map((s) => Skill.fromJson(s as Map<String, dynamic>)).toList(),
    bio: j['bio'] as String?,
    portfolio: ((j['portfolio'] as List?) ?? const []).map((p) => (p as Map)['url'] as String).toList(),
  );
}

class SearchResult {
  const SearchResult(this.products, this.shops, this.electricians);
  final List<ProductCard> products;
  final List<ShopLite> shops;
  final List<ElectricianCard> electricians;
  bool get isEmpty => products.isEmpty && shops.isEmpty && electricians.isEmpty;

  factory SearchResult.fromJson(Map<String, dynamic> j) => SearchResult(
    ((j['products'] as List?) ?? const []).map((e) => ProductCard.fromJson(e as Map<String, dynamic>)).toList(),
    ((j['shops'] as List?) ?? const []).map((e) => ShopLite.fromJson(e as Map<String, dynamic>)).toList(),
    ((j['electricians'] as List?) ?? const []).map((e) => ElectricianCard.fromJson(e as Map<String, dynamic>)).toList(),
  );
}

/// Browse filters; [toQuery] matches GET /products.
class ProductFilter {
  const ProductFilter({
    this.q,
    this.category,
    this.minPrice,
    this.maxPrice,
    this.condition,
    this.inStock = false,
    this.sort = 'newest',
    this.shop,
    this.seed,
  });
  final String? q;

  /// Shuffle key: with no category, search or chosen sort, the list comes back
  /// in random order (stable across pages for the same seed).
  final int? seed;
  bool get _random => seed != null && sort == 'newest' && category == null && (q == null || q!.isEmpty);

  /// The same filters with a shuffle key.
  ProductFilter shuffled(int seed) => ProductFilter(
    q: q,
    category: category,
    minPrice: minPrice,
    maxPrice: maxPrice,
    condition: condition,
    inStock: inStock,
    sort: sort,
    shop: shop,
    seed: seed,
  );

  /// Shop slug: only this shop's items.
  final String? shop;
  final String? category;
  final double? minPrice;
  final double? maxPrice;
  final String? condition;
  final bool inStock;
  final String sort;

  int get activeCount =>
      [category, minPrice, maxPrice, condition].where((v) => v != null).length +
      (inStock ? 1 : 0) +
      (sort != 'newest' ? 1 : 0);

  Map<String, dynamic> toQuery() => {
    'q': q,
    'category': category,
    'minPrice': minPrice,
    'maxPrice': maxPrice,
    'condition': condition,
    'inStock': inStock ? 'true' : null,
    'sort': _random ? 'random' : sort,
    'seed': _random ? seed : null,
    'shop': shop,
  };

  @override
  bool operator ==(Object other) => other is ProductFilter && other.toQuery().toString() == toQuery().toString();
  @override
  int get hashCode => toQuery().toString().hashCode;
}

/// A public shop profile (GET /shops/:slug).
class ShopProfile {
  const ShopProfile({
    required this.name,
    required this.slug,
    this.description,
    this.city,
    this.logoUrl,
    this.coverUrl,
    this.productCount = 0,
  });
  final String name;
  final String slug;
  final String? description;
  final String? city;
  final String? logoUrl;
  final String? coverUrl;
  final int productCount;

  factory ShopProfile.fromJson(Map<String, dynamic> j) => ShopProfile(
    name: (j['name'] as String?) ?? '',
    slug: j['slug'] as String,
    description: j['description'] as String?,
    city: j['city'] as String?,
    logoUrl: j['logoUrl'] as String?,
    coverUrl: j['coverUrl'] as String?,
    productCount: (j['productCount'] as num?)?.toInt() ?? 0,
  );
}
