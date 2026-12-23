#!/usr/bin/env bash
# This repo is public. Real board data (models, KiCad files, netlists, traces,
# footprints) must only ever reach the browser through the authenticated fetch.
# Fails the build if any of it is committed here.
set -euo pipefail
cd "$(dirname "$0")/.."
bad=$(git ls-files | grep -Ei '\.(glb|gltf|step|stp|wrl|kicad_[a-z]+|net\.xml)$|(^|/)(gerber|jlcpcb)' || true)
if [ -n "$bad" ]; then echo "design files must not be in the public repo:"; echo "$bad"; exit 1; fi
rev=$(python3 -c "import json;print(json.load(open('public/sample/board/meta.json'))['revision'])")
[ "$rev" = "R0" ] || { echo "public/sample/board must stay placeholder data (revision R0), found $rev"; exit 1; }
echo "public repo check: ok"
