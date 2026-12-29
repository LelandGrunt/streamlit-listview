"""README must document the real V2 API and carry no stale scaffold text."""

import re
import sys
from pathlib import Path
from typing import cast

ROOT = Path(__file__).resolve().parent.parent
README = (ROOT / "README.md").read_text(encoding="utf-8")
PYPROJECT = (ROOT / "pyproject.toml").read_text(encoding="utf-8")

sys.path.insert(0, str(ROOT / "scripts"))
sys.path.insert(0, str(ROOT / "scripts" / "gif"))

import push_gate
import streamlit_listview
import verify_wheel
from scenarios import SCENARIOS
from streamlit_listview._texts import ENGLISH_TEXTS


def _first(pattern: str, text: str) -> str:
    m = re.search(pattern, text)
    assert m, f"no match for {pattern!r}"
    return cast(str, m.group(1))


def test_readme_does_not_promise_added_entries_come_back_as_strings():
    """Drift guard: an entry added via accept_new_options comes back in the
    type of the other options — a dict, an int, or the typed str. The feature
    list once still said "returned as the typed string", which contradicted
    the Return value section on the very page PyPI shows."""
    assert "returned as the typed string" not in README


def test_readme_does_not_say_unknown_ids_are_always_dropped():
    """Drift guard: under accept_new_options, an id that matches no option is
    kept as a new entry in the options' type, not dropped. The consequences
    paragraph under "Changing options later" once said it was dropped
    unconditionally, which contradicted the bullet list right above it."""
    assert "ids matching no option are dropped," not in README


def test_documents_core_new_api():
    for token in [
        "selection_mode",
        "accept_new_options",
        "pin_search",
        "collapsible_groups",
        "collapsed_groups",
        "Jump to default",  # jump-to-default described (Features section)
        "max_selections",
        "select_all",
        "show_grid_lines",
        "label_visibility",
        "key",
    ]:
        assert token in README, f"README missing {token!r}"


def test_readme_documents_every_public_param():
    """Drift guard: every public listview() parameter must be named in the
    README — in backticks, i.e. as documented API, not as an accidental
    substring (a bare `in README` check is vacuous for parameters that are
    ordinary English words: help, key, width, sort, label all appear in prose
    regardless). Derived from the live signature so a newly-added
    parameter cannot silently go undocumented (the failure mode that left
    select_all and show_grid_lines out of the README)."""
    import inspect

    from streamlit_listview import listview

    for name in inspect.signature(listview).parameters:
        assert f"`{name}`" in README, (
            f"README does not document the listview() parameter {name!r} "
            "(it must appear in backticks)"
        )


def test_readme_names_every_public_name():
    for name in streamlit_listview.__all__:
        assert f"`{name}`" in README or f"def {name}(" in README, name


def test_readme_documents_every_text_key():
    section = README.split("### Texts and languages", 1)[1].split("\n### ", 1)[0]
    for key, english in ENGLISH_TEXTS.items():
        assert f"`{key}`" in section, key
        assert english in section, english


def test_readme_collapses_the_translated_header_in_every_language():
    """pick_texts gives each user another header, or None for English, so a
    fixed name in collapsed_groups collapses the block for one language only."""
    section = README.split("### Texts and languages", 1)[1].split("\n### ", 1)[0]
    header = _first(r"(?m)^header = (.+)$", section)
    for texts, name in (({"ungrouped_label": "Sonstige"}, "Sonstige"), ({}, "Other")):
        assert eval(header, {"texts": texts}) == name
    assert eval(header, {"texts": None}) == "Other"
    assert "collapsed_groups=[header]" in section


def test_readme_python_examples_compile():
    """Syntax guard: every ```python fenced block in the README must compile —
    a typo'd example (stray comma, unclosed paren, v1-era API pseudo-code)
    would otherwise ship as copy-paste-broken documentation."""
    blocks = re.findall(r"```python\n(.*?)```", README, flags=re.DOTALL)
    assert blocks, "no ```python fenced blocks found in the README"
    for i, block in enumerate(blocks, start=1):
        try:
            compile(block, f"README.md python block #{i}", "exec")
        except SyntaxError as err:
            raise AssertionError(
                f"README.md python block #{i} does not compile: {err}\n{block}"
            ) from err


def test_version_matches_pyproject_and_no_stale_scaffold():
    """Drift guard: the README's dist-filename examples must show the version
    currently declared in [project].version, so a release bump that forgets
    the README fails here (release.yml runs this suite before building). The
    version badge is live — shields.io reads it from PyPI — so it cannot fall
    behind a release; only the project it queries can be wrong, and a wrong
    one would show some other package's version."""
    # The shared [project]-table parse (see verify_wheel.project_version) —
    # a third private regex for this field is how the copies drifted.
    version = verify_wheel.project_version(PYPROJECT)
    name = _first(r'(?m)^name\s*=\s*"([^"]+)"', PYPROJECT)

    assert re.search(rf"img\.shields\.io/pypi/v/{re.escape(name)}(?=[?)])", README)
    # The same two names the pre-push gate requires (push_gate.dist_names).
    for dist in push_gate.dist_names(version):
        assert dist in README
    assert "0.0.1" not in README  # stale expected-output filename
    assert "num_clicks" not in README  # stale scaffold snippet
    assert 'listview("World")' not in README


def test_badges_match_declared_floors_and_gates():
    """Drift guard: the static README badges must show the floors and gates
    actually declared in pyproject.toml (requires-python, the streamlit pin,
    fail_under, license) and the frontend vitest thresholds, so changing any
    of them without updating the badges fails here."""
    python_floor = _first(r'(?m)^requires-python\s*=\s*">=([^"]+)"', PYPROJECT)
    assert f"img.shields.io/badge/python-%E2%89%A5_{python_floor}-" in README

    streamlit_floor = _first(r'"streamlit\s*>=\s*([\d.]+)"', PYPROJECT)
    assert f"img.shields.io/badge/Streamlit-%E2%89%A5_{streamlit_floor}-" in README

    fail_under = _first(r"(?m)^fail_under\s*=\s*(\d+)", PYPROJECT)
    assert f"img.shields.io/badge/coverage-{fail_under}%25-" in README
    vitest = (ROOT / "streamlit_listview" / "frontend" / "vitest.config.ts").read_text(
        encoding="utf-8"
    )
    thresholds = re.findall(r"(?:statements|branches|functions|lines):\s*(\d+)", vitest)
    assert len(thresholds) == 4, "vitest coverage thresholds not found"
    for threshold in thresholds:
        assert threshold == fail_under, (
            "vitest coverage gate diverges from the README badge"
        )

    license_id = _first(r'(?m)^license\s*=\s*"([^"]+)"', PYPROJECT)
    # shields.io renders "_" as a space, so "Apache-2.0" is written "Apache_2.0"
    assert f"img.shields.io/badge/license-{license_id.replace('-', '_')}-" in README


def test_install_command_matches_distribution_name():
    """Drift guard: the documented install command must name the real
    distribution ([project].name) — `pip install listview` (a different,
    unrelated PyPI package) shipped in the README once already."""
    name = _first(r'(?m)^name\s*=\s*"([^"]+)"', PYPROJECT)
    assert f"uv pip install {name}" in README
    assert not re.search(r"pip install listview\b", README)


def test_notes_markdown_and_theming():
    assert "Markdown" in README
    # LaTeX/KaTeX intentionally unsupported (spec decision)
    assert "LaTeX" in README or "KaTeX" in README
    assert "--st-" in README  # theming via Streamlit CSS variables


TOUR = "listview-tour.gif"


def test_readme_gallery_matches_the_gallery_scenarios():
    """The README opens with the tour and links every other gallery GIF; each
    linked GIF exists, and assets/ holds no GIF that nothing writes.

    The hero GIF, today the only gallery GIF, is the exception: the README no
    longer shows it, but the project pages of released versions link it at HEAD,
    so it stays."""
    hero = SCENARIOS["hero"]
    gallery = {s.gif_file for s in SCENARIOS.values() if s.gallery}
    linked = set(re.findall(r"/assets/(listview-[\w-]+\.gif)", README))
    committed = {path.name for path in (ROOT / "assets").glob("*.gif")}
    assert linked == gallery - {hero.gif_file} | {TOUR}
    assert committed == gallery | {TOUR}
    assert README.index(TOUR) < README.index("## Why listview?")
