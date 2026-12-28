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
if [[ "${SEPARATE_SIGNING:-false}" == true ]]; then
  jobkey="$RUNNER_TEMP/garden-signing/signing.pem"
  [[ -s "$jobkey" ]]
  profile="HC Garden TestFlight $GITHUB_RUN_NUMBER"
  csr="$RUNNER_TEMP/HC-Garden-RUN-$GITHUB_RUN_NUMBER.certSigningRequest"
  openssl req -in "$csr" -pubkey -noout | openssl pkey -pubin -outform DER > "$tmp/request.der"
  openssl pkey -in "$jobkey" -pubout -outform DER > "$tmp/job.der"
  cmp -s "$tmp/request.der" "$tmp/job.der" || { echo 'Job request verification failed'; exit 1; }
  # Read only this run's profile. Do not create, replace or revoke Apple resources.
  node --input-type=module - "$key" "$profile" "$tmp/garden.mobileprovision" <<'NODE'
import {readFileSync, writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {dirname} from 'node:path';
import {sign} from 'node:crypto';
import {setTimeout as wait} from 'node:timers/promises';
const [keyPath, name, dest] = process.argv.slice(2);
const {ASC_KEY_ID:kid, ASC_ISSUER_ID:iss} = process.env;
const encode = value => Buffer.from(JSON.stringify(value)).toString('base64url');
const url = new URL('https://api.appstoreconnect.apple.com/v1/profiles');
url.searchParams.set('filter[name]', name);
url.searchParams.set('fields[profiles]', 'name,profileContent,profileType,profileState');
console.log('Waiting for matching HC Garden App Store profile.');
const until = Date.now() + 55 * 60000;
const folder=dirname(dest);
let reportedMismatch=false;
while (true) {
  if (Date.now() > until) throw Error('Matching HC Garden profile did not arrive.');
  const iat = Math.floor(Date.now()/1000) - 15;
  const msg = encode({alg:'ES256',kid,typ:'JWT'})+'.'+encode({iss,iat,exp:iat+180,aud:'appstoreconnect-v1'});
  const sig = sign('sha256',Buffer.from(msg),{key:readFileSync(keyPath), dsaEncoding:'ieee-p1363'}).toString('base64url');
  const response = await fetch(url, {redirect:'error', signal:AbortSignal.timeout(20000),
    headers:{Authorization:'Bearer '+msg+'.'+sig}}).catch(() => null);
  if (!response || response.status>=500 || response.status===429) { await wait(30000); continue; }
  if (!response.ok) throw Error('Profile lookup rejected by Apple: HTTP '+response.status);
  const matches = (await response.json()).data.filter(p=>p.attributes.name===name);
  if (matches.length>1) throw Error('Ambiguous signing profile');
  if (matches.length===1) {
    let p=matches[0].attributes;
    if (!p.profileContent || p.profileState!=='ACTIVE') {
      const detail = await fetch('https://api.appstoreconnect.apple.com/v1/profiles/'+encodeURIComponent(matches[0].id), {
        redirect:'error', signal:AbortSignal.timeout(20000), headers:{Authorization:'Bearer '+msg+'.'+sig}
      }).catch(()=>null);
      if (!detail?.ok) { await wait(15000); continue; }
      p=(await detail.json()).data.attributes;
      if (p.name!==name) throw Error('Profile name changed during lookup');
      if (!p.profileContent || p.profileState!=='ACTIVE') { await wait(15000); continue; }
    }
    if (p.profileType!=='IOS_APP_STORE' || p.profileState!=='ACTIVE' || !p.profileContent)
      throw Error('Incorrect or inactive App Store profile');
    writeFileSync(dest,Buffer.from(p.profileContent,'base64'),{mode:0o600});
    // Verify the certificate against this job's public request before accepting a profile.
    const decoded=execFileSync('/usr/bin/security',['cms','-D','-i',dest],{stdio:['ignore','pipe','pipe']});
    const certificate=execFileSync('python3',['-c',
      "import plistlib,sys; p=plistlib.loads(sys.stdin.buffer.read()); sys.stdout.buffer.write(p['DeveloperCertificates'][0])"
    ],{input:decoded});
    const pub=execFileSync('openssl',['x509','-inform','DER','-pubkey','-noout'],{input:certificate});
    const verified=execFileSync('openssl',['pkey','-pubin','-outform','DER'],{input:pub});
    if (verified.equals(readFileSync(folder+'/request.der'))) break;
    if (!reportedMismatch) console.log('Waiting for a corrected profile. This certificate is for a different request.');
    reportedMismatch=true;
  }
  await wait(15000);
}
NODE
  security cms -D -i "$tmp/garden.mobileprovision" -o "$tmp/profile.plist"
  uuid=$(python3 - "$tmp" "$team" "$app" "$profile" <<'PY'
import sys, pathlib, plistlib, uuid
folder, team, app, name = sys.argv[1:]
d = pathlib.Path(folder)
p = plistlib.loads((d/'profile.plist').read_bytes())
e = p['Entitlements']
if (p['Name']!=name or p['TeamIdentifier']!=[team] or
    e['application-identifier']!=team+'.'+app or e.get('get-task-allow') or
    len(p['DeveloperCertificates'])!=1):
    raise SystemExit('Unexpected profile identity or signing scope')
(d/'dist.cer').write_bytes(p['DeveloperCertificates'][0])
uuid.UUID(p['UUID'])
print(p['UUID'])
PY
  )
  openssl x509 -in "$tmp/dist.cer" -inform DER -out "$tmp/dist.pem"
  openssl x509 -in "$tmp/dist.pem" -pubkey -noout | openssl pkey -pubin -outform DER > "$tmp/expected.der"
  cmp -s "$tmp/expected.der" "$tmp/job.der" || { echo 'Certificate does not match this job'; exit 1; }
  fingerprint=$(openssl x509 -in "$tmp/dist.pem" -noout -fingerprint -sha1 | cut -d= -f2 | tr -d :)
  kc="$tmp/garden.keychain-db"
  pass=$(openssl rand -hex 24)
  export GARDEN_P12_PASS="$pass"
  openssl pkcs12 -export -inkey "$jobkey" -in "$tmp/dist.pem" -out "$tmp/dist.p12" \
    -passout env:GARDEN_P12_PASS -keypbe PBE-SHA1-3DES -certpbe PBE-SHA1-3DES -macalg sha1
  unset GARDEN_P12_PASS
  security create-keychain -p "$pass" "$kc"
  security set-keychain-settings -lut 1800 "$kc"
  security unlock-keychain -p "$pass" "$kc"
  security import "$tmp/dist.p12" -k "$kc" -P "$pass" -T /usr/bin/codesign -T /usr/bin/security
  security set-key-partition-list -S apple-tool:,apple:,codesign: -s -k "$pass" "$kc" >/dev/null
  unset pass
  rm -f "$jobkey" "$tmp/dist.p12"
  security list-keychains -d user -s "$kc" "$HOME/Library/Keychains/login.keychain-db"
  security find-identity -v -p codesigning "$kc" | grep -Fi "$fingerprint" >/dev/null || { echo 'Runner did not recognise the dedicated Apple identity'; exit 1; }
  # Keep the exact UUID as issued. Install only this verified App Store profile.
  dir="$HOME/Library/Developer/Xcode/UserData/Provisioning Profiles"
  legacy="$HOME/Library/MobileDevice/Provisioning Profiles"
  mkdir -p "$dir" "$legacy"
  trap 'security delete-keychain "$kc" || true; rm -f "$dir/$uuid.mobileprovision" "$legacy/$uuid.mobileprovision"; rm -rf "$tmp"' EXIT
  cp "$tmp/garden.mobileprovision" "$dir/$uuid.mobileprovision"
  if [[ ! "$dir" -ef "$legacy" ]]; then
    cp "$tmp/garden.mobileprovision" "$legacy/$uuid.mobileprovision"
  fi
  echo 'Verified team, bundle, profile and distribution identity for HC Garden.'
  # Export locally on the cloud runner. No automatic provisioning or uploads during signing.
  opts="$tmp/ExportOptions.plist"
  python3 - "$opts" "$app" "$profile" "$fingerprint" <<'PY'
import plistlib,sys,pathlib
path,app,profile,cert=sys.argv[1:]
p=pathlib.Path(path)
options=plistlib.loads(p.read_bytes())
options.update(destination='export',signingStyle='manual',signingCertificate=cert,
               provisioningProfiles={app:profile})
p.write_bytes(plistlib.dumps(options))
PY
  if xcodebuild -exportArchive -archivePath "$tmp/App.xcarchive" -exportOptionsPlist "$opts" -exportPath "$tmp/export"; then
    ipas=("$tmp/export/"*.ipa)
    [[ ${#ipas[@]} == 1 && -f "${ipas[0]}" ]]
    ipa="${ipas[0]}"
    ditto -x -k "$ipa" "$tmp/check"
    signed="$tmp/check/Payload/App.app"
  else
    # This Capacitor app has no extensions. Use its verified profile directly
    # if Xcode cannot resolve the installed profile during offline export.
    echo 'Using the dedicated identity to sign the archived application on this runner.'
    signed="$tmp/package/Payload/App.app"
    mkdir -p "$tmp/package/Payload"
    ditto "$tmp/App.xcarchive/Products/Applications/App.app" "$signed"
    [[ ! -d "$signed/PlugIns" && ! -d "$signed/Watch" ]]
    cp "$tmp/garden.mobileprovision" "$signed/embedded.mobileprovision"
    python3 - "$tmp" <<'PY'
import pathlib,plistlib,sys
d=pathlib.Path(sys.argv[1])
ent=plistlib.loads((d/'profile.plist').read_bytes())['Entitlements']
keys=('application-identifier','com.apple.developer.team-identifier','get-task-allow','beta-reports-active')
signing={k:ent[k] for k in keys if k in ent}
signing['keychain-access-groups']=[ent['application-identifier']]
(d/'entitlements.plist').write_bytes(plistlib.dumps(signing))
PY
    for item in "$signed"/Frameworks/*.framework "$signed"/Frameworks/*.dylib; do
      [[ -e "$item" ]] || continue
      codesign --force --sign "$fingerprint" --keychain "$kc" --timestamp=none "$item"
    done
    codesign --force --sign "$fingerprint" --keychain "$kc" --timestamp=none \
      --generate-entitlement-der --entitlements "$tmp/entitlements.plist" "$signed"
    ipa="$tmp/HC-Garden.ipa"
    (cd "$tmp/package" && /usr/bin/zip -qry "$ipa" Payload)
  fi
  codesign --verify --deep --strict "$signed"
  security cms -D -i "$signed/embedded.mobileprovision" -o "$tmp/embedded.plist"
  [[ "$(/usr/libexec/PlistBuddy -c 'Print :UUID' "$tmp/embedded.plist")" == "$uuid" ]]
  [[ "$(/usr/libexec/PlistBuddy -c 'Print :CFBundleIdentifier' "$signed/Info.plist")" == "$app" ]]
  [[ "$(/usr/libexec/PlistBuddy -c 'Print :CFBundleVersion' "$signed/Info.plist")" == "$BUILD_NUMBER" ]]
  # Deliver exactly once. Keep the API credential out of the IPA and public artifacts.
  mkdir -p "$tmp/private_keys"
  cp "$key" "$tmp/private_keys/AuthKey_$ASC_KEY_ID.p8"
  cd "$tmp"
  export API_PRIVATE_KEYS_DIR="$tmp/private_keys"
  help=$(xcrun altool --help 2>&1 || true)
  if [[ "$help" == *"--api-key"* && "$help" == *"--api-issuer"* ]]; then
    api_auth=(--api-key "$ASC_KEY_ID" --api-issuer "$ASC_ISSUER_ID")
  else
    api_auth=(--apiKey "$ASC_KEY_ID" --apiIssuer "$ASC_ISSUER_ID")
  fi
  echo 'Verified signed HC Garden package. Uploading to App Store Connect.'
  xcrun altool --upload-app -f "$ipa" -t ios "${api_auth[@]}"
  exit 0
fi
xcodebuild -exportArchive -archivePath "$tmp/App.xcarchive" -exportOptionsPlist "$tmp/ExportOptions.plist" -exportPath "$tmp/export" "${auth[@]}"
