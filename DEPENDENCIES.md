# World dependency

`dependencies.json` is the authoritative World pin. To update World, change only its `world` value, run `node scripts/world-pin.mjs --write`, review the generated URL changes, and commit them together with the manifest. CI runs `--check` before checkout and reads the checkout SHA from the manifest. Do not hand-edit generated URLs. Existing Engine pins and historical research assets are unchanged. Browser URLs remain static for Worker and cross-repository module compatibility.

## Main-only workflow

All product changes are integrated on `main`, without creating backup or preparation branches. The pin generator covers all product JS, MJS, HTML and CSS, including unreferenced modules. Run the independent tracked-file audit, syntax tests and existing editor integration checks before validating Actions and Pages. The World reference used by the application must exactly match `dependencies.json`; the pinned World checkout is used by CI.
