#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
(cd assets; sha256sum -c ../RC13-SHA256.txt)
node --check src/auth.mjs
node --check src/worker.mjs
node --check src/ui.mjs
node --input-type=module -e 'import {portalScript,appShield} from "./src/ui.mjs"; import {writeFileSync,mkdtempSync,rmSync} from "node:fs"; import {tmpdir} from "node:os"; import {join} from "node:path";import {execFileSync} from "node:child_process";const d=mkdtempSync(join(tmpdir(),"hap-"));try{for(const [n,s] of [["portal",portalScript],["shield",appShield]]){const f=join(d,n+".js");writeFileSync(f,s);execFileSync("node",["--check",f],{stdio:"inherit"});}}finally{rmSync(d,{recursive:true,force:true});}'
python tools/build-private-map.py
python tools/integrate-recorder.py
python tests/mvr-integration.py
python tools/check-deploy-config.py --example
python tests/deploy-config-test.py
python tests/check-private.py
node tests/security.test.mjs
node tests/auth-upgrade.test.mjs
node tests/recovery-key.test.mjs
node tests/map-bridge.test.cjs
node tests/home.test.cjs
node tests/refresh.test.cjs
node tests/map-affiliation.test.cjs
node tests/map-intel.test.cjs
node tests/map-touch.test.cjs
node tests/map-performance.test.cjs
node tests/mvr-effects.test.cjs
node tests/mvr-project.test.cjs
node tests/mvr-multitrack.test.cjs
node tests/mvr-long-recording.test.cjs
node --check tampermonkey/HAP_Tactical_Suite_RC14_Private_Launcher.user.js
python tests/backup-test.py
python tests/restore-test.py
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
cp assets/index.html "$tmp/index.html"
cp backup/Tampermonkey_RC13.txt "$tmp/Tampermonkey.txt"
(cd "$tmp"; python "$OLDPWD/tests/check-html.py")
node tests/strategy-test.js assets/index.html
node tests/strategy-test.js assets/private.html
