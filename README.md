# GeoFill

Compare country areas by pouring water from one silhouette into another. Start with the Philippines and Mongolia, swap them to see the overflow, or use the plus button to combine sources. When multiple sources are selected, swap exchanges the first source with the destination.

## Run locally

Use Node.js 22.12 or later. No dependency installation, database or access token is needed.

- `npm start` serves only the public directory at http://127.0.0.1:5173.
- `npm run build` creates the self-contained dist/GeoFill.html. Open that file directly to use the app offline.
- `npm test` checks all geometries, area math, and the bundled UI with browser test doubles.

Use Map to pan, zoom, inspect areas, and select countries. The pick mode button switches between selecting a source and a destination. Search using the country selectors in either view. Challenges offers a percentage guess and a multi-country fill target. Share exports a PNG or copies the result. HTTP comparison URLs require the recipient to have access to the same server.

## Interpreting the water

The numerical comparison uses the area table. Close-ups use a Lambert azimuthal equal-area projection, fit independently so small countries remain visible. The map uses a cylindrical equal-area projection. A vertical scan across each projected outline estimates the area beneath a moving wave, then a binary search sets the level. Very small differences can be smaller than a screen pixel. Refer to the counter for those.

Up to ten destinations appear individually. Larger pours use a counted stack plus the partial destination. In map mode the destination saturates at 100% and the counter records the overflow.

See [SOURCES.md](SOURCES.md) for data attribution and limitations. The offline builder combines the modules in dependency order. Update its module list when adding a new module.

## Browser checks

Check narrow phones and wide screens, touch drag and zoom buttons, reduced motion, keyboard search, playback scrubbing, and PNG downloads. Verify that the first pour reaches 19.18%, the reverse has five complete silhouettes and a sixth at 21.37%, and Russia into Vatican City uses a multiplier.
