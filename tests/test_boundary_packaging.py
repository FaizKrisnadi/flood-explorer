from __future__ import annotations

import json
import sys
import tempfile
import unittest
from pathlib import Path

from shapely.geometry import Polygon

sys.path.append(str(Path(__file__).resolve().parents[1] / "scripts"))

from build_public_site_data import (  # noqa: E402
    BOUNDARY_PROPERTY_ALLOWLIST,
    load_boundary_rows_for_level,
    write_boundary_geojson,
)
from pipeline_utils import write_geojson, write_geoparquet  # noqa: E402


def _dense_square_polygon() -> Polygon:
    # A square with many collinear/near-collinear intermediate vertices spaced 0.0001 deg apart
    coords = []
    for step in range(20):
        coords.append((106.0 + step * 0.000123456789, -6.0 + (step % 2) * 0.00005))
    for step in range(20):
        coords.append((106.00246913578, -6.0 - step * 0.000123456789))
    for step in range(20):
        coords.append((106.00246913578 - step * 0.000123456789, -6.00246913578))
    for step in range(20):
        coords.append((106.0, -6.00246913578 + step * 0.000123456789))
    coords.append(coords[0])
    return Polygon(coords)


def _sample_row(boundary_source: str = "raw") -> dict:
    return {
        "code": "31",
        "name": "DKI Jakarta",
        "level": "province",
        "province_code": "31",
        "regency_code": None,
        "district_code": None,
        "village_code": None,
        "postal_code": "10110",
        "centroid_lat": -6.1753924,
        "centroid_lng": 106.8271528,
        "boundary_source": boundary_source,
        "geometry": _dense_square_polygon(),
    }


class BoundaryPackagingTest(unittest.TestCase):
    def test_prefers_geoparquet_when_both_geoparquet_and_geojson_exist(self) -> None:
        with tempfile.TemporaryDirectory() as temp_dir:
            processed = Path(temp_dir)
            write_geoparquet(processed / "dim_boundary_province.geoparquet", [_sample_row("from_geoparquet")])
            write_geojson(processed / "dim_boundary_province.geojson", [_sample_row("from_geojson")])

            rows = load_boundary_rows_for_level(processed, "province")
            self.assertIsNotNone(rows)
            self.assertEqual(len(rows), 1)
            self.assertEqual(rows[0]["boundary_source"], "from_geoparquet")

    def test_geojson_fallback_still_simplifies_rounds_and_strips_extra_properties(self) -> None:
        with tempfile.TemporaryDirectory() as temp_dir:
            processed = Path(temp_dir) / "processed"
            out_path = Path(temp_dir) / "site" / "province.geojson"
            raw_row = _sample_row("from_geojson")
            raw_vertex_count = len(raw_row["geometry"].exterior.coords)
            write_geojson(processed / "dim_boundary_province.geojson", [raw_row])

            rows = load_boundary_rows_for_level(processed, "province")
            self.assertIsNotNone(rows)
            write_boundary_geojson(out_path, rows, tolerance=0.001, coord_precision=5)

            payload = json.loads(out_path.read_text(encoding="utf-8"))
            self.assertEqual(payload["type"], "FeatureCollection")
            self.assertEqual(len(payload["features"]), 1)
            feature = payload["features"][0]

            # Explicit property allowlist drops postal_code, centroid_lat, centroid_lng
            self.assertEqual(set(feature["properties"].keys()), set(BOUNDARY_PROPERTY_ALLOWLIST))
            self.assertNotIn("postal_code", feature["properties"])
            self.assertNotIn("centroid_lat", feature["properties"])
            self.assertNotIn("centroid_lng", feature["properties"])

            # Simplification reduces vertex count significantly and coordinates are rounded to <= 5 decimals
            ring = feature["geometry"]["coordinates"][0]
            self.assertLess(len(ring), raw_vertex_count // 4)
            for lon, lat in ring:
                self.assertEqual(lon, round(lon, 5))
                self.assertEqual(lat, round(lat, 5))


if __name__ == "__main__":
    unittest.main()
