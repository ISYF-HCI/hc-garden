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
// Both launcher entries and the splash use this resource, not the default mipmaps.
const {copyFileSync,rmSync}=await import('node:fs');
rmSync(res+'drawable/garden.xml',{force:true});
copyFileSync('assets/hc-garden.png',res+'drawable/garden.png');
