from __future__ import annotations

import argparse
import hashlib
import json
import os
from pathlib import Path
from urllib.request import Request, urlopen


PROJECT_ROOT = Path(__file__).resolve().parents[1]
RAW_DIR = PROJECT_ROOT / "data" / "raw"

USER_AGENT = "FloodExplorer-FetchSources/1.0"
API_TIMEOUT_SECONDS = 30
DOWNLOAD_TIMEOUT_SECONDS = 60

WILAYAH_COMMIT = "bf8ba419c1e10ddc5fa0c1a8d704de76a875f336"
WILAYAH_KODEPOS_COMMIT = "ba8497156c5cc9bcbfc527f7b8875d403eda2354"
WILAYAH_BOUNDARIES_COMMIT = "2c0d8c791af7ca55ee06d17b8f34813e8e6bf1b1"

GROUND_SOURCE_URL = (
    "https://zenodo.org/api/records/18647054/files/groundsource_2026.parquet/content"
)
GROUND_SOURCE_CHECKSUM = "md5:cd1b5de6508f7aad8e1d1d0dd4cecea6"
GROUND_SOURCE_EXPECTED_BYTES = 667122400

CORE_FILES = {
    "reference/wilayah.sql": (
        f"https://raw.githubusercontent.com/cahyadsn/wilayah/{WILAYAH_COMMIT}/db/wilayah.sql"
    ),
    "reference/wilayah_kodepos.sql": (
        f"https://raw.githubusercontent.com/cahyadsn/wilayah_kodepos/{WILAYAH_KODEPOS_COMMIT}/db/wilayah_kodepos.sql"
    ),
    "reference/wilayah_luas.sql": (
        f"https://raw.githubusercontent.com/cahyadsn/wilayah/{WILAYAH_COMMIT}/db/wilayah_luas.sql"
    ),
    "reference/wilayah_penduduk.sql": (
        f"https://raw.githubusercontent.com/cahyadsn/wilayah/{WILAYAH_COMMIT}/db/wilayah_penduduk.sql"
    ),
    "reference/wilayah_boundaries_ddl.sql": (
        f"https://raw.githubusercontent.com/cahyadsn/wilayah_boundaries/{WILAYAH_BOUNDARIES_COMMIT}/db/ddl_wilayah_boundaries.sql"
    ),
}


def github_json(url: str, timeout: int = API_TIMEOUT_SECONDS) -> list[dict]:
    request = Request(
        url,
        headers={
            "Accept": "application/vnd.github+json",
            "User-Agent": USER_AGENT,
        },
    )
    with urlopen(request, timeout=timeout) as response:
        return json.load(response)


def _parse_checksum(expected_checksum: str) -> tuple[str, str]:
    if ":" not in expected_checksum:
        raise ValueError(f"Expected checksum in 'algo:hex' format, got: {expected_checksum!r}")
    algorithm, digest = expected_checksum.split(":", 1)
    algorithm = algorithm.strip().lower()
    digest = digest.strip().lower()
    if algorithm not in {"md5", "sha256"} or not digest:
        raise ValueError(f"Unsupported checksum specification: {expected_checksum!r}")
    return algorithm, digest


def download(
    url: str,
    target: Path,
    expected_checksum: str | None = None,
    expected_size: int | None = None,
    timeout: int = DOWNLOAD_TIMEOUT_SECONDS,
) -> None:
    target.parent.mkdir(parents=True, exist_ok=True)
    part_path = target.with_name(f"{target.name}.part")
    hasher = None
    expected_digest = None
    if expected_checksum is not None:
        algorithm, expected_digest = _parse_checksum(expected_checksum)
        hasher = hashlib.new(algorithm)

    request = Request(url, headers={"User-Agent": USER_AGENT})
    bytes_written = 0
    try:
        with urlopen(request, timeout=timeout) as response, part_path.open("wb") as fh:
            while True:
                chunk = response.read(1024 * 1024)
                if not chunk:
                    break
                fh.write(chunk)
                bytes_written += len(chunk)
                if hasher is not None:
                    hasher.update(chunk)
        if expected_size is not None and bytes_written != expected_size:
            raise ValueError(
                f"Size mismatch for {target.name}: expected {expected_size} bytes, got {bytes_written} bytes"
            )
        if hasher is not None:
            actual_digest = hasher.hexdigest().lower()
            if actual_digest != expected_digest:
                raise ValueError(
                    f"Checksum mismatch for {target.name}: expected {expected_checksum}, got {hasher.name}:{actual_digest}"
                )
        os.replace(part_path, target)
    except Exception:
        if part_path.exists():
            part_path.unlink()
        raise
    print(f"saved {target}")


def list_boundary_files(level: str, province_codes: list[str] | None) -> list[tuple[str, str]]:
    files: list[tuple[str, str]] = []
    if level in {"prov", "kab", "kec"}:
        api_url = (
            "https://api.github.com/repos/cahyadsn/wilayah_boundaries/contents/"
            f"db/{level}?ref={WILAYAH_BOUNDARIES_COMMIT}"
        )
        for item in github_json(api_url):
            files.append((f"reference/boundaries/{level}/{item['name']}", item["download_url"]))
        return files

    if level != "kel":
        raise ValueError(f"unsupported boundary level: {level}")

    codes = province_codes or []
    for province_code in codes:
        api_url = (
            "https://api.github.com/repos/cahyadsn/wilayah_boundaries/contents/"
            f"db/kel/{province_code}?ref={WILAYAH_BOUNDARIES_COMMIT}"
        )
        for item in github_json(api_url):
            files.append(
                (
                    f"reference/boundaries/kel/{province_code}/{item['name']}",
                    item["download_url"],
                )
            )
    return files


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Download Indonesia reference data and optional Groundsource parquet into the local workspace."
    )
    parser.add_argument(
        "--project-root",
        type=Path,
        default=PROJECT_ROOT,
        help="Project root. Defaults to this script's parent folder.",
    )
    parser.add_argument(
        "--province",
        action="append",
        default=[],
        help="Province code for village boundary downloads. Repeatable, e.g. --province 32 --province 33",
    )
    parser.add_argument(
        "--download-groundsource",
        action="store_true",
        help="Download the 667 MB Groundsource parquet into data/raw/groundsource.",
    )
    parser.add_argument(
        "--skip-core",
        action="store_true",
        help="Skip small core SQL files.",
    )
    parser.add_argument(
        "--skip-wide-boundaries",
        action="store_true",
        help="Skip province, regency, and district boundary files.",
    )
    return parser.parse_args()


def main() -> int:
    args = parse_args()
    raw_dir = args.project_root / "data" / "raw"

    if not args.skip_core:
        for relative_path, url in CORE_FILES.items():
            download(url, raw_dir / relative_path)

    if not args.skip_wide_boundaries:
        for level in ("prov", "kab", "kec"):
            for relative_path, url in list_boundary_files(level, None):
                download(url, raw_dir / relative_path)

    if args.province:
        for relative_path, url in list_boundary_files("kel", args.province):
            download(url, raw_dir / relative_path)
    else:
        print("skipping village boundary downloads: pass --province to fetch targeted province folders")

    if args.download_groundsource:
        target = raw_dir / "groundsource" / "groundsource_2026.parquet"
        download(
            GROUND_SOURCE_URL,
            target,
            expected_checksum=GROUND_SOURCE_CHECKSUM,
            expected_size=GROUND_SOURCE_EXPECTED_BYTES,
        )
    else:
        print("skipping Groundsource parquet download")

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
