# Electro Market mobile (Flutter)

The app for customers, shops and electricians (the super admin panel is web only). Built with Riverpod, dio, go_router and flutter_secure_storage.

## Setup

```bash
cp .env.example .env     # required: bundled as an asset, so the build fails without it
flutter pub get
flutter run              # with the API running on the host at :5000
```

| Variable | Example | Notes |
|---|---|---|
| `API_BASE_URL` | `http://10.0.2.2:5000/api/v1` | Android emulator → host. iOS simulator: `localhost`. Real device: the computer's LAN IP. Production: the HTTPS API |
| `APP_NAME` | `Electro Market` | |
| `DEFAULT_CURRENCY` | `ETB` | |

## Tests

```bash
flutter analyze
flutter test                                   # unit and widget tests
flutter test integration_test/flows_test.dart --dart-define-from-file=<accounts.json>
                                               # on a device or emulator, against a running local API
```

`accounts.json` holds `CUST_PHONE`, `SHOP_PHONE` (an approved shop), `PW`, `CAT` (a category name) and `TAG` (any unique word). Keep it out of git.

On Windows, run Android builds from PowerShell or cmd, not Git Bash. Git Bash's `MSYSTEM` setting makes native (NDK) builds link the wrong libraries.

## Release builds

```bash
# Android: set up signing in android/key.properties first (Flutter docs: "Build and release an Android app")
flutter build appbundle --release
# iOS (macOS and Xcode, with the signing team set in Xcode)
flutter build ipa --release
```

Set `API_BASE_URL` to the production HTTPS API before building. Change the Android application id in `android/app/build.gradle.kts` before the first store upload.
