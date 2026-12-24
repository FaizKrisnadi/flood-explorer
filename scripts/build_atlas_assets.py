"""Pack the published release into the compact files the explorer reads.

Reads site/data/latest and writes site/data/latest/atlas. Run it after
build_public_site_data.py or after the news reports change. The default run
needs only the standard library. Pass --boundaries when the boundary GeoJSON
changed; that step runs a pinned mapshaper through npx.

--check rebuilds the figures in memory and fails if the committed files differ.
"""

from __future__ import annotations

import argparse
import json
import re
import subprocess
import sys
from collections import Counter, defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))

from audit_report_sources import source_url_error  # noqa: E402

DATA = ROOT / "site" / "data" / "latest"
BASE_YEAR = 2000
MAPSHAPER = "mapshaper@0.6.102"
# Response codes grouped into the five families shown in the interface.
FAMILIES = (
    ("emergency_response",),
    ("build_or_repair_infrastructure", "maintenance_or_normalisation"),
    ("budget_or_funding", "plan_or_announcement", "regulation_or_policy", "spatial_planning_or_permits"),
    ("relocation_or_housing",),
    ("blame_or_accountability", "protest_or_dispute"),
)
TIDAL = re.compile(r"\brob\b|\bair pasang\b", re.I)


def month_index(value: str) -> int:
    """Months since January 2000."""
    return (int(value[:4]) - BASE_YEAR) * 12 + int(value[5:7]) - 1


def pack_metrics(rows: list[dict]) -> list:
    """Flatten to [month, events, days, area km2, coverage per 10,000] groups."""
    out: list = []
    for row in sorted(rows, key=lambda r: r["month_start"]):
        out += [
            month_index(row["month_start"]),
            row["unique_event_count"],
            row["flood_days"],
            round(row["sum_intersection_area_km2"], 1),
            round(row["max_coverage_ratio"] * 1e4, 1),
        ]
    return out


def read_trends(data: Path, level: str) -> dict[str, list]:
    by_code: dict[str, list] = defaultdict(list)
    for path in sorted((data / "metrics" / level / "trend").glob("*.json")):
        for row in json.loads(path.read_text(encoding="utf-8")):
            by_code[row["code"]].append(row)
    return {code: pack_metrics(rows) for code, rows in sorted(by_code.items())}


def read_reports(data: Path, actions: list[str]) -> dict[str, list]:
    """Eligible reports by province, newest first.

    Row: [regency, date, headline, publisher, url, response code, English summary, Indonesian summary].
    """
    out: dict[str, list] = defaultdict(list)
    for entry in json.loads((data / "regencies" / "index.json").read_text(encoding="utf-8")):
        code = entry["admin_code"]
        for event in json.loads((data / entry["events_path"]).read_text(encoding="utf-8")):
            for record in [event, *event.get("supporting_records", [])]:
                if source_url_error(record.get("source_url")):
                    continue
                claim = record.get("claim_type")
                row = [
                    code,
                    record["source_date"],
                    record["headline"],
                    record["source_name"],
                    record["source_url"],
                    actions.index(claim) if claim in actions else -1,
                    record.get("summary_en") or "",
                ]
                if record.get("summary_id"):
                    row.append(record["summary_id"])
                out[code[:2]].append(row)
    for rows in out.values():
        rows.sort(key=lambda r: r[1], reverse=True)
    return dict(sorted(out.items()))


def newest_national(reports: dict[str, list], actions: list[str]) -> list:
    """Twelve reports a month plus six a month for each response family."""
    family = {action: k for k, group in enumerate(FAMILIES) for action in group}
    rows = sorted((r for a in reports.values() for r in a), key=lambda r: r[1], reverse=True)
    per_month: Counter = Counter()
    per_family: Counter = Counter()
    kept = []
    for row in rows:
        month = row[1][:7]
        group = family.get(actions[row[5]]) if row[5] >= 0 else None
        keep = per_month[month] < 12
        if group is not None and per_family[month, group] < 6:
            keep = True
            per_family[month, group] += 1
        if keep:
            per_month[month] += 1
            kept.append(row)
    return kept


def story_figures(names: dict, flood: dict, response: dict, reports: dict, actions: list[str]) -> dict:
    """Numbers the guided stories need that the browser cannot derive itself."""
    demak = [r for r in reports.get("33", []) if r[0] == "33.21"]
    tidal = [r for r in demak if TIDAL.search(r[2])]
    other = [r for r in demak if not TIDAL.search(r[2])]

    def by_month(rows: list) -> list[int]:
        count = Counter(int(r[1][5:7]) for r in rows)
        return [count[m] for m in range(1, 13)]

    years = Counter(int(r[1][:4]) for r in tidal)

    # A peak is a province's busiest month within a year either side, with 150 events or more.
    events = {c: {v[i]: v[i + 1] for i in range(0, len(v), 5)} for c, v in flood.items() if "." not in c}
    coded = {c: {v[i]: v[i + 1 : i + 13] for i in range(0, len(v), 13)} for c, v in response.items() if "." not in c}
    peaks = []
    for code in names:
        if "." in code:
            continue
        for month in range(193, 301):
            value = events.get(code, {}).get(month, 0)
            around = [events.get(code, {}).get(k, 0) for k in range(month - 12, month + 13) if k != month]
            if value >= 150 and value >= max(around):
                peaks.append((code, month))
    groups = [[actions.index(a) for a in group] for group in FAMILIES]
    lag = []
    for offset in range(-3, 10):
        shares, total = [], [0] * 12
        for code, month in peaks:
            counts = coded.get(code, {}).get(month + offset, [0] * 12)
            total = [a + b for a, b in zip(total, counts)]
            if sum(counts) >= 10:
                shares.append([sum(counts[i] for i in group) / sum(counts) for group in groups])
        means = [round(sum(column) / len(shares), 4) for column in zip(*shares)]
        blame = round(sum(total[i] for i in groups[4]) / max(1, sum(total)), 4)
        lag.append([offset, len(shares), *means, sum(total), blame])

    aceh, seen = [], set()
    for row in reports.get("11", []):
        if row[1][:7] == "2025-12" and "banjir" in row[2].lower() and row[3] not in seen:
            seen.add(row[3])
            aceh.append(row)
    return {
        "demak": {
            "n": len(demak),
            "rob": len(tidal),
            "month": by_month(tidal),
            "other": by_month(other),
            "year": [[y, years[y]] for y in range(2015, 2027)],
        },
        "lag": lag,
        "peaks": len(peaks),
        "art": {"demak": [r for r in tidal if r[6]][:40:7][:5], "aceh": aceh[:5]},
    }


def build(data: Path) -> dict[str, object]:
    """Every figure file, keyed by its path inside atlas/. Boundaries are separate."""
    names: dict[str, str] = {}
    for row in json.loads((data / "search_index.json").read_text(encoding="utf-8")):
        if row["level"] in ("province", "regency", "district"):
            names.setdefault(row["code"], row["name"])

    flood = {**read_trends(data, "province"), **read_trends(data, "regency")}
    response: dict[str, list] = {}
    actions: list[str] = []
    for level in ("province", "regency"):
        payload = json.loads((data / "news" / f"response_{level}.json").read_text(encoding="utf-8"))
        actions = payload["actions"]
        for code, months in payload["data"].items():
            response[code] = [x for m in sorted(months) for x in [month_index(m), *months[m]]]

    reports = read_reports(data, actions)
    counts: dict[str, Counter] = defaultdict(Counter)
    for province, rows in reports.items():
        for row in rows:
            counts[row[0]][month_index(row[1])] += 1
            counts[province][month_index(row[1])] += 1

    files: dict[str, object] = {
        "core.json": {
            "names": {c: n for c, n in names.items() if c.count(".") < 2},
            "flood": flood,
            "resp": response,
            "actions": actions,
            "news": {c: [x for m in sorted(k) for x in (m, k[m])] for c, k in sorted(counts.items())},
        },
        "districts.json": [[c, n] for c, n in names.items() if c.count(".") == 2],
        "latest.json": newest_national(reports, actions),
        "stories.json": story_figures(names, flood, response, reports, actions),
    }
    for province, rows in reports.items():
        files[f"news/{province}.json"] = rows
    districts: dict[str, dict] = defaultdict(dict)
    for code, packed in read_trends(data, "district").items():
        districts[code[:2]][code] = packed
    for province, packed in districts.items():
        files[f"district/{province}.json"] = packed
    return files


def encode(payload: object) -> str:
    return json.dumps(payload, ensure_ascii=False, separators=(",", ":"))


def build_boundaries(data: Path, out: Path) -> None:
    (out / "geo").mkdir(parents=True, exist_ok=True)
    source = data / "boundaries"
    # No -clean on districts: it drops the three smallest ones.
    jobs = (
        [source / "province.geojson", "-filter-fields", "code", "-simplify", "visvalingam", "weighted", "4%",
         "keep-shapes", "-clean", "-filter-islands", "min-area=8km2", "-o", out / "geo-province.json",
         "format=geojson", "precision=0.002", "force"],
        [source / "regency.geojson", "-filter-fields", "code", "-simplify", "visvalingam", "weighted", "9%",
         "keep-shapes", "-clean", "-o", out / "geo-regency.json", "format=geojson", "precision=0.002", "force"],
        [source / "district.geojson", "-filter-fields", "code,province_code", "-simplify", "visvalingam", "weighted",
         "25%", "keep-shapes", "-split", "province_code", "-filter-fields", "code", "-o", f"{out / 'geo'}/",
         "format=geojson", "precision=0.001", "force"],
    )
    for job in jobs:
        subprocess.run(["npx", "--yes", MAPSHAPER, *map(str, job)], check=True)


def boundary_errors(data: Path, out: Path) -> list[str]:
    """Every published boundary must still have a shape after simplification."""

    def codes(path: Path) -> list[str]:
        features = json.loads(path.read_text(encoding="utf-8"))["features"]
        return [f["properties"]["code"] for f in features if f["geometry"]]

    errors = []
    for level in ("province", "regency", "district"):
        paths = sorted((out / "geo").glob("*.json")) if level == "district" else [out / f"geo-{level}.json"]
        if not paths or not all(p.exists() for p in paths):
            errors.append(f"Missing {level} shapes; run with --boundaries")
            continue
        have = sorted(c for p in paths for c in codes(p))
        want = sorted(codes(data / "boundaries" / f"{level}.geojson"))
        if have != want:
            errors.append(f"{level} shapes: {len(have)} in atlas, {len(want)} published")
    return errors


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--data-dir", type=Path, default=DATA)
    parser.add_argument("--boundaries", action="store_true", help="Also rebuild simplified boundaries (needs Node.js)")
    parser.add_argument("--check", action="store_true", help="Compare with the committed files and write nothing")
    args = parser.parse_args()
    out = args.data_dir / "atlas"

    files = {path: encode(payload) for path, payload in build(args.data_dir).items()}
    if not args.check:
        if args.boundaries:
            build_boundaries(args.data_dir, out)
        for path, text in files.items():
            (out / path).parent.mkdir(parents=True, exist_ok=True)
            (out / path).write_text(text, encoding="utf-8")
        manifest_path = args.data_dir / "build_manifest.json"
        manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
        if manifest.get("atlas") != {"base_path": "atlas"}:
            manifest["atlas"] = {"base_path": "atlas"}
            manifest_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    errors = boundary_errors(args.data_dir, out)
    for path, text in files.items():
        target = out / path
        if not target.exists():
            errors.append(f"Missing {path}")
        elif target.read_text(encoding="utf-8") != text:
            errors.append(f"Out of date: {path}")
    expected = {out / p for p in files} | {out / "geo-province.json", out / "geo-regency.json"}
    errors += [f"Unexpected file: {p.relative_to(out)}" for p in out.rglob("*.json") if p not in expected and p.parent.name != "geo"]
    for error in errors:
        print(error, file=sys.stderr)
    if errors:
        return 1
    print(f"Atlas {'matches the release' if args.check else 'built'}: {len(files)} figure files")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
