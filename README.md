# GeoFill

A Next.js 16 and React 19 atlas for comparing country areas by pouring one into another. The map opens on the Philippines and Mongolia. Pick countries on the map, search by name or country code, or use Combine to add sources.

![Map layer showing the Philippines filling southern Mongolia](docs/atlas.png)

## Run locally

Use Node.js 22.12 or newer. Install locked packages with `npm ci` on a new checkout. This workspace already has the dependencies installed.

- `npm run dev` starts Next.js on [localhost:3000](http://localhost:3000).
- `npm test` checks geometry, search, map fitting, hit detection, selection rules and changes in rendered liquid area.
- `npm run build` compiles the production app. Run `npm start` to serve that build locally.
- `node scripts/preview.mjs` regenerates the map illustration above with the same projection and drawing functions as the app. It excludes the React interface.

No tokens or external map server are needed. All terrain, flags and boundary data are local.

## Interaction

- Pan by dragging and zoom by scrolling or pinching. Fit restores the selected pair. The globe button fits the world.
- Click a country to use it as a source or destination or add it to a mixture. Swap exchanges the first source with the destination. Choose total or land area and use the playback controls to replay, pause or scrub.
- Compare shows separate silhouettes sized for readability. The map stays full when a destination overflows. Compare draws up to ten copies individually and groups larger numbers with a multiplier.
- Challenges includes percentage guessing and a multiple-country fill target. Share generates a PNG, text, or a URL for the current host. Localhost links require a local copy of the running app.

## Geography

The map uses a cylindrical equal-area projection. The separate silhouettes use Lambert azimuthal equal-area projections. A scan of vertical columns measures the area beneath each wave, then a binary search sets the waterline. Small differences may be below pixel resolution. The numeric area table drives the comparison.

See [SOURCES.md](SOURCES.md) for attribution, approximations, and terrain rebuilding instructions.

## Portable preview

Run `npm run portable` to bundle the same React interface and map assets into `dist/GeoFill.html`. Open that file directly in a browser without a server. The offline build supports PNG export and copying results, with URL sharing reserved for the hosted app.
