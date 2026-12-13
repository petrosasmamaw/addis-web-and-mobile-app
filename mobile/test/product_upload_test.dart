import 'dart:async';
import 'dart:convert';
import 'dart:typed_data';

import 'package:dio/dio.dart';
import 'package:electro_market/core/network/api_client.dart';
import 'package:electro_market/features/catalog/data/catalog_repository.dart';
import 'package:electro_market/features/catalog/data/models.dart';
import 'package:electro_market/features/shop_dashboard/data/shop_repository.dart';
import 'package:electro_market/features/shop_dashboard/presentation/shop_screens.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:image_picker/image_picker.dart';

// Valid 1x1 transparent PNG
final _validPng = Uint8List.fromList([
  0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0x00, 0x00, 0x00, 0x0D, 0x49, 0x48, 0x44, 0x52,
  0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01, 0x08, 0x06, 0x00, 0x00, 0x00, 0x1F, 0x15, 0xC4,
  0x89, 0x00, 0x00, 0x00, 0x0A, 0x49, 0x44, 0x41, 0x54, 0x78, 0x9C, 0x63, 0x00, 0x01, 0x00, 0x00,
  0x05, 0x00, 0x01, 0x0D, 0x0A, 0x2D, 0xB4, 0x00, 0x00, 0x00, 0x00, 0x49, 0x45, 0x4E, 0x44, 0xAE,
  0x42, 0x60, 0x82,
]);

class _UploadAdapter implements HttpClientAdapter {
  RequestOptions? lastOptions;
  List<int> sentBody = [];

  @override
  Future<ResponseBody> fetch(RequestOptions options, Stream<Uint8List>? requestStream, Future<void>? cancelFuture) async {
    lastOptions = options;
    if (requestStream != null) {
      await for (final chunk in requestStream) {
        sentBody.addAll(chunk);
      }
    }
    return ResponseBody.fromString(
      jsonEncode({'success': true, 'data': {'id': 'p1', 'images': []}}),
      201,
      headers: {Headers.contentTypeHeader: [Headers.jsonContentType]},
    );
  }

  @override
  void close({bool force = false}) {}
}

class _FakeShopRepo extends ShopRepository {
  _FakeShopRepo(this.uploadGate) : super(Api(Dio()));

  final Completer<void> uploadGate;
  List<UploadFile>? uploaded;

  @override
  Future<OwnProduct> create(Map<String, dynamic> body) async => const OwnProduct(
    id: 'prod-1',
    status: 'published',
    fields: {
      'title': 'Circuit Breaker 32A',
      'categoryId': 10,
      'price': 550.0,
      'isNegotiable': false,
      'condition': 'new',
      'stockStatus': 'in_stock',
    },
    images: [],
  );

  @override
  Future<OwnProduct> product(String id) async => OwnProduct(
    id: id,
    status: 'published',
    fields: const {
      'title': 'Circuit Breaker 32A',
      'categoryId': 10,
      'price': 550.0,
      'isNegotiable': false,
      'condition': 'new',
      'stockStatus': 'in_stock',
    },
    images: uploaded == null
        ? const []
        : const [ProductImage(id: 'img-1', url: 'https://example.com/1.png', position: 0, isPrimary: true)],
  );

  @override
  Future<void> uploadImages(
    String id,
    List<UploadFile> files, {
    void Function(int sent, int total)? onProgress,
  }) async {
    uploaded = files;
    onProgress?.call(50, 100);
    await uploadGate.future;
    onProgress?.call(100, 100);
  }
}

void main() {
  test('ShopRepository.uploadImages sends multipart bytes under images field with 120s timeouts', () async {
    final dio = buildDio('http://localhost:5000/api/v1');
    final adapter = _UploadAdapter();
    dio.httpClientAdapter = adapter;
    final repo = ShopRepository(Api(dio));

    final progressEvents = <(int, int)>[];

    await repo.uploadImages(
      'prod-123',
      [(bytes: _validPng, name: 'breaker.png')],
      onProgress: (sent, total) => progressEvents.add((sent, total)),
    );

    expect(adapter.lastOptions?.path, '/shop/products/prod-123/images');
    expect(adapter.lastOptions?.method, 'POST');
    expect(adapter.lastOptions?.sendTimeout, const Duration(seconds: 120));
    expect(adapter.lastOptions?.receiveTimeout, const Duration(seconds: 120));
    expect(utf8.decode(adapter.sentBody, allowMalformed: true), contains('name="images"'));
    expect(utf8.decode(adapter.sentBody, allowMalformed: true), contains('filename="breaker.png"'));
  });

  testWidgets('ProductFormScreen shows live loading state while uploading product photo', (tester) async {
    final gate = Completer<void>();
    final repo = _FakeShopRepo(gate);

    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          shopRepoProvider.overrideWithValue(repo),
          categoriesProvider.overrideWith((ref) async => const [
            Category(id: 10, name: 'Circuit Protection', slug: 'circuit-protection', children: []),
          ]),
        ],
        child: MaterialApp(
          home: ProductFormScreen(
            id: 'prod-1',
            onPickImages: (_) async => [XFile.fromData(_validPng, name: 'breaker.png', mimeType: 'image/png')],
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();

    // Scroll to the Photos card and tap it
    final addTile = find.text('Tap to add up to 8 photos');
    await tester.scrollUntilVisible(addTile, 250, scrollable: find.byType(Scrollable).first);
    await tester.tap(addTile);
    await tester.pump();

    // While upload is in flight: both banner and bottom action show loading progress
    expect(find.text('Uploading photos… 50%'), findsNWidgets(2));
    expect(find.byType(LinearProgressIndicator), findsOneWidget);

    // Finish upload and verify loading state clears and snackbar shows
    gate.complete();
    await tester.pumpAndSettle();

    expect(find.text('Uploading photos… 50%'), findsNothing);
    expect(find.text('Photos uploaded'), findsOneWidget);
    expect(repo.uploaded?.single.name, 'breaker.png');
    expect(repo.uploaded?.single.bytes, _validPng);
  });

  testWidgets('ProductFormScreen new product picks pending photo and uploads with loading state on save', (tester) async {
    final gate = Completer<void>();
    final repo = _FakeShopRepo(gate);

    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          shopRepoProvider.overrideWithValue(repo),
          categoriesProvider.overrideWith((ref) async => const [
            Category(id: 10, name: 'Circuit Protection', slug: 'circuit-protection', children: []),
          ]),
        ],
        child: MaterialApp(
          home: Scaffold(
            body: Builder(
              builder: (context) => TextButton(
                onPressed: () => Navigator.of(context).push(
                  MaterialPageRoute<void>(
                    builder: (_) => ProductFormScreen(
                      onPickImages: (_) async => [
                        XFile.fromData(_validPng, name: 'new_breaker.png', mimeType: 'image/png'),
                      ],
                    ),
                  ),
                ),
                child: const Text('Open'),
              ),
            ),
          ),
        ),
      ),
    );

    await tester.tap(find.text('Open'));
    await tester.pumpAndSettle();

    await tester.enterText(find.byKey(const Key('pf-title')), 'Schneider MCB 32A');
    await tester.tap(find.byKey(const Key('pf-category')));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Circuit Protection').last);
    await tester.pumpAndSettle();
    await tester.enterText(find.byKey(const Key('pf-price')), '650');

    final addTile = find.text('Tap to add up to 8 photos');
    await tester.scrollUntilVisible(addTile, 250, scrollable: find.byType(Scrollable).first);
    await tester.tap(addTile);
    await tester.pumpAndSettle();

    // Pending thumbnail preview appears
    expect(find.text('Photos upload when you save or publish.'), findsOneWidget);

    // Save product -> creates product then uploads pending photo with loading state
    await tester.tap(find.byKey(const Key('pf-save')));
    await tester.pump();
    await tester.pump();

    expect(find.text('Uploading photos… 50%'), findsNWidgets(2));
    gate.complete();
    await tester.pumpAndSettle();

    expect(repo.uploaded?.single.name, 'new_breaker.png');
    expect(find.text('Product saved'), findsOneWidget);
  });
}
