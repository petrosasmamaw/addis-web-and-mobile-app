// ignore: unused_import
import 'package:intl/intl.dart' as intl;

import 'app_localizations.dart';

// ignore_for_file: type=lint

/// The translations for English (`en`).
class AppLocalizationsEn extends AppLocalizations {
  AppLocalizationsEn([String locale = 'en']) : super(locale);

  @override
  String get navHome => 'Home';

  @override
  String get navBrowse => 'Browse';

  @override
  String get navElectricians => 'Electricians';

  @override
  String get navSaved => 'Saved';

  @override
  String get navDashboard => 'Dashboard';

  @override
  String get navAccount => 'Account';

  @override
  String get retry => 'Retry';

  @override
  String get errorTitle => 'Something went wrong';

  @override
  String get offline =>
      'No internet connection. Check your connection and try again.';

  @override
  String get emptyTitle => 'Nothing here yet';

  @override
  String get login => 'Log in';

  @override
  String get register => 'Create account';

  @override
  String get logout => 'Log out';

  @override
  String get save => 'Save';

  @override
  String get cancel => 'Cancel';

  @override
  String get contact => 'Show contact';

  @override
  String get call => 'Call';

  @override
  String get telegram => 'Open Telegram';

  @override
  String get copyAddress => 'Copy address';

  @override
  String get copied => 'Copied';

  @override
  String get searchHint => 'Search products, shops, electricians';

  @override
  String get filters => 'Filters';

  @override
  String get apply => 'Apply';

  @override
  String get reset => 'Reset';

  @override
  String get statusPending =>
      'Your account is waiting for review. You can edit your profile meanwhile.';

  @override
  String statusRejected(String reason) {
    return 'Your application was rejected: $reason';
  }

  @override
  String statusSuspended(String reason) {
    return 'Your account is suspended: $reason';
  }

  @override
  String get adminWebOnlyTitle => 'Admin account';

  @override
  String get adminWebOnlyBody =>
      'Super admin tools are only available on the Electro Market website. You can browse the app here as a visitor.';

  @override
  String get adminWebOnlyBanner =>
      'Super admin access is web-only. Open the website to manage the platform.';
}
