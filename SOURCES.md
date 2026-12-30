# Data and credits

Boundaries are adapted from [Natural Earth, Admin 0 countries, 1:50m, v5.1.1](https://www.naturalearthdata.com/downloads/50m-cultural-vectors/50m-admin-0-countries-2/) (public domain). Rebuild with Python 3.10+ using `python scripts/boundaries.py PATH_TO_ZIP`. These generalized boundaries omit small features and do not express a position on sovereignty. Northern Cyprus and Somaliland are grouped into Cyprus and Somalia for comparison.

Total and land area figures in square kilometres were adapted from [List of countries and dependencies by area](https://en.wikipedia.org/wiki/List_of_countries_and_dependencies_by_area) by [Wikipedia contributors](https://en.wikipedia.org/w/index.php?title=List_of_countries_and_dependencies_by_area&action=history), [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). The adapted area table in lib/areas.js is available under that license. Figures vary by source, territorial scope and treatment of inland and coastal waters. The first national entry is used where there are multiple definitions.

South Sudan land area uses the [World Bank / FAO](https://data.worldbank.org/indicator/AG.LND.TOTL.K2?locations=SS) (CC BY 4.0). Trinidad and Tobago uses the [Factbook](https://start.csail.mit.edu/mirror/cia.gov/library/publications/the-world-factbook/fields/2147.html). For Palestine the listed land figure exceeds the total, so land is capped at the total as an approximation.

National flags from [Flagpedia](https://flagpedia.net/download/images), public domain, 80 px PNGs.

Terrain from [Natural Earth Shaded Relief, 1:50m](https://www.naturalearthdata.com/downloads/50m-raster-data/50m-shaded-relief/) v3.2.0 (public domain). Reproject the original SR_50M.tif with node scripts/relief.mjs SR_50M.tif.

## Midyear 2023 population

The main source is United Nations, Department of Economic and Social Affairs, Population Division (2024), [World Population Prospects 2024](https://population.un.org/wpp/). We use 1 July 2023, the last year in the [historical estimates](https://population.un.org/wpp/assets/Files/WPP2024_Methodology.pdf). The medium series includes projections from 2024 onward.

Run `node scripts/population.mjs` or pass a downloaded [gzip CSV](https://population.un.org/wpp/assets/Excel%20Files/1_Indicator%20(Standard)/CSV_FILES/WPP2024_Demographic_Indicators_Medium.csv.gz) as its first argument (SHA-256 `286ac36bb1415e2e1ade03acfeF0A29F0E4C087E2F78E38C48F50C5DF89082BC`). The script selects Country/Area records by ISO2_code (including XK), converts TPopulation1July from thousands to people, and writes 229 matches plus two local estimates to `public/population.json`.

Two territories without separate WPP rows use 30 June 2023 figures transcribed in the script.

- AX — 30,533 per [Statistics Åland, preliminary second-quarter figures](https://www.asub.ax/sv/statistik/befolkningsrorelsen-andra-kvartalet-2023).
- NF — 2,209 per the Australian Bureau of Statistics, reported in [Norfolk Island Regional Council’s 2025 economic update, section 1.2](https://www.nirc.gov.au/files/assets/public/v/1/economic-development/documents/2025/dpp-nirc-annual-economic-update-2025-final-26-january-2025.pdf#page=9).

AQ, GS, HM, IO, PN and TF lack comparable standalone estimates in these sources. Missing values are omitted. Estimates are for comparison only. Some territories overlap national totals, so summing the entries can double-count residents. Density divides population by GeoFill land km². Geographic definitions may differ between sources, especially for France, whose WPP row excludes overseas departments included in GeoFill's area.

The Greenland demonstration uses Natural Earth outlines and the [spherical Mercator projection](https://pubs.usgs.gov/pp/1395/report.pdf) with true scale at the equator. Its local area scale is the square of the secant of latitude.
