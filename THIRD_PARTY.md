# Eteru-ThreeJS-VFX · Third-party components

The original Eteru-ThreeJS-VFX code uses the [Apache License 2.0](LICENSE).
The following components retain their own licenses. The distribution
includes their credits in [NOTICE](NOTICE).

## Code and assets distributed with the editor

| Component | Version | Source distribution | License |
| --- | --- | --- | --- |
| [Three.js](https://github.com/mrdoob/three.js/tree/r180) | 0.180.0 | `vendor/three.module.min.js`, `vendor/three.core.min.js` | [MIT](vendor/three.LICENSE.txt) |
| [OrbitControls](https://github.com/mrdoob/three.js/blob/r180/examples/jsm/controls/OrbitControls.js) | 0.180.0 | `vendor/OrbitControls.js` | [MIT](vendor/three.LICENSE.txt) |
| [Bree Serif](https://github.com/google/fonts/tree/main/ofl/breeserif) | 1.002 | `vendor/bree-serif-latin-400-normal.woff2`, `vendor/bree-serif-latin-ext-400-normal.woff2` | [SIL OFL 1.1](vendor/bree-serif.LICENSE.txt) |
| [Nunito](https://github.com/google/fonts/tree/main/ofl/nunito) | 3.602 | `vendor/nunito-latin-wght-normal.woff2`, `vendor/nunito-latin-ext-wght-normal.woff2` | [SIL OFL 1.1](vendor/nunito.LICENSE.txt) |

The JavaScript files above match the corresponding files from the pinned
`three` package. The standalone build links the npm distribution's
`three.core.js` and `three.module.js` with the local OrbitControls module.
It embeds the four font files as data URLs. The font versions and
copyright lines in NOTICE come from the embedded name tables of both
Latin and Latin Extended subsets. The two vendor OFL files also carry a
generic Google Inc. header. Keep the specific credits with those texts.
The Bree Serif metadata names “Bree” and “Bree Serif” as reserved names.

The four WOFF2 assets are byte-identical to the files distributed in
`@fontsource/bree-serif@5.2.6` and `@fontsource-variable/nunito@5.2.6`.
No edits were made to these font binaries.

The WebP data in `src/ui/impactFrames.js`, `src/ui/frames.js`, `src/ui/featured.js`, `src/ui/previews.js` and
`src/engine/flat/plates.js` was rendered from the procedural
effects, terrain and portal shaders in the project.

Impact and flight noises are synthesized from filtered noise by the project code. No recorded audio or third-party soundtrack is embedded.

## What each export contains

- **Source ZIP.** The modular project includes the vendor files above,
  LICENSE, NOTICE and this inventory. The ZIP saved from the editor also
  includes the selected project as `project.json`.
- **Offline HTML.** The file embeds the editor, the source ZIP and a
  renderer template. Its text block with ID `licenses` contains LICENSE,
  NOTICE, this inventory and all three vendor license texts.
- **Effect module.** The generated `.mjs` contains Eteru-ThreeJS-VFX rendering code
  and the selected settings. It imports `three` externally. Its header
  carries the Apache license, Eteru-ThreeJS-VFX notice and Three.js credit and
  license. The module omits the editor, OrbitControls and fonts.
- **Media and data.** PNG frames, sheets, WebM recordings and JSON
  settings are separate outputs. This code license does not establish
  ownership of user-provided material or grant rights in third-party
  names or designs.

## Development dependencies

`npm ci` installs the versions recorded in [package-lock.json](package-lock.json).
The build and test toolchain stays outside the shipped browser code.
The ZIP contains dependency declarations and excludes `node_modules`.

| Tool | Version | Purpose | Package license |
| --- | --- | --- | --- |
| [esbuild](https://github.com/evanw/esbuild) | 0.25.10 | Bundling HTML and effect modules, development exports and tests | MIT |
| [linkedom](https://github.com/WebReflection/linkedom) | 0.18.12 | DOM simulation in UI tests | ISC |

The lockfile lists platform-specific `@esbuild/*` packages under MIT.
The other development dependencies have the following declared licenses.

| License | Packages |
| --- | --- |
| BSD-2-Clause | css-select, css-what, domelementtype, domhandler, domutils, entities (4.x and 7.x), nth-check |
| ISC | boolbase, uhyphen |
| MIT | cssom, dom-serializer, html-escaper, htmlparser2 |

Node.js and npm are supplied by the developer's environment. Anyone
redistributing installed tools or platform binaries should review the
licenses and notices in those distributions separately.

## Review scope

This inventory covers the release's bundled JavaScript, vendored fonts,
dependency declarations and generated archive contents. It does not
establish the chain of title for individual contributions or verify
permissions for later modifications. Before publishing, confirm the
authority to license each contribution and the provenance of any added
assets. For modified fonts and subsets, verify the provenance of the files
and check the OFL conditions on reserved names.
