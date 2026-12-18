from __future__ import annotations

import hashlib
import io
import json
import re
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

sys.path.append(str(Path(__file__).resolve().parents[1] / "scripts"))

import fetch_sources  # noqa: E402
import inspect_groundsource  # noqa: E402


COMMIT_SHA_RE = re.compile(r"[0-9a-f]{40}")


class _FakeHTTPResponse(io.BytesIO):
    def __init__(self, payload: bytes, headers: dict[str, str] | None = None):
        super().__init__(payload)
        self.headers = headers or {"Content-Length": str(len(payload))}

    def __enter__(self):
        return self

    def __exit__(self, exc_type, exc, tb):
        self.close()
        return False


class FetchSourcesTest(unittest.TestCase):
    def test_core_files_and_boundary_listings_pin_explicit_commit_shas(self) -> None:
        for path, url in fetch_sources.CORE_FILES.items():
            with self.subTest(path=path):
                self.assertNotIn("/master/", url)
                self.assertNotIn("/main/", url)
                self.assertRegex(url, COMMIT_SHA_RE)

        captured_urls: list[str] = []

        def fake_urlopen(req, timeout=None):
            captured_urls.append(req.full_url)
            self.assertEqual(req.get_header("User-agent"), fetch_sources.USER_AGENT)
            self.assertIsNotNone(timeout)
            return _FakeHTTPResponse(
                json.dumps([{"name": "11.sql", "download_url": "https://example.invalid/11.sql"}]).encode()
            )

        with patch.object(fetch_sources, "urlopen", side_effect=fake_urlopen):
            prov_files = fetch_sources.list_boundary_files("prov", None)
            kel_files = fetch_sources.list_boundary_files("kel", ["11"])

        self.assertEqual(len(prov_files), 1)
        self.assertEqual(len(kel_files), 1)
        for api_url in captured_urls:
            self.assertNotIn("ref=main", api_url)
            self.assertIn(f"ref={fetch_sources.WILAYAH_BOUNDARIES_COMMIT}", api_url)

    def test_download_verifies_checksum_writes_atomically_and_sets_headers_timeout(self) -> None:
        payload = b"groundsource-fixture-bytes"
        digest = hashlib.md5(payload).hexdigest()
        seen_requests = []

        def fake_urlopen(req, timeout=None):
            seen_requests.append((req, timeout))
            return _FakeHTTPResponse(payload)

        with tempfile.TemporaryDirectory() as temp_dir:
            target = Path(temp_dir) / "groundsource" / "groundsource_2026.parquet"
            with patch.object(fetch_sources, "urlopen", side_effect=fake_urlopen):
                fetch_sources.download(
                    "https://zenodo.org/api/records/18647054/files/groundsource_2026.parquet/content",
                    target,
                    expected_checksum=f"md5:{digest}",
                    expected_size=len(payload),
                )

            self.assertEqual(target.read_bytes(), payload)
            self.assertFalse(target.with_name(f"{target.name}.part").exists())
            req, timeout = seen_requests[0]
            self.assertEqual(req.get_header("User-agent"), fetch_sources.USER_AGENT)
            self.assertEqual(timeout, fetch_sources.DOWNLOAD_TIMEOUT_SECONDS)

    def test_download_rejects_bad_checksum_and_cleans_up_part_file(self) -> None:
        payload = b"corrupted-bytes"

        def fake_urlopen(req, timeout=None):
            return _FakeHTTPResponse(payload)

        with tempfile.TemporaryDirectory() as temp_dir:
            target = Path(temp_dir) / "groundsource_2026.parquet"
            with patch.object(fetch_sources, "urlopen", side_effect=fake_urlopen):
                with self.assertRaisesRegex(ValueError, "Checksum mismatch"):
                    fetch_sources.download(
                        "https://zenodo.org/api/records/18647054/files/groundsource_2026.parquet/content",
                        target,
                        expected_checksum="md5:00000000000000000000000000000000",
                    )

            self.assertFalse(target.exists())
            self.assertFalse(target.with_name(f"{target.name}.part").exists())

    def test_inspect_groundsource_range_reader_sets_user_agent_and_timeout(self) -> None:
        calls = []

        def fake_urlopen(req, timeout=None):
            calls.append((req.get_method(), req.get_header("User-agent"), req.get_header("Range"), timeout))
            if req.get_method() == "HEAD":
                return _FakeHTTPResponse(b"", headers={"Content-Length": "10"})
            return _FakeHTTPResponse(b"01234")

        with patch.object(inspect_groundsource, "urlopen", side_effect=fake_urlopen):
            reader = inspect_groundsource.HTTPRangeReader("https://zenodo.org/example.parquet", timeout=15)
            chunk = reader.read(5)

        self.assertEqual(chunk, b"01234")
        self.assertEqual(
            calls,
            [
                ("HEAD", inspect_groundsource.USER_AGENT, None, 15),
                ("GET", inspect_groundsource.USER_AGENT, "bytes=0-4", 15),
            ],
        )


if __name__ == "__main__":
    unittest.main()
