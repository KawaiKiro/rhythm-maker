// Applies project tweaks to the generated Capacitor Android project (run after `cap add android`).
const fs = require('fs');
const path = require('path');
const pkg = require('../package.json');
const root = path.join(__dirname, '..', 'android');
// version from package.json
const gradle = path.join(root, 'app', 'build.gradle');
let g = fs.readFileSync(gradle, 'utf8');
const [ma, mi, pa] = pkg.version.split('.').map(Number);
g = g.replace(/versionCode \d+/, `versionCode ${ma * 10000 + mi * 100 + pa}`).replace(/versionName "[^"]*"/, `versionName "${pkg.version}"`);
// release signing: keystore path and passwords come from the environment (never stored in the repo)
//   RM_KEYSTORE (path), RM_KEYSTORE_PASS, RM_KEY_ALIAS, RM_KEY_PASS
const ks = process.env.RM_KEYSTORE;
if (ks && fs.existsSync(ks) && !g.includes('RM_RELEASE_SIGNING')) {
  fs.copyFileSync(ks, path.join(root, 'app', 'release.keystore'));
  g = g.replace(/android\s*\{/, `android {
    // RM_RELEASE_SIGNING
    signingConfigs {
        release {
            storeFile file('release.keystore')
            storePassword System.getenv('RM_KEYSTORE_PASS')
            keyAlias System.getenv('RM_KEY_ALIAS')
            keyPassword System.getenv('RM_KEY_PASS')
            enableV1Signing true
            enableV2Signing true
            enableV3Signing true
        }
    }`);
  g = g.replace(/release\s*\{\s*minifyEnabled false/, `release {
            signingConfig signingConfigs.release
            minifyEnabled false`);
}
fs.writeFileSync(gradle, g);
// keep the screen on while the app is open
const act = path.join(root, 'app', 'src', 'main', 'java', 'com', 'kawaikiro', 'rhythmmaker', 'MainActivity.java');
fs.writeFileSync(act, `package com.kawaikiro.rhythmmaker;

import android.os.Bundle;
import android.view.WindowManager;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    }
}
`);
// portrait lock (vertical gear)
const man = path.join(root, 'app', 'src', 'main', 'AndroidManifest.xml');
let m = fs.readFileSync(man, 'utf8');
if (!m.includes('screenOrientation')) m = m.replace('android:name=".MainActivity"', 'android:name=".MainActivity"\n            android:screenOrientation="portrait"');
fs.writeFileSync(man, m);
console.log('android patched', pkg.version);
