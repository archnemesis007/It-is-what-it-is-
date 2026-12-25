#!/usr/bin/env bash
# Signs every APK in unsigned/ into signed/. Runs on GitHub, in a job that runs nobody else's code, so that
# only this script and Android's own tools ever see the key.
set -euo pipefail

fail() {
  echo "::error title=$1::$2"
  exit 1
}

work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
certificate=android/signing-certificate.crt

# The certificate is public: every APK contains it. It is kept because Android wants the very same one in
# each update. The branch may have gained it since this run started.
git fetch -q --depth 1 origin "$GITHUB_REF_NAME"
git cat-file -e "FETCH_HEAD:$certificate" 2>/dev/null && git checkout -q FETCH_HEAD -- "$certificate"

if [[ -f $certificate ]]; then
  cp "$certificate" "$work/certificate.crt"
  node scripts/android/key.mjs "$work"
else
  # A second certificate would cut everyone off from updates.
  if gh release list --limit 200 --json tagName --jq '.[].tagName' | grep -Eq '^(carousel-studio|seamless)-'; then
    fail "Certificate missing" "$certificate was deleted. Restore it from the history of this repository."
  fi
  node scripts/android/key.mjs "$work"
  openssl req -x509 -new -key "$work/key.pem" -sha256 -days 10957 -subj '/CN=seamless' \
    -out "$work/certificate.crt"
  cp "$work/certificate.crt" "$certificate"
  git add "$certificate"
  git -c user.name='github-actions[bot]' \
    -c user.email='41898282+github-actions[bot]@users.noreply.github.com' \
    commit -qm 'Add the public certificate of the Android app'
  # Saved before anything is published: without it, no later version could update this one.
  git push -q origin "HEAD:$GITHUB_REF_NAME" ||
    fail "Certificate not saved" "The branch changed during the build. Run the newest build again."
fi

tools=$(find "$ANDROID_HOME/build-tools" -mindepth 1 -maxdepth 1 | sort -V | tail -1)
openssl pkcs8 -topk8 -nocrypt -in "$work/key.pem" -outform DER -out "$work/key.pk8"
expected=$(openssl x509 -in "$work/certificate.crt" -outform DER | sha256sum | cut -d' ' -f1)
mkdir -p signed
for apk in unsigned/*.apk; do
  signed="signed/$(basename "$apk")"
  "$tools/zipalign" -P 16 -f 4 "$apk" "$work/aligned.apk"
  "$tools/apksigner" sign --key "$work/key.pk8" --cert "$work/certificate.crt" \
    --v4-signing-enabled false --out "$signed" "$work/aligned.apk"
  "$tools/apksigner" verify --print-certs "$signed" | grep -q "$expected" ||
    fail "Wrong signature" "$signed was not signed with the app's certificate."
done
echo "Signed with certificate $expected"
