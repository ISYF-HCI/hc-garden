#!/bin/bash
set -euo pipefail
: "${ASC_KEY_BASE64:?Set ASC_KEY_BASE64 in GitHub Actions secrets}"
: "${ASC_KEY_ID:?Set ASC_KEY_ID in GitHub Actions secrets}"
: "${ASC_ISSUER_ID:?Set ASC_ISSUER_ID in GitHub Actions secrets}"
: "${RUNNER_TEMP:?Run from GitHub Actions}"
umask 077
tmp="$(mktemp -d "$RUNNER_TEMP/hcgarden.XXXXXX")"
trap 'rm -rf "$tmp"' EXIT
key="$tmp/AuthKey.p8"
printf '%s' "$ASC_KEY_BASE64" | /usr/bin/base64 -D > "$key"
unset ASC_KEY_BASE64
openssl pkey -in "$key" -noout
team=93RALVFQS6
app=sg.edu.hci.hcgarden
auth=(-allowProvisioningUpdates -authenticationKeyPath "$key" -authenticationKeyID "$ASC_KEY_ID" -authenticationKeyIssuerID "$ASC_ISSUER_ID")
# Archive without a development profile. Xcode signs for distribution at export.
xcodebuild -project ios/App/App.xcodeproj -scheme App -configuration Release \
  -destination 'generic/platform=iOS' -archivePath "$tmp/App.xcarchive" \
  DEVELOPMENT_TEAM="$team" CODE_SIGN_STYLE=Automatic CODE_SIGNING_ALLOWED=NO archive
actual=$(/usr/libexec/PlistBuddy -c 'Print :CFBundleIdentifier' "$tmp/App.xcarchive/Products/Applications/App.app/Info.plist")
[[ "$actual" == "$app" ]] || { echo 'Unexpected archive identifier'; exit 1; }
cat > "$tmp/ExportOptions.plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<plist version="1.0"><dict>
<key>method</key><string>app-store-connect</string>
<key>destination</key><string>upload</string>
<key>teamID</key><string>$team</string>
<key>signingStyle</key><string>automatic</string>
<key>manageAppVersionAndBuildNumber</key><false/>
</dict></plist>
PLIST
xcodebuild -exportArchive -archivePath "$tmp/App.xcarchive" -exportOptionsPlist "$tmp/ExportOptions.plist" -exportPath "$tmp/export" "${auth[@]}"
