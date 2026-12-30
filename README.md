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
- **Pack** tiles rigid copies of the smaller country inside the larger country without overlapping (with fixed `0°`, right-angle `90°`, and `30°` spin modes), comparing rigid puzzle fit against liquid area and packing efficiency.
- **Cascade** pours across an ordered spillover queue of destination countries (including presets like Western Europe, Nordics, ASEAN, G7, and South America), streaming excess from one country into the next until the source runs dry.
- **Empires** compares 14 historical empires (British, Mongol, Russian, USSR, Qing, Spanish, French, Umayyad, Achaemenid, Ottoman, Roman, Maurya, Byzantine, Inca) against any modern country.
- **Auto-fill** (`Fill it for me`) solves combinations of countries to match any destination under constraints: fewest countries, closest match, islands only, landlocked, by continent, or starting letter.
- **True size** places the first source outline over the destination at the same projected scale. Drag or tap to move it, use the rotation slider, or focus the map and press the arrow keys. [Map controls and imagery credits](docs/map-styles.md) explain the layers, flags and projection.

Choose **Population** in the measurement picker to compare midyear 2023 estimates with animated dots, and scrub the **1950–2100 time slider** (UN WPP 2024 historical + medium-variant projections) to watch countries overtake each other over time. Dots show proportions, not residential locations. [Sources and coverage](SOURCES.md) list the six places without estimates. Use **Explorer settings** to switch area units, enable sound, choose dark mode or start a cinematic replay. One football pitch represents 105 × 68 metres.

When combining countries, colors identify each contribution. After the pour, try a suggested addition or another target. On phones, swipe up on the handle for suggestions, swipe down to collapse the sheet, and swipe across the result to move through history. History and bookmarks stay on the device.

**Challenges** includes a daily percentage guess that changes at midnight UTC, **Higher or lower** ("Bigger Pour") rapid-fire silhouette streaks with instant pour reveals, Guess the fill, Fill to 100%, and **Fill it for me**. Sharing the daily score leaves out the countries and answer. [Learn](https://geofill-two.vercel.app/learn) includes profiles, size rankings, population density, projections, regional comparisons, quizzes and classroom activities.

**Share** generates a PNG, a personalized comparison link, embed code and a six-second portrait video on browsers with canvas recording support. The video format depends on the browser. Phone sharing uses the system share sheet where available. Localhost links require a local copy of the running app.

## Install and use offline

After the first successful online load in production, GeoFill caches the home page, atlas, relief and supporting assets. Use your browser's install or Add to Home Screen option, or the install action in Explorer settings when offered. Population and satellite data load on demand. Open each layer while online before using it offline. Lessons, shared previews and embeds require a connection.

## Geography

The map uses a cylindrical equal-area projection. The separate silhouettes use Lambert azimuthal equal-area projections. A scan of vertical columns measures the area beneath each wave, then a binary search sets the waterline. Small differences may be below pixel resolution. The numeric area table drives the comparison.

See [SOURCES.md](SOURCES.md) for attribution, approximations, and terrain rebuilding instructions.

## Portable preview

Run `npm run portable` to bundle the same React interface and map assets into `dist/GeoFill.html`. Open that file directly in a browser without a server. The standalone file includes population data and the satellite layer. PNG and supported video exports work locally. Links and embeds require the hosted app.
