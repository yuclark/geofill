# Data and credits

Boundaries are adapted from [Natural Earth, Admin 0 countries, 1:50m, v5.1.1](https://www.naturalearthdata.com/downloads/50m-cultural-vectors/50m-admin-0-countries-2/) (public domain). Rebuild with Python 3.10+ using `python scripts/boundaries.py PATH_TO_ZIP`. These generalized boundaries omit small features and do not express a position on sovereignty. Northern Cyprus and Somaliland are grouped into Cyprus and Somalia for comparison.

Total and land area figures in square kilometres were adapted from [List of countries and dependencies by area](https://en.wikipedia.org/wiki/List_of_countries_and_dependencies_by_area) by [Wikipedia contributors](https://en.wikipedia.org/w/index.php?title=List_of_countries_and_dependencies_by_area&action=history), [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). The adapted area table in lib/areas.js is available under that license. Figures vary by source, territorial scope and treatment of inland and coastal waters. The first national entry is used where there are multiple definitions.

South Sudan land area uses the [World Bank / FAO](https://data.worldbank.org/indicator/AG.LND.TOTL.K2?locations=SS) (CC BY 4.0). Trinidad and Tobago uses the [Factbook](https://start.csail.mit.edu/mirror/cia.gov/library/publications/the-world-factbook/fields/2147.html). For Palestine the listed land figure exceeds the total, so land is capped at the total as an approximation.

National flags from [Flagpedia](https://flagpedia.net/download/images), public domain, 80 px PNGs.

Terrain from [Natural Earth Shaded Relief, 1:50m](https://www.naturalearthdata.com/downloads/50m-raster-data/50m-shaded-relief/) v3.2.0 (public domain). Reproject the original SR_50M.tif with node scripts/relief.mjs SR_50M.tif.

