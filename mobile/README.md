# HC Garden App

The mobile app lives in this directory. The website still uses the repository root. All 22 resized campus photos are included. The full-resolution Drive originals are excluded.

[Run a mobile build](https://github.com/ISYF-HCI/hc-garden/actions/workflows/mobile.yml) on main. No local Xcode installation is required.

* **android** creates a preview APK with a temporary debug signature. Each fresh runner may generate a different signing key, requiring a clean install.
* **ios-check** compiles the iOS project without signing or uploading.
* **testflight** uses Xcode automatic signing and uploads to App Store Connect for TestFlight. The build supports external testing. It does not publish an App Store release.
* **public-link** takes an Apple-approved iOS build number. It creates or reuses the HC Garden App • School beta external group, attaches that build and enables its public invitation. The link is visible in the public Actions summary. No email invitations are sent.

The iOS target is sg.edu.hci.hcgarden. Builds use version 1.4.2 and a build number starting at 101. Start a fresh run for each upload.

## One-time setup

Use [Actions secrets](https://github.com/ISYF-HCI/hc-garden/settings/secrets/actions). Only run trusted code on main. Never commit a key or signing file.

* ASC_KEY_ID and ASC_ISSUER_ID are the App Store Connect team API key ID and issuer ID. Use a team API key with permission for automatic provisioning, cloud signing, build uploads and TestFlight management.
* ASC_KEY_BASE64 is the single-line base64 of the corresponding .p8 file. Store it securely and paste directly into the secret field. Never post it in a chat, online converter, workflow input or issue.

After the testflight job uploads, check [TestFlight](https://appstoreconnect.apple.com/apps/6852762355/testflight/ios) for processing. Provide the required beta review contacts, test information and compliance answers. Create an internal group if Apple requires it, then create the external group named HC Garden App • School beta. Attach the build and submit it for TestFlight Beta App Review. Once approved, run public-link with the build number or enable the public link in App Store Connect. Do not submit the app for a public App Store release.

## Optional local development

Use Node 22+, then run these commands inside mobile. Choose one platform.

```sh
npm ci --ignore-scripts
npm run build:mobile
npx cap add ios --packagemanager SPM
node scripts/mobile/prepare.mjs ios
npx cap open ios
```

For Android replace the last three commands with `npx cap add android`, `node scripts/mobile/prepare.mjs android` and `cd android && bash gradlew assembleDebug`. Use Java 21 and Android SDK 36. For an existing native project use cap sync instead of cap add.
