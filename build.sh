#!/usr/bin/env bash
# Gera os ficheiros servidos pelo jsDelivr:
#   dist/cmd.js   todo o JavaScript do site (src/main.js e módulos), minificado
#   dist/site.css todo o CSS do site
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p dist

npx --yes esbuild@0.28.2 src/main.js \
  --bundle --minify --format=iife --target=es2019 \
  --legal-comments=none --log-level=warning \
  --outfile=dist/cmd.js

node -e "new Function(require('fs').readFileSync('dist/cmd.js','utf8'));console.log('cmd.js: sintaxe ok')"

# CSS: uma só folha (css/site.css), minificada.
npx --yes lightningcss-cli@1 --minify --targets ">= 0.5%, not dead" css/site.css -o dist/site.css

wc -c dist/cmd.js dist/site.css
