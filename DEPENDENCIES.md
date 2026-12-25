# World dependency

`dependencies.json` is the authoritative World pin. To update World, change only its `world` value, run `node scripts/world-pin.mjs --write`, review the generated URL changes, and commit them together with the manifest. CI runs `--check` before checkout and reads the checkout SHA from the manifest. Do not hand-edit generated URLs. Existing Engine pins and historical research assets are unchanged. Browser URLs remain static for Worker and cross-repository module compatibility.

## Remote update path

Create a temporary `world-pin-update/<name>` branch from main, change only `dependencies.json` there, and let the Prepare World pin update workflow generate and commit references on that branch. Inspect its result and generated diff before integrating into main; it never pushes main. The main CI remains authoritative for integration and deployment. `node scripts/test-world-pin.mjs` tests a fake pin in a disposable copy without contacting World or changing the checkout.

The generator covers all product JS, MJS, HTML and CSS, including unreferenced modules. An independent git-tracked-file audit and the existing tap/logo wiring test gate preparation before the generated commit. Remote preparation requires a real World SHA; fake pins are tested only in disposable local copies.
