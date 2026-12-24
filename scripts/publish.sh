#!/usr/bin/env bash
# Publishes the APK from ci-build.sh as a GitHub release. version.json is optional
# metadata for people who want it; TouchGrass does not download updates itself.
set -euo pipefail
cd "$(dirname "$0")/.."
source out/build.env

tag="build-$VERSION_CODE"
apk="out/TouchGrass-$VERSION_NAME.apk"
url="https://github.com/$GITHUB_REPOSITORY/releases/download/$tag/$(basename "$apk")"
printf '{"versionCode": %s, "versionName": "%s", "apk": "%s", "sha256": "%s"}\n' \
    "$VERSION_CODE" "$VERSION_NAME" "$url" "$(sha256sum "$apk" | cut -d' ' -f1)" > out/version.json

gh release create "$tag" "$apk" out/version.json \
    --repo "$GITHUB_REPOSITORY" --target "$GITHUB_SHA" --latest \
    --title "TouchGrass $VERSION_NAME" \
    --notes "Built from $GITHUB_SHA on $GITHUB_REF_NAME."
echo "::notice title=Published::TouchGrass $VERSION_NAME is at https://github.com/$GITHUB_REPOSITORY/releases/tag/$tag"
