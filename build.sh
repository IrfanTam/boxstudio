#!/bin/sh
set -e
rm -rf app && mkdir -p app
npx esbuild src/ui.js --bundle --minify --format=iife --loader:.wasm=binary --loader:.png=dataurl --define:import.meta.url='"file:///x"' --external:module --external:node:* --outfile=app/bundle.js --log-level=warning
cp src/index.html main.cjs app/
printf '{"name":"boxstudio","productName":"BoxStudio","version":"1.3.0","description":"Desain kardus, hard case, dan casing","author":"PT Visi Rekayasa Nusantara","main":"main.cjs"}' > app/package.json
