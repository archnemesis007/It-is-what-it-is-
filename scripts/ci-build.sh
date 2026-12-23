#!/usr/bin/env bash
# Builds TouchGrass on GitHub Actions:
#   out/TouchGrass-<version>.apk   the app, signed with your key when SIGNING_PASSWORD is set
#   out/smoke/{old,new}.apk        two test builds for scripts/smoke-test.sh
# The signing key is signing/touchgrass.p12, locked with the SIGNING_PASSWORD secret.
# The first build that has the password creates it and commits it to the branch.
set -euo pipefail
cd "$(dirname "$0")/.."

# Android installs an update only if its version code is higher: seconds since 2026-01-01.
VERSION_CODE=$(( $(date +%s) - 1767225600 ))
VERSION_NAME="0.1.${GITHUB_RUN_NUMBER:-0}"
if (( ${GITHUB_RUN_ATTEMPT:-1} > 1 )); then VERSION_NAME="$VERSION_NAME-$GITHUB_RUN_ATTEMPT"; fi
export VERSION_CODE VERSION_NAME

work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

# Shows an error on the run's page and stops
fail() {
    echo "::error title=$1::$2"
    exit 1
}

# Writes a new signing key to $1, locked with $SIGNING_PASSWORD, and its certificate to $work/cert.pem
new_key() {
    openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:P-256 -sha256 -days 10957 -nodes \
        -subj /CN=TouchGrass -keyout "$work/key.pem" -out "$work/cert.pem" 2>/dev/null
    openssl pkcs12 -export -inkey "$work/key.pem" -in "$work/cert.pem" -name touchgrass \
        -iter 600000 -passout env:SIGNING_PASSWORD -out "$1"
    rm "$work/key.pem"
}

key=signing/touchgrass.p12
key_cert=scripts/signing-cert.sha256 # SHA-256 of the key's certificate
SIGNING_PASSWORD=$(printf '%s' "${SIGNING_PASSWORD:-}" | tr -d '[:space:]')
export SIGNING_PASSWORD

if [[ -n $SIGNING_PASSWORD ]]; then
    # The locked key is public, so the password is what protects it
    if (( ${#SIGNING_PASSWORD} < 20 )) || LC_ALL=C grep -q '[^!-~]' <<< "$SIGNING_PASSWORD"; then
        fail "Password not usable" "SIGNING_PASSWORD needs at least 20 characters: English letters, numbers or symbols (spaces don't count). Change the secret, then re-run."
    fi
    # A newer commit may have the key, e.g. when re-running an older build
    if [[ ! -f $key && -n ${GITHUB_ACTIONS:-} ]]; then
        git fetch -q --depth 1 origin "$GITHUB_REF_NAME"
        if git cat-file -e "FETCH_HEAD:$key" 2>/dev/null; then
            git checkout -q FETCH_HEAD -- "$key" "$key_cert"
        fi
    fi
    if [[ ! -f $key ]]; then
        [[ ! -f $key_cert ]] || fail "Signing key missing" \
            "$key was deleted. Restore it from the repo history: a new key could not update the installed app."
        mkdir -p signing
        new_key "$key"
        openssl x509 -in "$work/cert.pem" -outform DER | sha256sum | cut -d' ' -f1 > "$key_cert"
        if [[ -n ${GITHUB_ACTIONS:-} ]]; then
            git add "$key" "$key_cert"
            git -c user.name='github-actions[bot]' -c user.email='41898282+github-actions[bot]@users.noreply.github.com' \
                commit -qm "Add TouchGrass's signing key, locked with SIGNING_PASSWORD"
            # Saved before building: without it, no later version could update this one
            git push -q origin "HEAD:$GITHUB_REF_NAME" \
                || fail "Couldn't save the signing key" "The branch changed during the build. Re-run the newest build."
        fi
    elif ! openssl pkcs12 -in "$key" -passin env:SIGNING_PASSWORD -noout 2>/dev/null; then
        fail "Wrong password" "SIGNING_PASSWORD does not open $key. Set it to the password you used the first time."
    fi
    publish=true
else
    echo "::warning title=Not published::There is no SIGNING_PASSWORD secret yet, so this build is only tested. Add it (see docs/stage-1.md), then re-run."
    # A throwaway key made the same way, so every build checks that the format works
    SIGNING_PASSWORD=$(openssl rand -hex 16)
    export SIGNING_PASSWORD
    key="$work/key.p12"
    new_key "$key"
    publish=false
fi
SIGNING_KEYSTORE=$(realpath "$key") # Gradle resolves relative paths from app/
export SIGNING_KEYSTORE

# Puts errors in GitHub's annotations, so they show on the run's page
report() {
    local lines
    lines=$(grep -E -A4 'error:|^e: |What went wrong|FAILURE:|Caused by:' "$2" | head -60 || true)
    lines=${lines:-$(tail -40 "$2")}
    lines=${lines//'%'/'%25'}
    lines=${lines//$'\r'/}
    lines=${lines//$'\n'/'%0A'}
    echo "::error title=$1::$lines"
}

gradle() {
    if ! ./gradlew --no-daemon --console=plain "$@" 2>&1 | tee "$work/gradle.log"; then
        report "Build failed" "$work/gradle.log"
        exit 1
    fi
}

mkdir -p out/smoke
gradle assembleRelease assembleSmoke
apk="out/TouchGrass-$VERSION_NAME.apk"
cp app/build/outputs/apk/release/app-release.apk "$apk"
cp app/build/outputs/apk/smoke/app-smoke.apk out/smoke/old.apk
VERSION_CODE=$((VERSION_CODE + 1)) VERSION_NAME="$VERSION_NAME-next" gradle assembleSmoke
cp app/build/outputs/apk/smoke/app-smoke.apk out/smoke/new.apk
printf 'VERSION_CODE=%s\nVERSION_NAME=%s\n' "$VERSION_CODE" "$VERSION_NAME" > out/build.env

apksigner=$(find "$ANDROID_HOME/build-tools" -name apksigner | sort -V | tail -1)
cert=$("$apksigner" verify --print-certs "$apk" | grep -m1 'SHA-256 digest' | awk '{print $NF}')
echo "Signed with certificate $cert"
if $publish; then
    # An update signed with any other key could not be installed over the app
    [[ $cert == "$(cat "$key_cert")" ]] \
        || fail "Wrong signing key" "The app was signed with certificate $cert, not TouchGrass's. Nothing was published."
    echo "publish=true" >> "${GITHUB_OUTPUT:-/dev/null}"
fi
