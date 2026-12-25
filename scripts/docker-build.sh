#!/usr/bin/env bash
# Build quant-linux in Docker and copy the binary out to dist/.
#   ./scripts/docker-build.sh          # build, then dist/quant-linux
#   ./scripts/docker-build.sh --shell  # shell inside the build image
set -euo pipefail

root=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
cd "$root"

command -v docker >/dev/null || { echo "docker is not installed" >&2; exit 1; }

tag=quant-linux-build:local
echo "Building image $tag (first run downloads the Rust base image)"
docker build -f Dockerfile.linux -t "$tag" .

if [[ "${1:-}" == "--shell" ]]; then
    exec docker run --rm -it -v "$root:/src" "$tag" bash
fi

mkdir -p dist
id=$(docker create "$tag")
trap 'docker rm -f "$id" >/dev/null 2>&1 || true' EXIT
docker cp "$id:/src/target/release/quant-linux" dist/quant-linux
docker cp "$id:/list-tools.txt" dist/list-tools.txt
chmod +x dist/quant-linux
echo "dist/quant-linux ($(du -h dist/quant-linux | cut -f1))"
echo "dist/list-tools.txt: $(wc -l < dist/list-tools.txt) tools"
echo
echo "The container has no display or audio server, so run it on the host:"
echo "  ./dist/quant-linux --version"
