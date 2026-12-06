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

# CSS: estilos de página, globais, componentes e Home, pela ordem da cascata.
cat css/src/1*.css css/src/2*.css css/v05-booking.css css/v6.css css/v7.css css/v8.css css/v9.css css/v10.css css/v11.css css/v12.css css/src/4*.css \
  | tr '\n' ' ' | sed 's#/\*[^*]*\*\+\([^/*][^*]*\*\+\)*/##g; s/  */ /g' > dist/site.css

wc -c dist/cmd.js dist/site.css
