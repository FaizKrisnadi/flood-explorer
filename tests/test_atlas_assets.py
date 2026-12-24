import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))

import build_atlas_assets as atlas  # noqa: E402


def test_month_index_counts_from_january_2000():
    assert atlas.month_index("2000-01") == 0
    assert atlas.month_index("2026-01-01") == 312


def test_pack_metrics_sorts_months_and_scales_coverage():
    row = {"unique_event_count": 2, "flood_days": 1, "sum_intersection_area_km2": 3.14159, "max_coverage_ratio": 0.25}
    rows = [{**row, "month_start": "2000-03-01"}, {**row, "month_start": "2000-02-01"}]
    assert atlas.pack_metrics(rows) == [1, 2, 1, 3.1, 2500.0, 2, 2, 1, 3.1, 2500.0]


def test_reports_leave_out_ineligible_links_and_keep_supporting_records(tmp_path: Path):
    def report(url, date):
        return {"source_url": url, "source_date": date, "headline": "h", "source_name": "s", "claim_type": "a"}

    event = report("https://publisher.id/one", "2020-01-01")
    event["supporting_records"] = [
        report("https://publisher.id/two", "2020-03-01"),
        report("https://example.com/no", "2020-02-01"),
    ]
    (tmp_path / "regencies").mkdir()
    (tmp_path / "regencies" / "index.json").write_text(json.dumps([{"admin_code": "11.01", "events_path": "e.json"}]))
    (tmp_path / "e.json").write_text(json.dumps([event]))
    rows = atlas.read_reports(tmp_path, ["a"])["11"]
    assert [r[4] for r in rows] == ["https://publisher.id/two", "https://publisher.id/one"]
    assert {r[5] for r in rows} == {0}
