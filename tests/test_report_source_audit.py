from __future__ import annotations
import json
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.append(str(ROOT / "scripts"))
from audit_report_sources import audit, record_errors, source_url_error


class ReportSourceAuditTest(unittest.TestCase):
    def test_rejects_placeholder_homepage_private_ip_and_malformed_urls(self):
        for url in [
            None,
            "",
            "/relative/path",
            "https://example.com/story",
            "https://sub.example.org/story",
            "https://example.com./story",
            "https://localhost/story",
            "https://localhost./story",
            "https://sub.localhost/story",
            "http://127.0.0.1/story",
            "http://10.0.0.1/story",
            "http://169.254.169.254/latest/meta-data",
            "http://192.168.1.1/story",
            "http://172.16.0.1/story",
            "http://172.31.255.255/story",
            "http://0.0.0.0/story",
            "http://0.1.2.3/story",
            "http://[::1]/story",
            "http://[::ffff:127.0.0.1]/story",
            "https://publisher.co.id/",
            "https://publisher.co.id/news",
            "javascript:alert(1)",
            "https://publisher.co.id/bad url",
            "https://user:pass@publisher.co.id/story",
            "https://publisher.co.id:bad/story",
        ]:
            with self.subTest(url=url):
                self.assertIsNotNone(source_url_error(url))

    def test_accepts_direct_article_links(self):
        for url in [
            "https://publisher.co.id/berita/2026/01/12/banjir",
            "https://publisher.com/article?id=42",
            "https://publisher.id/flood-update.html",
            "https://172.15.0.1/article",
            "https://172.32.0.1/article",
        ]:
            with self.subTest(url=url):
                self.assertIsNone(source_url_error(url))

    def test_invalid_nested_support_rejects_whole_record(self):
        record = {"source_url": "https://publisher.id/real-story", "supporting_records": [{"source_url": "https://publisher.id/another-story", "supporting_records": [{"source_url": "https://example.com/fake"}]}]}
        errors = record_errors(record)
        self.assertEqual(errors[0]["reason"], "placeholder_source_url")
        self.assertEqual(errors[0]["record_path"], "record.supporting_records[0].supporting_records[0]")
        self.assertTrue(record_errors({"source_url": "https://publisher.id/story", "supporting_records": {}}))

    def test_audit_preserves_input_and_counts_root_and_bundles(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / "regencies").mkdir()
            good = '[{"event_id":"a","source_url":"https://publisher.id/article"}]'
            bad = '[{"event_id":"b","source_url":"https://example.com/article"}]'
            (root / "qualitative_events.json").write_text(good)
            bundle = root / "regencies/x_qualitative_events.json"
            bundle.write_text(bad)
            result = audit(root)
            self.assertEqual((result["files"], result["records"], result["eligible_records"], result["withheld_records"]), (2, 2, 1, 1))
            self.assertEqual(bundle.read_text(), bad)

    def test_python_and_js_report_integrity_parity(self):
        node = shutil.which("node")
        if not node:
            self.skipTest("node executable not available")
        cases = [
            {"source_url": "https://publisher.co.id/berita/2026/01/12/banjir"},
            {"source_url": "https://172.15.0.1/article"},
            {"source_url": "https://172.32.0.1/article"},
            {"source_url": ""},
            {"source_url": "/relative/path"},
            {"source_url": "javascript:alert(1)"},
            {"source_url": "https://example.com/story"},
            {"source_url": "https://example.com./story"},
            {"source_url": "https://localhost./story"},
            {"source_url": "http://127.0.0.1/story"},
            {"source_url": "http://10.0.0.1/story"},
            {"source_url": "http://169.254.169.254/latest"},
            {"source_url": "http://192.168.0.1/story"},
            {"source_url": "http://172.16.0.1/story"},
            {"source_url": "http://172.31.255.255/story"},
            {"source_url": "http://0.0.0.0/story"},
            {"source_url": "http://[::1]/story"},
            {"source_url": "http://[::ffff:127.0.0.1]/story"},
            {"source_url": "https://publisher.co.id/"},
            {"source_url": "https://publisher.co.id/berita"},
            {
                "source_url": "https://publisher.id/main",
                "supporting_records": [{"source_url": "https://publisher.id/support"}],
            },
            {
                "source_url": "https://publisher.id/main",
                "supporting_records": [{"source_url": "https://example.com/bad-support"}],
            },
            {
                "source_url": "https://publisher.id/main",
                "supporting_records": [{"source_url": "http://127.0.0.1/bad-support"}],
            },
            {
                "source_url": "https://publisher.id/main",
                "supporting_records": {},
            },
        ]
        script = (
            "const integrity = require(process.argv[1]);"
            "const cases = JSON.parse(process.argv[2]);"
            "console.log(JSON.stringify(cases.map(item => integrity.isPublishable(item))));"
        )
        completed = subprocess.run(
            [node, "-e", script, str(ROOT / "site" / "report-integrity.js"), json.dumps(cases)],
            check=True,
            capture_output=True,
            text=True,
        )
        js_results = json.loads(completed.stdout)
        py_results = [not record_errors(case) for case in cases]
        self.assertEqual(py_results, js_results)
