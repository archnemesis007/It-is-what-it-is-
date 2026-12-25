# Linux build helpers for the QUANT copy in this repository.
# Run `make help` for the list.

SHELL := /usr/bin/env bash
BIN := target/release/quant-linux

.PHONY: help preflight deps build debug run test appimage docker preflight-json clean

help:
	@echo "make deps        install Debian/Ubuntu build dependencies (needs sudo)"
	@echo "make preflight   offline checks: catalogs, icons, resources, mod declarations"
	@echo "make build       release build of quant-linux + smoke test"
	@echo "make debug       unoptimised build"
	@echo "make run         build and start the app (needs a desktop session)"
	@echo "make test        cargo test (lib + linux bin)"
	@echo "make appimage    build a release AppImage into dist/ (needs linuxdeploy)"
	@echo "make docker      build in a container, copy binary to dist/quant-linux"
	@echo "make clean       cargo clean and remove dist/"

preflight:
	python3 scripts/preflight.py

deps:
	./scripts/build-linux.sh --deps

build:
	./scripts/build-linux.sh

debug:
	./scripts/build-linux.sh --debug

run: build
	./$(BIN)

test:
	cargo test --locked --lib -- --skip tests::pictures
	cargo test --locked --bin quant-linux

appimage:
	./scripts/build-linux.sh --appimage

docker:
	./scripts/docker-build.sh

clean:
	cargo clean || true
	rm -rf dist
