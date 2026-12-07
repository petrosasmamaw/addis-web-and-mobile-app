import 'package:flutter/foundation.dart' show kIsWeb;
import 'package:flutter_dotenv/flutter_dotenv.dart';

/// Validated app configuration from the bundled `.env` asset.
/// Call [Env.load] once in `main()` before `runApp`.
class Env {
  const Env._({required this.apiBaseUrl, required this.appName, required this.currency});

  final String apiBaseUrl;
  final String appName;
  final String currency;

  static late final Env instance;

  static Future<Env> load() async {
    await dotenv.load(fileName: '.env');
    final map = Map<String, String>.of(dotenv.env);
    // 10.0.2.2 is the Android emulator's alias for the host; a browser reaches it as localhost.
    if (kIsWeb) map.updateAll((k, v) => k == 'API_BASE_URL' ? v.replaceFirst('10.0.2.2', 'localhost') : v);
    // Release builds pass the live server: flutter build apk --dart-define=API_BASE_URL=https://...
    const liveUrl = String.fromEnvironment('API_BASE_URL');
    if (liveUrl.isNotEmpty) map['API_BASE_URL'] = liveUrl;
    instance = fromMap(map);
    return instance;
  }

  /// Pure parser so it can be unit tested without the asset bundle.
  static Env fromMap(Map<String, String> map) {
    final url = map['API_BASE_URL']?.trim() ?? '';
    final uri = Uri.tryParse(url);
    if (uri == null || !uri.hasScheme || uri.host.isEmpty) {
      throw StateError('API_BASE_URL in mobile/.env is missing or not a valid URL');
    }
    final currency = (map['DEFAULT_CURRENCY'] ?? 'ETB').trim();
    if (currency.length != 3) {
      throw StateError('DEFAULT_CURRENCY in mobile/.env must be a 3-letter code');
    }
    return Env._(
      apiBaseUrl: url.endsWith('/') ? url.substring(0, url.length - 1) : url,
      appName: (map['APP_NAME'] ?? 'Electro Market').trim(),
      currency: currency,
    );
  }
}
