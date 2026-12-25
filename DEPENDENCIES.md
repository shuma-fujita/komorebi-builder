# World dependency

`dependencies.json` is the authoritative World pin. To update World, change only its `world` value, run `node scripts/world-pin.mjs --write`, review the generated URL changes, and commit them together with the manifest. CI runs `--check` before checkout and reads the checkout SHA from the manifest. Do not hand-edit generated URLs. Existing Engine pins and historical research assets are unchanged. Browser URLs remain static for Worker and cross-repository module compatibility.
