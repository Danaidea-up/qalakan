// Creates the Android / iOS project if missing, then sets icons, portrait mode and version.
import { execSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync, cpSync, readdirSync } from 'node:fs';
const os = process.argv[2], run = c => execSync(c, { stdio: 'inherit' });
if (!existsSync(os)) run(`npx cap add ${os}`); run(`npx cap sync ${os}`);
const ver = JSON.parse(readFileSync('package.json')).version, code = process.env.BUILD_NUMBER || '1';
const edit = (f, fn) => writeFileSync(f, fn(readFileSync(f, 'utf8')));
if (os === 'android') {
  const m = 'android/app/src/main';
  edit(`${m}/AndroidManifest.xml`, s => /screenOrientation/.test(s) ? s : s.replace(/<activity\b/, '<activity android:screenOrientation="portrait"'));
  edit('android/app/build.gradle', s => s.replace(/versionCode \d+/, `versionCode ${code}`).replace(/versionName "[^"]*"/, `versionName "${ver}"`));
  cpSync('store/android-res', `${m}/res`, { recursive: true });
  for (const d of readdirSync(`${m}/res`).filter(d => /^drawable/.test(d))) { const f = `${m}/res/${d}/splash.png`; if (existsSync(f)) cpSync(`store/splash-${/land/.test(d) ? 'land' : 'port'}.png`, f); }
} else {
  const a = 'ios/App/App';
  for (const f of readdirSync(`${a}/Assets.xcassets/AppIcon.appiconset`).filter(f => f.endsWith('.png'))) cpSync('store/icon-1024.png', `${a}/Assets.xcassets/AppIcon.appiconset/${f}`);
  if (existsSync(`${a}/Assets.xcassets/Splash.imageset`)) for (const f of readdirSync(`${a}/Assets.xcassets/Splash.imageset`).filter(f => f.endsWith('.png'))) cpSync('store/splash-ios.png', `${a}/Assets.xcassets/Splash.imageset/${f}`);
  edit(`${a}/Info.plist`, s => s.replace(/\s*<string>UIInterfaceOrientationLandscape(Left|Right)<\/string>/g, '').replace('</dict>\n</plist>', (/ITSAppUsesNonExemptEncryption/.test(s) ? '' : '\t<key>ITSAppUsesNonExemptEncryption</key>\n\t<false/>\n') + (/UIRequiresFullScreen/.test(s) ? '' : '\t<key>UIRequiresFullScreen</key>\n\t<true/>\n') + '</dict>\n</plist>'));
}
console.log(`${os} project is ready`);
