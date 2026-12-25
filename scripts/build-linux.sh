#!/usr/bin/env bash
# Build QUANT's Linux binary (quant-linux) from this tree.
#
#   ./scripts/build-linux.sh                 # release build + smoke test
#   ./scripts/build-linux.sh --deps          # install the apt build deps first
#   ./scripts/build-linux.sh --debug         # faster, unoptimised
#   ./scripts/build-linux.sh --test          # cargo test after the build
#   ./scripts/build-linux.sh --appimage      # also write dist/*.AppImage
#   ./scripts/build-linux.sh --deps --appimage
#
# Needs Rust 1.85+ (edition 2024). Everything else is reported, not assumed.
set -euo pipefail

root=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
cd "$root"

deps=0
profile=release
tests=0
appimage=0
for arg in "$@"; do
    case "$arg" in
        --deps) deps=1 ;;
        --debug) profile=debug ;;
        --release) profile=release ;;
        --test) tests=1 ;;
        --appimage) appimage=1 ;;
        -h | --help) sed -n '2,15p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
        *) echo "unknown option: $arg (try --help)" >&2; exit 2 ;;
    esac
done

say() { printf '\n\033[1m%s\033[0m\n' "$*"; }
warn() { printf '  ! %s\n' "$*"; }
ok() { printf '  ok %s\n' "$*"; }

# ---------------------------------------------------------------- build deps
# Debian/Ubuntu package names; the pkg-config names are what cargo actually needs.
apt_packages=(
    build-essential pkg-config libasound2-dev libxkbcommon-dev libxkbcommon-x11-dev
    libwayland-dev libx11-dev libxcursor-dev libxi-dev libgl1-mesa-dev libegl1-mesa-dev
)
pkg_config_modules=(alsa xkbcommon wayland-client x11 gl egl)

missing_pkgs=()
if command -v pkg-config >/dev/null; then
    for module in "${pkg_config_modules[@]}"; do
        pkg-config --exists "$module" || missing_pkgs+=("$module")
    done
else
    missing_pkgs=("pkg-config")
fi

if ((${#missing_pkgs[@]})); then
    warn "missing build libraries: ${missing_pkgs[*]}"
    if ((deps)); then
        say "Installing build dependencies (sudo apt-get)"
        sudo apt-get update
        sudo apt-get install -y --no-install-recommends "${apt_packages[@]}"
    else
        echo "  Re-run with --deps, or on Debian/Ubuntu:" >&2
        echo "    sudo apt-get install -y ${apt_packages[*]}" >&2
        exit 1
    fi
else
    ok "build libraries present (${pkg_config_modules[*]})"
fi

# ------------------------------------------------------------------- rustc
if ! command -v cargo >/dev/null; then
    cat >&2 <<'EOF'

  cargo is not installed. Either install Rust:
      curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh
      . "$HOME/.cargo/env"
  or build in a container instead:
      ./scripts/docker-build.sh
EOF
    exit 1
fi
rustc_version=$(rustc --version | awk '{print $2}')
minimum=$(printf '1.85.0\n%s\n' "$rustc_version" | sort -V | head -n 1)
if [[ "$minimum" != "1.85.0" ]]; then
    warn "rustc $rustc_version is older than 1.85 (Cargo.toml uses edition 2024)"
    echo "  rustup update stable" >&2
    exit 1
fi
ok "rustc $rustc_version, $(cargo --version | cut -d' ' -f2)"

# ------------------------------------------------------------ runtime tools
runtime_missing=()
for tool in ffmpeg ffprobe yt-dlp node; do
    command -v "$tool" >/dev/null || runtime_missing+=("$tool")
done
if ((${#runtime_missing[@]})); then
    warn "missing runtime tools: ${runtime_missing[*]} (the app starts without them, some tools will not work)"
else
    ok "runtime tools present (ffmpeg, ffprobe, yt-dlp, node)"
fi

# ------------------------------------------------------------------- build
# Always name the binary: a plain `cargo build` also tries the Windows app.
if [[ "$profile" == release ]]; then
    build_flags=(--release)
else
    build_flags=()
fi
say "Building quant-linux ($profile)"
cargo build --locked "${build_flags[@]}" --bin quant-linux

binary="target/$profile/quant-linux"
[[ -x "$binary" ]] || { echo "expected $binary" >&2; exit 1; }

# --------------------------------------------------------------- smoke test
say "Smoke test"
"$binary" --version
tools_listed=$("$binary" --list-tools | wc -l)
ok "--list-tools printed $tools_listed lines"
[[ "$tools_listed" -ge 103 ]] || warn "expected at least 103 tools"
ok "binary: $(realpath "$binary") ($(du -h "$binary" | cut -f1))"

if ((tests)); then
    say "Tests"
    cargo test --locked --lib -- --skip tests::pictures
    cargo test --locked --bin quant-linux
fi

# ---------------------------------------------------------------- appimage
if ((appimage)); then
    say "AppImage"
    if [[ -z "${LINUXDEPLOY:-}" ]] && ! command -v linuxdeploy >/dev/null; then
        cat >&2 <<'EOF'
  linuxdeploy not found. Get it from
      https://github.com/linuxdeploy/linuxdeploy/releases
  then:  LINUXDEPLOY=/path/to/linuxdeploy ./scripts/build-linux.sh --appimage
EOF
        exit 1
    fi
    packaging/linux/build-appimage.sh
fi

say "Done"
echo "  run: ./$binary"
echo "  the app also accepts --version and --list-tools for headless checks"
