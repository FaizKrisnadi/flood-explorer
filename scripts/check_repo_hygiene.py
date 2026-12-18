from __future__ import annotations

import subprocess
from html.parser import HTMLParser
from pathlib import Path, PurePosixPath


PROJECT_ROOT = Path(__file__).resolve().parents[1]
DISALLOWED_NAMES = {".DS_Store", "Thumbs.db"}
DISALLOWED_DIRS = {"__pycache__", ".pytest_cache", ".wrangler"}
DISALLOWED_SUFFIXES = {".pyc", ".pyo"}
ALLOWED_SITE_HTML_ENTRYPOINTS = {"site/index.html"}


class _ExternalAssetParser(HTMLParser):
    def __init__(self) -> None:
        super().__init__()
        self.unpinned: list[str] = []

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        attr_map = {key.lower(): (value or "").strip() for key, value in attrs}
        if tag == "script":
            src = attr_map.get("src", "")
            if src.startswith(("http://", "https://", "//")) and not attr_map.get("integrity"):
                self.unpinned.append(f"<script src={src!r}> missing integrity attribute")
        elif tag == "link":
            rel_tokens = set(attr_map.get("rel", "").lower().split())
            href = attr_map.get("href", "")
            if (
                rel_tokens & {"stylesheet", "modulepreload"}
                and href.startswith(("http://", "https://", "//"))
                and not attr_map.get("integrity")
            ):
                self.unpinned.append(f"<link href={href!r}> missing integrity attribute")


def list_repo_paths(root: Path) -> list[str]:
    try:
        result = subprocess.run(
            ["git", "-C", str(root), "ls-files", "--cached", "--others", "--exclude-standard"],
            check=True,
            capture_output=True,
            text=True,
        )
    except (FileNotFoundError, subprocess.CalledProcessError):
        return []
    return [
        line.strip()
        for line in result.stdout.splitlines()
        if line.strip() and ((root / line.strip()).exists() or (root / line.strip()).is_symlink())
    ]


def find_disallowed_paths(paths: list[str]) -> list[str]:
    violations: list[str] = []
    for raw_path in paths:
        posix = PurePosixPath(raw_path)
        parts = posix.parts
        name = parts[-1] if parts else raw_path
        if name in DISALLOWED_NAMES:
            violations.append(raw_path)
            continue
        if any(part in DISALLOWED_DIRS for part in parts):
            violations.append(raw_path)
            continue
        if any(part.startswith(".venv") for part in parts):
            violations.append(raw_path)
            continue
        if Path(name).suffix in DISALLOWED_SUFFIXES:
            violations.append(raw_path)
            continue
        if parts and parts[0] == "site" and posix.suffix.lower() in {".html", ".htm"}:
            if posix.as_posix() not in ALLOWED_SITE_HTML_ENTRYPOINTS:
                violations.append(raw_path)
    return sorted(set(violations))


def find_unpinned_site_html(root: Path, paths: list[str]) -> list[str]:
    violations: list[str] = []
    for raw_path in paths:
        posix = PurePosixPath(raw_path)
        if not posix.parts or posix.parts[0] != "site" or posix.suffix.lower() not in {".html", ".htm"}:
            continue
        file_path = root / raw_path
        if not file_path.is_file():
            continue
        parser = _ExternalAssetParser()
        parser.feed(file_path.read_text(encoding="utf-8"))
        for issue in parser.unpinned:
            violations.append(f"{raw_path}: {issue}")
    return sorted(set(violations))


def main() -> int:
    repo_paths = list_repo_paths(PROJECT_ROOT)
    violations = find_disallowed_paths(repo_paths)
    unpinned = find_unpinned_site_html(PROJECT_ROOT, repo_paths)
    if violations or unpinned:
        if violations:
            print("Disallowed files are present in the git-visible worktree:")
            for path in violations:
                print(f"- {path}")
        if unpinned:
            print("Unpinned external assets found in site HTML:")
            for item in unpinned:
                print(f"- {item}")
        return 1
    print("Repo hygiene check passed.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
