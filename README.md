# GeoFill

**Live app:** [https://geofill-two.vercel.app](https://geofill-two.vercel.app) · [Popular Country Size Comparisons](https://geofill-two.vercel.app/compare)

A Next.js 16 and React 19 equal-area world atlas for comparing the true size of countries by pouring one into another without Mercator distortion. The map opens on the Philippines and Mongolia. Pick countries on the endless globe, search tiny nations directly from the map search bar, or use Combine to pour multiple countries together.

![Map layer showing the Philippines filling southern Mongolia](docs/atlas.png)

## Try popular comparisons

- [Philippines vs Mongolia](https://geofill-two.vercel.app/compare/philippines-vs-mongolia)
- [United States vs China](https://geofill-two.vercel.app/compare/united-states-vs-china)
- [Greenland vs India](https://geofill-two.vercel.app/compare/greenland-vs-india)
- [Japan vs Brazil](https://geofill-two.vercel.app/compare/japan-vs-brazil)
- [Canada vs Cyprus (1,080 exact copies)](https://geofill-two.vercel.app/compare/canada-vs-cyprus)
- [Russia vs Vatican City (38.8M exact copies)](https://geofill-two.vercel.app/compare/russia-vs-vatican-city)
- [Browse all 60+ popular comparisons →](https://geofill-two.vercel.app/compare)

## Run locally

Use Node.js 22.12 or newer. Install locked packages with `npm ci` on a new checkout. This workspace already has the dependencies installed.

- `npm run dev` starts Next.js on [localhost:3000](http://localhost:3000).
- `npm test` checks geometry, search, map fitting, hit detection, selection rules, exact-copy layout, SEO slugs, and rendered liquid area.
- `npm run build` compiles the production app and prerenders the static comparison routes, `sitemap.xml`, and `robots.txt`. Run `npm start` to serve that build locally.
- `node scripts/preview.mjs` regenerates the map illustration above with the same projection and drawing functions as the app. It excludes the React interface.

No tokens or external map server are needed. All terrain, flags and boundary data are local.

## Interaction

- Pan endlessly east or west across the wrapping globe and zoom by scrolling or pinching. Use the top-right map search bar to jump straight to tiny countries like Vatican City, Monaco, or Singapore.
- Click a country to use it as a source or destination or add it to a mixture. Hide or minimize the floating panel anytime for a full-screen map. Swap exchanges the first source with the destination. Choose total or land area and use the playback controls to replay, pause or scrub.
- Compare renders exact individual silhouettes—over a thousand at a glance with Retina sprite caching, and smoothly scrollable virtualized grids for massive multi-million ratios.
- Challenges includes percentage guessing and a multiple-country fill target. Share generates a PNG, text, or a URL for the current host. Localhost links require a local copy of the running app.

## Geography

The map uses a cylindrical equal-area projection. The separate silhouettes use Lambert azimuthal equal-area projections. A scan of vertical columns measures the area beneath each wave, then a binary search sets the waterline. Small differences may be below pixel resolution. The numeric area table drives the comparison.

See [SOURCES.md](SOURCES.md) for attribution, approximations, and terrain rebuilding instructions.

## Portable preview

Run `npm run portable` to bundle the same React interface and map assets into `dist/GeoFill.html`. Open that file directly in a browser without a server. The offline build supports PNG export and copying results, with URL sharing reserved for the hosted app.
