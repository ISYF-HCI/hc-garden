// Run once after cap add android to keep the test build separate from school releases.
import {readFileSync,writeFileSync} from 'node:fs';
const app='android/app/';
const res=app+'src/main/res/';
function patch(path, from, to) {
  const input=readFileSync(path,'utf8');
  if (!input.includes(to) || (input.includes(from) && !to.includes(from))) {
    if (!input.includes(from)) throw Error('Unexpected Android template in '+path);
    writeFileSync(path,input.replaceAll(from,to));
  }
}
patch(app+'build.gradle','    buildTypes {','    buildTypes {\n        debug { applicationIdSuffix ".preview" }');
patch(res+'values/strings.xml','>HC Garden<','>HC Garden Preview<');
patch(app+'src/main/AndroidManifest.xml','@mipmap/ic_launcher_round','@drawable/garden');
patch(app+'src/main/AndroidManifest.xml','@mipmap/ic_launcher"','@drawable/garden"');
patch(res+'values/styles.xml','<item name="android:background">@drawable/splash</item>',
  '<item name="windowSplashScreenBackground">#164A37</item>\n        <item name="windowSplashScreenAnimatedIcon">@drawable/garden</item>');
writeFileSync(res+'drawable/garden.xml',`<vector xmlns:android="http://schemas.android.com/apk/res/android"
 android:width="108dp" android:height="108dp" android:viewportWidth="108" android:viewportHeight="108">
 <path android:fillColor="#164A37" android:pathData="M0,0H108V108H0Z"/>
 <path android:fillColor="#DCE9D5" android:pathData="M37,69C21,38 57,36 77,28C76,62 65,80 42,73L66,43Z"/>
 <path android:strokeColor="#F8F7F0" android:strokeWidth="4" android:strokeLineCap="round" android:pathData="M32,80L46,64"/>
</vector>`);
