# e2e/test_icons_dark.py
"""The row icons again, under the dark theme."""

from e2e.test_icons import *  # the same tests, re-collected
from e2e.test_icons import APP_FILE  # noqa: F401 — read by the conftest

EXTRA_ARGS = ["--theme.base", "dark"]
