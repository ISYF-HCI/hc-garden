import {readFileSync,writeFileSync,copyFileSync} from 'node:fs';
const platform=process.argv[2];
const build=process.env.BUILD_NUMBER || '7';
if(!/^[1-9]\d{0,8}$/.test(build)) throw Error('Invalid build number');
const version='1.4.2';
if(platform==='android'){
  await import('../android-preview.mjs');
  const path='android/app/build.gradle';
  writeFileSync(path,readFileSync(path,'utf8')
    .replace(/versionCode \d+/, 'versionCode '+build)
    .replace(/versionName "[^"]+"/, 'versionName "'+version+'"'));
}else if(platform==='ios'){
  const project='ios/App/App.xcodeproj/project.pbxproj';
  const plist='ios/App/App/Info.plist';
  writeFileSync(project,readFileSync(project,'utf8')
    .replace(/CODE_SIGN_STYLE = Automatic;(?!\s*DEVELOPMENT_TEAM)/g,'CODE_SIGN_STYLE = Automatic;\n\t\t\t\tDEVELOPMENT_TEAM = 93RALVFQS6;')
    .replace(/CURRENT_PROJECT_VERSION = [^;]+;/g,'CURRENT_PROJECT_VERSION = '+build+';')
    .replace(/MARKETING_VERSION = [^;]+;/g,'MARKETING_VERSION = '+version+';'));
  const info=readFileSync(plist,'utf8');
  if(!info.includes('NSLocationWhenInUseUsageDescription')) writeFileSync(plist,info.replace('<dict>',
    '<dict>\n<key>NSLocationWhenInUseUsageDescription</key>\n<string>Show your position on campus trails and sort plants by distance while you explore.</string>'));
  const assets='ios/App/App/Assets.xcassets/';
  copyFileSync('assets/hc-garden.png',assets+'AppIcon.appiconset/AppIcon-512@2x.png');
  for(const {filename} of JSON.parse(readFileSync(assets+'Splash.imageset/Contents.json')).images){
    copyFileSync('assets/hc-garden.png',assets+'Splash.imageset/'+filename);
  }
  const launch='ios/App/App/Base.lproj/LaunchScreen.storyboard';
  writeFileSync(launch,readFileSync(launch,'utf8').replace('scaleAspectFill','scaleAspectFit'));
}else throw Error('Specify ios or android');
