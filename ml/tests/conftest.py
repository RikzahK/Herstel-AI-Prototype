import sys
from pathlib import Path
import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from herstel_ml.train import build  # noqa: E402


@pytest.fixture(scope="session")
def built(tmp_path_factory):
    d = tmp_path_factory.mktemp("run1")
    return build(d / "out", seed=12345, n=8000, data_dir=d / "data", sklearn_dir=d / "sk"), d


@pytest.fixture(scope="session")
def built_again(tmp_path_factory):
    d = tmp_path_factory.mktemp("run2")
    return build(d / "out", seed=12345, n=8000, data_dir=d / "data", sklearn_dir=d / "sk"), d
