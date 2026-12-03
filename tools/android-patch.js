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
// fixed debug signing key so new APKs install over older ones
fs.copyFileSync(path.join(__dirname, '..', 'android-res', 'debug.keystore'), path.join(root, 'app', 'debug.keystore'));
if (!g.includes("storeFile file('debug.keystore')")) g = g.replace(/android\s*\{/, `android {
    signingConfigs {
        debug {
            storeFile file('debug.keystore')
            storePassword 'android'
            keyAlias 'androiddebugkey'
            keyPassword 'android'
        }
    }`);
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
