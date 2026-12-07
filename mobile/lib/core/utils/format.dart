import 'package:flutter/services.dart';
import 'package:intl/intl.dart';

/// Ethiopian mobile numbers, same rules as backend/src/utils/phone.ts.
/// Returns the stored form `+251[79]XXXXXXXX`, or null when invalid.
String? normalizePhone(String input) {
  final digits = input.replaceAll(RegExp(r'[\s\-().]'), '');
  for (final re in [RegExp(r'^\+?251([79]\d{8})$'), RegExp(r'^0([79]\d{8})$'), RegExp(r'^([79]\d{8})$')]) {
    final m = re.firstMatch(digits);
    if (m != null) return '+251${m.group(1)}';
  }
  return null;
}

/// `+251911223344` → `+251 91 122 3344`. Anything else is returned as is.
String formatPhone(String phone) {
  final m = RegExp(r'^\+251(\d{2})(\d{3})(\d{4})$').firstMatch(phone);
  return m == null ? phone : '+251 ${m.group(1)} ${m.group(2)} ${m.group(3)}';
}

/// Strips a leading `@` and any t.me prefix.
String telegramHandle(String input) => input.trim().replaceFirst(RegExp(r'^(https?://)?(t\.me/)?@?'), '');

String formatPrice(num price, String currency) {
  final f = NumberFormat.decimalPatternDigits(locale: 'en', decimalDigits: price % 1 == 0 ? 0 : 2);
  return '${f.format(price)} $currency';
}

/// Cloudinary delivery URL with a resize transform; other URLs are returned unchanged.
String thumb(String? url, {int width = 400}) {
  if (url == null || url.isEmpty) return '';
  if (!url.contains('res.cloudinary.com') || !url.contains('/upload/')) return url;
  return url.replaceFirst('/upload/', '/upload/c_limit,w_$width,q_auto,f_auto/');
}

String humanize(String v) => v.isEmpty ? v : (v[0].toUpperCase() + v.substring(1)).replaceAll('_', ' ');

String passwordError(String v) {
  if (v.length < 8) return 'At least 8 characters';
  if (!RegExp(r'[A-Za-z]').hasMatch(v) || !RegExp(r'\d').hasMatch(v)) return 'Use at least one letter and one number';
  return '';
}

/// Cleans a phone typed or pasted after the fixed "+251" prefix:
/// drops a leading +251/251 and 0, keeps digits only, max 9, and must start with 9 or 7.
/// Returns null when the result would start with another digit (the edit is refused).
String? cleanPhoneInput(String raw) {
  var d = raw.replaceAll(RegExp(r'D'), '');
  if (d.startsWith('251') && d.length > 9) d = d.substring(3);
  d = d.replaceFirst(RegExp(r'^0+'), '');
  if (d.isNotEmpty && !RegExp(r'^[79]').hasMatch(d)) return null;
  return d.length > 9 ? d.substring(0, 9) : d;
}

class EthiopianPhoneFormatter extends TextInputFormatter {
  @override
  TextEditingValue formatEditUpdate(TextEditingValue oldValue, TextEditingValue newValue) {
    final d = cleanPhoneInput(newValue.text);
    // Deleting is always allowed; the validator reports a bad start.
    if (d == null) return newValue.text.length < oldValue.text.length ? newValue : oldValue;
    if (d == newValue.text) return newValue;
    return TextEditingValue(
      text: d,
      selection: TextSelection.collapsed(offset: d.length),
    );
  }
}
