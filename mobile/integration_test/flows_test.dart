// On-device flows against the local backend. Accounts come from
// --dart-define-from-file (CUST_PHONE, SHOP_PHONE, PW, CAT, TAG).
import 'package:electro_market/core/widgets/cards.dart';
import 'package:electro_market/core/router/router.dart';
import 'package:electro_market/main.dart' as app;
import 'package:flutter/material.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:integration_test/integration_test.dart';

const custPhone = String.fromEnvironment('CUST_PHONE');
const shopPhone = String.fromEnvironment('SHOP_PHONE');
const pw = String.fromEnvironment('PW');
const cat = String.fromEnvironment('CAT');
const tag = String.fromEnvironment('TAG');

Future<void> waitFor(WidgetTester t, Finder f, {int seconds = 20}) async {
  // Live binding: pump() waits one frame, not the duration, so time it for real.
  final sw = Stopwatch()..start();
  while (sw.elapsed.inSeconds < seconds) {
    await t.pump(const Duration(milliseconds: 100));
    if (f.evaluate().isNotEmpty) return;
    await Future<void>.delayed(const Duration(milliseconds: 50));
  }
  final texts = find
      .byType(Text, skipOffstage: false)
      .evaluate()
      .map((e) => (e.widget as Text).data ?? (e.widget as Text).textSpan?.toPlainText())
      .whereType<String>()
      .take(60);
  final ctx = find.byType(Scaffold).evaluate().first;
  debugPrint("route=${GoRouter.of(ctx).routerDelegate.currentConfiguration.uri}");
  throw TestFailure('Timed out waiting for $f\nOn screen: ${texts.join(' | ')}');
}

Future<void> tap(WidgetTester t, Finder f) async {
  await waitFor(t, f);
  await t.ensureVisible(f.first);
  await t.pump(const Duration(milliseconds: 200));
  await t.tap(f.first);
  await t.pump(const Duration(milliseconds: 300));
}

Future<void> settle(WidgetTester t, Duration d) async {
  await Future<void>.delayed(d);
  await t.pump();
}

Finder nav(String label) => find.descendant(of: find.byType(AppNavBar), matching: find.text(label));

Future<void> login(WidgetTester t, String phone) async {
  await waitFor(t, find.byKey(const Key('login-phone')));
  await t.enterText(find.byKey(const Key('login-phone')), phone);
  await t.enterText(find.byKey(const Key('login-password')), pw);
  await tap(t, find.widgetWithText(FilledButton, 'Log in'));
  final sw = Stopwatch()..start();
  while (sw.elapsed.inSeconds < 20 && find.byKey(const Key('login-phone')).evaluate().isNotEmpty) {
    await t.pump(const Duration(milliseconds: 100));
    await Future<void>.delayed(const Duration(milliseconds: 50));
  }
}

void main() {
  IntegrationTestWidgetsFlutterBinding.ensureInitialized();

  testWidgets('customer and shop flows', (t) async {
    await const FlutterSecureStorage().deleteAll();
    app.main();

    // Customer: browse -> filter -> detail -> login -> reveal -> favorite.
    await waitFor(t, find.text('New arrivals'), seconds: 30);
    await tap(t, nav('Browse'));
    await waitFor(t, find.byType(ProductTile));
    await tap(t, find.byKey(const Key('filters-btn')));
    await tap(t, find.text('In stock only'));
    await tap(t, find.byKey(const Key('filters-apply')));
    await settle(t, const Duration(seconds: 2));
    await tap(t, find.byType(ProductTile));
    await tap(t, find.byKey(const Key('contact-btn')));
    await login(t, custPhone);
    await tap(t, find.byKey(const Key('contact-btn')));
    await waitFor(t, find.byKey(const Key('contact-phone')));
    expect(find.byKey(const Key('contact-call')), findsOneWidget);
    Navigator.of(t.element(find.byKey(const Key('contact-phone')))).pop();
    await settle(t, const Duration(milliseconds: 500));
    await tap(t, find.byKey(const Key('fav-btn')));
    await waitFor(t, find.text('Saved'));
    await t.pageBack();
    await settle(t, const Duration(milliseconds: 500));
    await tap(t, nav('Saved'));
    await waitFor(t, find.byType(ProductTile));

    // Shop: logout -> login approved shop -> create product -> appears in Browse.
    await tap(t, nav('Account'));
    await tap(t, find.byKey(const Key('logout')));
    await tap(t, nav('Account'));
    await tap(t, find.byKey(const Key('account-login')));
    await login(t, shopPhone);
    await tap(t, nav('Dashboard'));
    await tap(t, find.byKey(const Key('add-product')));
    final title = 'Mobile Gate Product $tag';
    await waitFor(t, find.byKey(const Key('pf-title')));
    await t.enterText(find.byKey(const Key('pf-title')), title);
    await tap(t, find.byKey(const Key('pf-category')));
    await tap(t, find.text(cat).last);
    await t.enterText(find.byKey(const Key('pf-price')), '1999');
    await tap(t, find.byKey(const Key('pf-save')));
    await waitFor(t, find.text(title));
    await tap(t, nav('Browse'));
    await waitFor(t, find.byType(ProductTile).hitTestable());
    await t.fling(find.byType(ProductTile).hitTestable().first, const Offset(0, 500), 1200);
    await settle(t, const Duration(seconds: 1));
    await waitFor(t, find.text(title));

    // Contact intent: opens the dialer (checked with adb afterwards).
    await tap(t, find.text(title));
    await tap(t, find.byKey(const Key('contact-btn')));
    await tap(t, find.byKey(const Key('contact-call')));
    await settle(t, const Duration(seconds: 2));
  });
}
