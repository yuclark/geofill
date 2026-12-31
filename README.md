# GeoFill

[Open the atlas](https://geofill-two.vercel.app) · [Browse comparisons](https://geofill-two.vercel.app/compare) · [Explore lessons](https://geofill-two.vercel.app/learn)

How much of Spain would Belgium fill? GeoFill lets you pour one country's area into another, then try fitting the same country inside with its borders intact.

## Make your first comparison

1. Open the atlas. The two selectors start empty. Choose **Belgium** under **Pour from** and **Spain** under **Fill into**, or [open this example](https://geofill-two.vercel.app/?from=BE&to=ES).
2. Leave **Total area** selected and watch the fill. Belgium covers about **6%** of Spain's area. Drag the playback slider to inspect the pour.
3. Select **Swap countries**. Spain fills Belgium more than 16 times. Open **Compare** to see the full copies and the fraction left over.

The GeoFill logo takes you back to the map and keeps your comparison. **Clear** empties both selectors. To revisit the tour, open **Explorer settings** → **How GeoFill works** → **Replay quick tour**.

[![Example showing the Philippines filling 19.18% of Mongolia on the equal-area map](docs/atlas.png)](https://geofill-two.vercel.app/?from=PH&to=MN)

## Try Pack

Open **Pack** with Belgium and Spain still selected. **How to pack** opens a guide inside the view, even before you choose countries.

- Start with **Right angles (90°)**. Each copy can rotate in quarter turns and must fit inside the larger outline without overlapping another copy.
- Try **Fixed (0°)** to keep north up and **Free spin (30°)** for finer turns. Changing the allowed angles can help a copy fit along a coastline.
- Compare **Rigid puzzle fit** with **Liquid area**. The first counts the copies the search placed. The second divides the larger area by the smaller one. **Liquid overlay** shows the share covered by the placed copies.

The search can leave usable gaps. Treat the count as a fit GeoFill found, without assuming it is the best possible arrangement.

## More ways to explore

| Question | What to try |
| --- | --- |
| How big is Greenland next to India? | [Open the pair](https://geofill-two.vercel.app/?from=GL&to=IN) and use **True size** to drag and rotate the outline. |
| Which countries together would fill a destination? | Choose a destination, then use **Combine** to pick sources yourself or **Auto-fill** to search for a match. |
| Where does the overflow go? | Open **Cascade** and arrange destinations in the order you want them filled. |
| How large was the Mongol Empire? | Open **Empires**, choose an empire and compare its estimated peak area with a modern country. |
| How do populations change over time? | Select **Population** and move the year slider from 1950 to 2100. Future values are projections. Dots represent counts, not locations. |
| Can you estimate the result? | Open **Challenges** for Daily fill, Higher or lower and other games. |

**History and bookmarks** stay on your device. **Share** offers a link, image, embed code and a six-second video on browsers that support canvas recording. [Map controls and imagery credits](docs/map-styles.md) cover navigation, layers and data sources.

## Run locally

Use Node.js 22.12 or newer. The atlas, terrain and flags ship with the repository. No map API key is required.

```sh
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). Run `npm test` for the test suite and `npm run build` followed by `npm start` for a production preview. To regenerate the map above without the controls, run `node scripts/preview.mjs`.

## Install and use offline

After the first successful online load in production, GeoFill caches the home page, atlas, relief and supporting assets. Use your browser's install or Add to Home Screen option, or the install action in Explorer settings when offered. Population and satellite data load on demand. Open each layer while online before using it offline. Lessons, shared previews and embeds require a connection.

## Geography

The map uses a cylindrical equal-area projection. The separate silhouettes use Lambert azimuthal equal-area projections. A scan of vertical columns measures the area beneath each wave, then a binary search sets the waterline. Small differences may be below pixel resolution. The numeric area table drives the comparison.

See [SOURCES.md](SOURCES.md) for attribution, approximations, and terrain rebuilding instructions.

## Portable preview

Run `npm run portable` to bundle the same React interface and map assets into `dist/GeoFill.html`. Open that file directly in a browser without a server. The standalone file includes population data and the satellite layer. PNG and supported video exports work locally. Links and embeds require the hosted app.
