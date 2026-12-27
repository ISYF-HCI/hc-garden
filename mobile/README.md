# HC Garden App

This folder is the Capacitor mobile project. The website uses the separate files at the repository root. Edit this folder for mobile changes. GitHub requires the workflow under .github/workflows/mobile.yml.

[Run a mobile build](https://github.com/ISYF-HCI/hc-garden/actions/workflows/mobile.yml) on main. The manual targets are

* **android** builds a public preview APK with four existing campus photos and a temporary debug signature. A fresh runner can generate a different key, so this preview may require a clean install.
* **ios-check** compiles the iOS app without signing or uploading.
* **testflight** restores the private gallery, signs using Xcode automatic provisioning, and uploads to internal TestFlight only. It does not invite testers. Verify processing in App Store Connect. This option is restricted to App Store Connect users, not external testers.

The iOS target is sg.edu.hci.hcgarden. Builds use version 1.4.2 and a build number starting at 101. Start a fresh run for each upload.

## Setup

Use [Actions secrets](https://github.com/ISYF-HCI/hc-garden/settings/secrets/actions). Only run trusted code on main. Never commit a key, signing file, or decrypted gallery.

* GARDEN_PHOTO_KEY — the single line from the privately supplied key file. Keep a secure backup. The encrypted gallery includes the private Campus template, data, thumbnails and images. Restoring it replaces the public versions in dist only.
* ASC_KEY_ID and ASC_ISSUER_ID — App Store Connect team API key ID and issuer ID. Use a team key for the registered team with provisioning and distribution permissions.
* ASC_KEY_BASE64 — single-line base64 of the corresponding .p8 file. On macOS use `base64 < AuthKey_XXXX.p8 | tr -d '\n' | pbcopy` and paste directly into the secret field. Keep the original secure. Never post it to chat or an issue.

Apple automatic signing needs permission to manage certificates, profiles and cloud distribution. The Apple account holder may need to enable access. GitHub hosted macOS jobs consume runner minutes subject to account settings.

## Local build

Use Node 22+, then run these commands inside mobile. Choose one platform. For the private build set GARDEN_PHOTO_KEY securely in the environment and run the optional restore step immediately after the build.

```sh
npm ci --ignore-scripts
npm run build:mobile
# Optional, private builds only
# node scripts/mobile/restore.mjs
npx cap add ios --packagemanager SPM
node scripts/mobile/prepare.mjs ios
npx cap open ios
```

For Android replace the last three commands with `npx cap add android`, `node scripts/mobile/prepare.mjs android` and `cd android && bash gradlew assembleDebug`. Use Java 21 and Android SDK 36. For an existing native project use cap sync instead of cap add. Avoid npm run sync:mobile after restoring private files because it rebuilds dist.
