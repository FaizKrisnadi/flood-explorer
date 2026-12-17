from __future__ import annotations

import sys
import tempfile
import unittest
from pathlib import Path

sys.path.append(str(Path(__file__).resolve().parents[1] / "scripts"))

from check_repo_hygiene import find_disallowed_paths, find_unpinned_site_html  # noqa: E402
from validate_readme_links import validate_markdown_links  # noqa: E402


class RepoValidationScriptsTest(unittest.TestCase):
    def test_find_disallowed_paths_flags_cache_local_junk_and_legacy_site_html(self) -> None:
        violations = find_disallowed_paths(
            [
                "README.md",
                "site/index.html",
                "site/index-v1.html",
                "tests/__pycache__/test_sample.pyc",
                "site/.DS_Store",
                ".venv/bin/python",
            ]
        )
        self.assertEqual(
            violations,
            [
                ".venv/bin/python",
                "site/.DS_Store",
                "site/index-v1.html",
                "tests/__pycache__/test_sample.pyc",
            ],
        )

    def test_find_unpinned_site_html_flags_missing_sri_and_accepts_pinned_assets(self) -> None:
        with tempfile.TemporaryDirectory() as temp_dir:
            root = Path(temp_dir)
            site_dir = root / "site"
            site_dir.mkdir()
            (site_dir / "index.html").write_text(
                (
                    '<link rel="stylesheet" href="https://unpkg.com/a.css" integrity="sha384-abc" crossorigin="anonymous">'
                    '<script src="https://cdn.jsdelivr.net/npm/a.js" integrity="sha384-def" crossorigin="anonymous"></script>'
                    '<script src="https://unpkg.com/unpinned.js"></script>'
                ),
                encoding="utf-8",
            )
            issues = find_unpinned_site_html(root, ["site/index.html"])
            self.assertEqual(len(issues), 1)
            self.assertIn("https://unpkg.com/unpinned.js", issues[0])

    def test_validate_markdown_links_accepts_existing_local_links(self) -> None:
        with tempfile.TemporaryDirectory() as temp_dir:
            root = Path(temp_dir)
            docs = root / "docs"
            docs.mkdir()
            (docs / "guide.md").write_text("# Guide Title\n", encoding="utf-8")
            readme = root / "README.md"
            readme.write_text(
                "# Home\n\n[Guide](docs/guide.md#guide-title)\n![Preview](docs/guide.md)\n[Section](#home)\n",
                encoding="utf-8",
            )

            self.assertEqual(validate_markdown_links(readme), [])

    def test_validate_markdown_links_flags_missing_target(self) -> None:
        with tempfile.TemporaryDirectory() as temp_dir:
            readme = Path(temp_dir) / "README.md"
            readme.write_text("# Home\n\n[Missing](docs/missing.md)\n", encoding="utf-8")
            errors = validate_markdown_links(readme)
            self.assertEqual(len(errors), 1)
            self.assertIn("docs/missing.md", errors[0])


if __name__ == "__main__":
    unittest.main()
