#!/usr/bin/env bash
# Builds the app, unsigned, into unsigned/: the new version, and an older one with the same contents that
# the update test falls back on when nothing has been published yet.
set -euo pipefail
cd "$(dirname "$0")/../.."

VERSION_NAME="$(node -p "require('./package.json').version.split('.').slice(0, 2).join('.')").$GITHUB_RUN_NUMBER"
if ((${GITHUB_RUN_ATTEMPT:-1} > 1)); then VERSION_NAME="$VERSION_NAME-$GITHUB_RUN_ATTEMPT"; fi
# Seconds since 2026 began, so it always goes up, even if this workflow is renamed or starts counting again.
now=$(($(date +%s) - 1767225600))

npm run build
npx cap sync android

mkdir -p unsigned
log=$(mktemp)
assemble() {
  if ! (cd android && VERSION_CODE=$1 VERSION_NAME=$2 ./gradlew --no-daemon --console=plain assembleRelease) 2>&1 | tee "$log"; then
    # Shown on the run's page.
    lines=$(grep -E -A6 'error:|What went wrong|Caused by:|ERROR:|Missing class' "$log" | head -60 || true)
    lines=${lines:-$(tail -40 "$log")}
    lines=${lines//'%'/'%25'}
    lines=${lines//$'\r'/}
    echo "::error title=Build failed::${lines//$'\n'/'%0A'}"
    exit 1
  fi
  cp android/app/build/outputs/apk/release/app-release-unsigned.apk "unsigned/$3"
}
assemble $((now - 1)) "$VERSION_NAME-older" older.apk
assemble "$now" "$VERSION_NAME" "Seamless-$VERSION_NAME.apk"

# The promise that photos never leave the phone rests on this.
tools=$(find "$ANDROID_HOME/build-tools" -mindepth 1 -maxdepth 1 | sort -V | tail -1)
"$tools/aapt2" dump permissions "unsigned/Seamless-$VERSION_NAME.apk"
if "$tools/aapt2" dump permissions "unsigned/Seamless-$VERSION_NAME.apk" | grep -qE 'permission\.(INTERNET|ACCESS_NETWORK_STATE|ACCESS_WIFI_STATE|CHANGE_NETWORK_STATE|CHANGE_WIFI_STATE|CHANGE_WIFI_MULTICAST_STATE)'; then
  echo '::error title=Network permission::A library added a network permission. Remove it: seamless works fully offline and must never reach a network.'
  exit 1
fi
echo "version=$VERSION_NAME" >>"$GITHUB_OUTPUT"
