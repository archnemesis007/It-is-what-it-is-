#!/usr/bin/env python3
"""Offline preflight for the copied tree.

Runs the checks that do not need a Rust toolchain or a display: catalog
consistency (the same assertions as `catalogs_match_and_have_icons` in
src/linux_app.rs), embedded-resource paths used by `include_str!`/
`include_bytes!`, every `mod` declaration resolving to a real file, and the
paths the Cargo manifest points at.

    python3 scripts/preflight.py

Exit code 0 means every check passed. It is not a substitute for
`cargo build --bin quant-linux`.
"""

from __future__ import annotations

import json
import os
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
failures: list[str] = []
notes: list[str] = []


def check(name: str, problem: str | None) -> None:
    if problem:
        failures.append(f"{name}: {problem}")
        print(f"FAIL  {name} — {problem}")
    else:
        print(f"ok    {name}")


def catalogs() -> None:
    en_raw = json.loads((ROOT / "ui/en.json").read_text())
    cs_raw = json.loads((ROOT / "ui/cs.json").read_text())
    icons = json.loads((ROOT / "ui/icons.json").read_text())

    # `catalog()` drops entries flagged disabled; 108 entries - 5 disabled = 103.
    en = [t for t in en_raw if t.get("disabled") is not True]
    cs = [t for t in cs_raw if t.get("disabled") is not True]
    check("catalog/en parses", None)
    check("catalog/cs parses", None)
    check("catalog/103 tools", None if len(en) == 103 else f"en has {len(en)} enabled tools")
    check("catalog/cs 103 tools", None if len(cs) == 103 else f"cs has {len(cs)} enabled tools")

    dupes = {t["id"] for t in en if sum(1 for o in en if o["id"] == t["id"]) > 1}
    check("catalog/unique ids", None if not dupes else f"duplicates {sorted(dupes)}")

    by_id = {t["id"]: t for t in cs}
    missing = [t["id"] for t in en if t["id"] not in by_id]
    check("catalog/en→cs parity", None if not missing else f"missing in cs: {missing}")

    kind_mismatch = [
        t["id"] for t in en if t["id"] in by_id and t.get("type") != by_id[t["id"]].get("type")
    ]
    check("catalog/type parity", None if not kind_mismatch else f"type differs: {kind_mismatch}")

    no_icon = [t["id"] for t in en if t["id"] not in icons]
    check("catalog/every tool has an icon", None if not no_icon else f"no icon: {no_icon}")

    required = {"id", "title", "sub", "type", "tags", "group", "category"}
    incomplete = [t.get("id") for t in en if not required <= t.keys()]
    check("catalog/fields present", None if not incomplete else f"incomplete: {incomplete}")

    groups = sorted({t["group"] for t in en})
    notes.append(f"{len(en)} tools in groups {groups}; {len(icons)} icons")


def embedded() -> None:
    pattern = re.compile(r'include_(?:str|bytes)!\("([^"]+)"\)')
    missing: list[str] = []
    seen = 0
    for path in sorted(ROOT.glob("src/**/*.rs")):
        for target in pattern.findall(path.read_text(errors="replace")):
            seen += 1
            resolved = (path.parent / target).resolve()
            if not resolved.exists():
                missing.append(f"{path.relative_to(ROOT)} → {target}")
    check(f"resources/{seen} include_* targets exist", None if not missing else "; ".join(missing))


def modules() -> None:
    declared = re.compile(r'^(?:\s*#\[path = "([^"]+)"\]\s*\n)?\s*(?:pub(?:\([^)]*\))? )?mod ([a-z_0-9]+);', re.M)
    missing: list[str] = []
    count = 0
    for path in sorted(ROOT.glob("src/**/*.rs")):
        for explicit, name in declared.findall(path.read_text(errors="replace")):
            count += 1
            if explicit:
                candidates = [path.parent / explicit]
            else:
                # A submodule of `foo.rs` lives in `foo/`, a submodule of
                # `foo/mod.rs` lives next to it. Cover both layouts.
                base = path.with_suffix("")
                candidates = [
                    base / f"{name}.rs",
                    base / name / "mod.rs",
                    path.parent / f"{name}.rs",
                    path.parent / name / "mod.rs",
                ]
            if not any(c.exists() for c in candidates):
                missing.append(f"{path.relative_to(ROOT)} → mod {name}")
    check(f"modules/{count} mod declarations resolve", None if not missing else "; ".join(missing))


def manifest() -> None:
    text = (ROOT / "Cargo.toml").read_text()
    if 'edition = "2024"' in text:
        notes.append("edition 2024 — needs Rust 1.85 or newer")
    paths = re.findall(r'(?:path|build)\s*=\s*"([^"]+)"', text)
    missing = [p for p in paths if not (ROOT / p).exists()]
    check("manifest/path dependencies exist", None if not missing else f"missing {missing}")

    bins = re.findall(r'path\s*=\s*"(src/[^"]+\.rs)"', text)
    missing = [b for b in bins if not (ROOT / b).exists()]
    check("manifest/binaries exist", None if not missing else f"missing {missing}")

    check(
        "manifest/linux entry point",
        None if (ROOT / "src/linux_main.rs").exists() else "src/linux_main.rs missing",
    )
    lock = (ROOT / "Cargo.lock").read_text()
    crates = re.findall(r'^name = "([^"]+)"', lock, re.M)
    notes.append(f"Cargo.lock pins {len(crates)} packages")

    win_only = sorted(
        {
            m
            for m in re.findall(r'^mod ([a-z_0-9]+);', (ROOT / "src/main.rs").read_text(), re.M)
        }
    )
    linux_mods = sorted(
        {
            m
            for m in re.findall(
                r'mod ([a-z_0-9]+);', (ROOT / "src/linux_app.rs").read_text(), re.M
            )
        }
    )
    notes.append(
        f"quant-linux compiles src/linux_main.rs + src/linux_app.rs and {len(linux_mods)} "
        f"modules; the {len(win_only)} modules listed in src/main.rs are Windows-only"
    )


def main() -> int:
    if not (ROOT / "Cargo.toml").exists():
        print("Cargo.toml not found — run this from the copied tree")
        return 1
    catalogs()
    embedded()
    modules()
    manifest()
    print()
    for note in notes:
        print(f"note  {note}")
    print()
    if failures:
        print(f"{len(failures)} check(s) failed")
        return 1
    print("all offline checks passed (a real compile still needs cargo)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
