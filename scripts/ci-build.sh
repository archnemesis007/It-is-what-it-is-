#!/usr/bin/env bash
# Builds TouchGrass on GitHub Actions:
#   out/TouchGrass-<version>.apk   the app, signed with your key when the secrets are set
#   out/smoke/{old,new}.apk        two test builds for scripts/smoke-test.sh
set -euo pipefail
cd "$(dirname "$0")/.."

# Android installs an update only if its version code is higher: seconds since 2026-01-01.
VERSION_CODE=$(( $(date +%s) - 1767225600 ))
VERSION_NAME="0.1.${GITHUB_RUN_NUMBER:-0}"
if (( ${GITHUB_RUN_ATTEMPT:-1} > 1 )); then VERSION_NAME="$VERSION_NAME-$GITHUB_RUN_ATTEMPT"; fi
export VERSION_CODE VERSION_NAME

work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

if [[ -n "${SIGNING_KEY:-}" && -n "${SIGNING_PASSWORD:-}" ]]; then
    printf '%s' "$SIGNING_KEY" | tr -d ' \r\n' | base64 -d > "$work/key.p12"
    SIGNING_PASSWORD=$(printf '%s' "$SIGNING_PASSWORD" | tr -d ' \r\n')
    publish=true
else
    echo "::warning title=Not published::The signing secrets are missing, so this build is only tested. Add SIGNING_KEY and SIGNING_PASSWORD (see docs/stage-1.md), then re-run."
    SIGNING_PASSWORD=$(openssl rand -hex 16)
    export SIGNING_PASSWORD
    openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:P-256 -sha256 -days 2 -nodes \
        -subj /CN=Throwaway -keyout "$work/key.pem" -out "$work/cert.pem" 2>/dev/null
    openssl pkcs12 -export -inkey "$work/key.pem" -in "$work/cert.pem" -name touchgrass \
        -out "$work/key.p12" -passout env:SIGNING_PASSWORD
    publish=false
fi
export SIGNING_PASSWORD
export SIGNING_KEYSTORE="$work/key.p12"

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
    if [[ $cert != "$(cat scripts/signing-cert.sha256)" ]]; then
        echo "::error title=Wrong signing key::SIGNING_KEY is not TouchGrass's key (certificate $cert). Nothing was published."
        exit 1
    fi
    echo "publish=true" >> "${GITHUB_OUTPUT:-/dev/null}"
fi
