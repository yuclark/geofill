# GeoFill map tools

Choose **True size** beside map search to place a blue copy of the first source over the orange destination. Select both countries first. The first source is also the one used when the comparison contains multiple sources.

- Drag the outline or its center dot. Tap elsewhere to reposition the center. Drag the background to pan and pinch or scroll to zoom.
- Use the rotation slider to turn the outline in one-degree increments. Reset restores the initial position, rotation and camera. Fit selected countries frames the current overlay and the destination.
- With the map focused, the arrow keys move the copy by four screen pixels. Shift increases the step to twenty. Tab reaches the slider and buttons. Escape closes the overlay.

The copy uses the same cylindrical equal-area boundary coordinates and camera scale as the map. It translates and rotates in the projected plane. Islands across the date line move together. Like the underlying map, the outline preserves projected area but may distort local angles and distances. Remote territories are included, and some may be outside the viewport. Population and area units never resize the outline.

## Layers

**Map styles** offers Terrain (the default shaded relief), Minimal (plain land and water) and Satellite. The flags option adds flags to visible country labels when zoomed in and space permits. The sources for the existing boundaries, relief and flags are in [SOURCES.md](../SOURCES.md).

Satellite loads a local 5400 × 2700 WebP on first selection. If the image fails to load, the atlas returns to Terrain. There are no tile service requests or API credentials.

## Satellite imagery and reuse

The satellite layer uses the July 2004 [Blue Marble Next Generation base map](https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/base-map/), courtesy of NASA Earth Observatory and Reto Stöckli (NASA Goddard Space Flight Center). It is a [monthly composite of satellite observations](https://science.nasa.gov/earth/earth-observatory/history-of-the-blue-marble/). It does not show current conditions.

NASA makes the collection available to the public and businesses. The [NASA Earth Science reuse policy](https://science.nasa.gov/earth/faq/) permits republication and commercial reuse except where a separate copyright is indicated. The base map lists no such restriction. Retain the source credit and follow [NASA media guidelines](https://www.nasa.gov/nasa-brand-center/images-and-media/) when reusing the image.

From the repository root, run `node scripts/satellite.mjs` after `npm ci`. The script downloads the [original JPEG](https://assets.science.nasa.gov/content/dam/science/esd/eo/images/bmng/bmng-base/july/world.200407.3x5400x2700.jpg), resamples each color channel onto the atlas grid and writes `public/satellite.webp`. Pass the path to a local copy of that JPEG as the first argument to rebuild offline.
