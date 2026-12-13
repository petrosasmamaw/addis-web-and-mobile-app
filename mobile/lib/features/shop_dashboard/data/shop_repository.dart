import 'dart:typed_data';

import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/api_client.dart';
import '../../../core/providers.dart';
import '../../catalog/data/models.dart';

double _num(dynamic v) => v is num ? v.toDouble() : double.tryParse('$v') ?? 0;
Map<String, dynamic> _m(dynamic d) => d as Map<String, dynamic>;

class MyShop {
  const MyShop({
    required this.name,
    required this.city,
    required this.status,
    this.rejectionReason,
    this.description,
    this.counts = const {},
  });
  final String name;
  final String city;
  final String status;
  final String? rejectionReason;
  final String? description;
  final Map<String, int> counts;
  factory MyShop.fromJson(Map<String, dynamic> j) => MyShop(
    name: j['name'] as String,
    city: (j['city'] as String?) ?? '',
    status: j['status'] as String,
    rejectionReason: j['rejectionReason'] as String?,
    description: j['description'] as String?,
    counts: ((j['productCounts'] as Map?) ?? const {}).map((k, v) => MapEntry('$k', (v as num).toInt())),
  );
}

class ShopTotals {
  const ShopTotals(this.products, this.views, this.contactClicks);
  final int products;
  final int views;
  final int contactClicks;
  factory ShopTotals.fromJson(Map<String, dynamic> j) {
    final t = _m(j['totals']);
    int n(String k) => (t[k] as num?)?.toInt() ?? 0;
    return ShopTotals(n('products'), n('views'), n('contactClicks'));
  }
}

class OwnProductRow {
  const OwnProductRow({
    required this.id,
    required this.title,
    required this.price,
    required this.currency,
    required this.status,
    this.coverImage,
    this.viewCount = 0,
  });
  final String id;
  final String title;
  final double price;
  final String currency;
  final String status;
  final String? coverImage;
  final int viewCount;
  factory OwnProductRow.fromJson(Map<String, dynamic> j) => OwnProductRow(
    id: j['id'] as String,
    title: j['title'] as String,
    price: _num(j['price']),
    currency: (j['currency'] as String?) ?? 'ETB',
    status: j['status'] as String,
    coverImage: j['coverImage'] as String?,
    viewCount: (j['viewCount'] as num?)?.toInt() ?? 0,
  );
}

class OwnProduct {
  const OwnProduct({required this.id, required this.fields, required this.images, required this.status});
  final String id;

  /// Editable fields exactly as the API names them.
  final Map<String, dynamic> fields;
  final List<ProductImage> images;
  final String status;
  factory OwnProduct.fromJson(Map<String, dynamic> j) => OwnProduct(
    id: j['id'] as String,
    status: j['status'] as String,
    fields: {
      for (final k in [
        'title',
        'categoryId',
        'brand',
        'model',
        'price',
        'isNegotiable',
        'condition',
        'stockStatus',
        'quantity',
        'warrantyMonths',
        'description',
        'status',
      ])
        k: k == 'price' ? _num(j[k]) : j[k],
    },
    images: ((j['images'] as List?) ?? const []).map((i) => ProductImage.fromJson(_m(i))).toList()
      ..sort((a, b) => a.position.compareTo(b.position)),
  );
}

class MyElectrician {
  const MyElectrician({required this.data, required this.skillIds, required this.portfolio});
  final Map<String, dynamic> data;
  final Set<int> skillIds;
  final List<({String url, String publicId})> portfolio;
  String get status => data['status'] as String;
  String? get avatarUrl => data['avatarUrl'] as String?;
  factory MyElectrician.fromJson(Map<String, dynamic> j) => MyElectrician(
    data: j,
    skillIds: ((j['skills'] as List?) ?? const []).map((s) => ((s as Map)['id'] as num).toInt()).toSet(),
    portfolio: ((j['portfolio'] as List?) ?? const [])
        .map((p) => (url: (p as Map)['url'] as String, publicId: p['publicId'] as String))
        .toList(),
  );
}

/// Files picked on device or web, sent as multipart bytes.
typedef UploadFile = ({Uint8List bytes, String name});

const _uploadTimeout = Duration(seconds: 120);

FormData _form(String field, List<UploadFile> files) => FormData.fromMap({
  field: [for (final f in files) MultipartFile.fromBytes(f.bytes, filename: f.name)],
});

class ShopRepository {
  ShopRepository(this._api);
  final Api _api;

  Future<MyShop> me() => _api.get('/shop/me', (d) => MyShop.fromJson(_m(d)));
  Future<ShopTotals> stats({int days = 30}) =>
      _api.get('/shop/stats', (d) => ShopTotals.fromJson(_m(d)), query: {'days': days});
  Future<Paged<OwnProductRow>> products({String? status, int page = 1}) =>
      _api.paged('/shop/products', OwnProductRow.fromJson, query: {'status': status, 'page': page, 'limit': 20});
  Future<OwnProduct> product(String id) => _api.get('/shop/products/$id', (d) => OwnProduct.fromJson(_m(d)));
  Future<OwnProduct> create(Map<String, dynamic> body) =>
      _api.post('/shop/products', (d) => OwnProduct.fromJson(_m(d)), body: body);
  Future<OwnProduct> update(String id, Map<String, dynamic> body) =>
      _api.patch('/shop/products/$id', (d) => OwnProduct.fromJson(_m(d)), body: body);
  Future<void> delete(String id) => _api.delete('/shop/products/$id', (_) {});

  Future<void> uploadImages(
    String id,
    List<UploadFile> files, {
    void Function(int sent, int total)? onProgress,
  }) => _api.post(
    '/shop/products/$id/images',
    (_) {},
    body: _form('images', files),
    sendTimeout: _uploadTimeout,
    receiveTimeout: _uploadTimeout,
    onSendProgress: onProgress,
  );
  Future<void> orderImages(String id, List<String> ids, String coverId) =>
      _api.patch('/shop/products/$id/images/order', (_) {}, body: {'imageIds': ids, 'coverId': coverId});
  Future<void> deleteImage(String id, String imageId) => _api.delete('/shop/products/$id/images/$imageId', (_) {});

  Future<MyElectrician> electrician() => _api.get('/electrician/me', (d) => MyElectrician.fromJson(_m(d)));
  Future<MyElectrician> updateElectrician(Map<String, dynamic> body) =>
      _api.patch('/electrician/me', (d) => MyElectrician.fromJson(_m(d)), body: body);
  Future<void> uploadAvatar(
    UploadFile f, {
    void Function(int sent, int total)? onProgress,
  }) => _api.post(
    '/electrician/me/avatar',
    (_) {},
    body: FormData.fromMap({'image': MultipartFile.fromBytes(f.bytes, filename: f.name)}),
    sendTimeout: _uploadTimeout,
    receiveTimeout: _uploadTimeout,
    onSendProgress: onProgress,
  );
  Future<void> uploadPortfolio(
    List<UploadFile> files, {
    void Function(int sent, int total)? onProgress,
  }) => _api.post(
    '/electrician/me/portfolio',
    (_) {},
    body: _form('images', files),
    sendTimeout: _uploadTimeout,
    receiveTimeout: _uploadTimeout,
    onSendProgress: onProgress,
  );
  Future<void> deletePortfolio(String publicId) =>
      _api.delete('/electrician/me/portfolio/${Uri.encodeComponent(publicId.split('/').last)}', (_) {});
}

final shopRepoProvider = Provider((ref) => ShopRepository(ref.watch(apiProvider)));
final myShopProvider = FutureProvider.autoDispose((ref) => ref.watch(shopRepoProvider).me());
final shopStatsProvider = FutureProvider.autoDispose((ref) => ref.watch(shopRepoProvider).stats());
final myElectricianProvider = FutureProvider.autoDispose((ref) => ref.watch(shopRepoProvider).electrician());
