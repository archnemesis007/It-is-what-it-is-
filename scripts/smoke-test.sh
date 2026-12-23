#!/usr/bin/env bash
# Runs on GitHub Actions with an Android emulator running (see build.yml).
# Builds a tiny app for TouchGrass to clone and freeze, then runs smoke_test.py.
set -euo pipefail
cd "$(dirname "$0")/.."

tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
tools=$(find "$ANDROID_HOME/build-tools" -mindepth 1 -maxdepth 1 | sort -V | tail -1)
platform=$(find "$ANDROID_HOME/platforms" -mindepth 1 -maxdepth 1 -name 'android-*' | sort -V | tail -1)

# "Canary" has no code of its own: its only screen is Android's plain Activity class
cat > "$tmp/AndroidManifest.xml" <<'EOF'
<manifest xmlns:android="http://schemas.android.com/apk/res/android"
    package="io.github.archnemesis007.canary">
    <application android:label="Canary" android:hasCode="false">
        <activity android:name="android.app.Activity" android:exported="true">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>
    </application>
</manifest>
EOF
"$tools/aapt2" link --manifest "$tmp/AndroidManifest.xml" -I "$platform/android.jar" \
    --min-sdk-version 24 --target-sdk-version 35 --version-code 1 --version-name 1 -o "$tmp/unaligned.apk"
"$tools/zipalign" -f -p 4 "$tmp/unaligned.apk" "$tmp/aligned.apk"
openssl req -x509 -newkey rsa:2048 -nodes -days 2 -subj /CN=Canary -keyout "$tmp/key.pem" -out "$tmp/cert.pem" 2>/dev/null
openssl pkcs8 -topk8 -nocrypt -outform DER -in "$tmp/key.pem" -out "$tmp/key.pk8"
"$tools/apksigner" sign --key "$tmp/key.pk8" --cert "$tmp/cert.pem" --out "$tmp/canary.apk" "$tmp/aligned.apk"

python3 scripts/smoke_test.py "$tmp/canary.apk"
