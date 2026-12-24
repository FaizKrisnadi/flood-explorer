# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project uses [Semantic Versioning](https://semver.org/) as a release
reference even though public data releases may be published independently of
application changes.

- Hardened CI, security headers, ETL geometry validation, and frontend map interactions (#9).

## [Unreleased]

### Added

- The map now opens on a street map with place names that can be dragged and zoomed, with a zoom slider, hover cards, tap cards on phones, and regencies that appear on zooming in. The drawn map takes over if the street map cannot load.
- The Season view shows the usual share of floods in each month below the map.
- News and response stay available inside a regency, shown among its neighbours.
- Links and reloads keep the chosen map background.
- Dark mode on every page. It follows the device, and the button in the header switches it.
- New link preview picture, as a PNG so messaging and social apps can show it.
- Timelines now reach back to 2000 when the chosen period starts before the years they usually show.
- Full-width map with the key figures, legend and a draggable month timeline directly below it.
- New interface: map with season, news and response views, five guided stories, rule-based analysis, news archive, comparison, data table and methods, in Indonesian and English.
- Map image download, and CSV download for any ranking or table.
- `scripts/build_atlas_assets.py` packs the release into compact page files, and CI fails when they fall out of step.
- `scripts/serve_site.py` previews the site with the production security headers.
- OSS maintainer scaffolding for contribution, security, conduct, citation, and release validation.
- Deterministic repo checks for hygiene, README links, and committed public site payload integrity.
- Public site data validator now recomputes `summary_all_time` from month shards and fails on disagreement, and flags month shards holding records that the manifest month list omits.
- Qualitative build gate now counts source-link eligibility (the same screen the browser applies fail-closed) when choosing featured records and review states.
- Rebuild manifest records `carryover_from_previous_release` when qualitative assets are kept from a prior release because processed inputs were missing.

### Changed

- Playing the map covers the whole chosen period, by year when it is long, with one colour scale, and then returns to that period.
- Links shared from the earlier map still open the same place, period and measure.
- MapLibre draws the map on the main page only, and the site falls back to its own drawn map without it. Chart.js and the YouTube embed are gone; video reports link to the original.
- README repositioned around reproducible flood-data infrastructure and a static public explorer.

### Fixed

- Date-only labels (trend tooltips, qualitative report dates) no longer shift one day for viewers west of UTC; absolute timestamps keep viewer-local rendering.
