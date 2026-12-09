"""Isolated ML screening subprocess runner to keep web worker RSS bounded on 512 MB hosts."""

import asyncio
import json
import os
import sys
from pathlib import Path

os.environ.setdefault("OMP_NUM_THREADS", "1")
os.environ.setdefault("OPENBLAS_NUM_THREADS", "1")
os.environ.setdefault("MALLOC_ARENA_MAX", "2")

_BACKEND_DIR = Path(__file__).resolve().parents[2]
_REPO_ROOT = _BACKEND_DIR.parent
for _p in (str(_REPO_ROOT), str(_BACKEND_DIR)):
    if _p not in sys.path:
        sys.path.insert(0, _p)

RESULT_MARKER = "__VERIFAI_ML_RESULT__:"


async def _run(image_path: str, doc_type_hint: str) -> dict:
    from app.services.ml_service import ml_service

    ml_service.load_models()
    hint = None if doc_type_hint in ("", "none", "None", "unknown") else doc_type_hint
    return await ml_service._analyze_in_process(image_path, document_type_hint=hint)


def main() -> int:
    if len(sys.argv) < 2:
        sys.stderr.write("Usage: python -m app.services.ml_worker <image_path> [document_type_hint]\n")
        return 2

    image_path = sys.argv[1]
    doc_type_hint = sys.argv[2] if len(sys.argv) > 2 else ""
    try:
        result = asyncio.run(_run(image_path, doc_type_hint))
        sys.stdout.write(f"\n{RESULT_MARKER}{json.dumps(result)}\n")
        sys.stdout.flush()
        return 0
    except Exception as exc:
        sys.stderr.write(f"ml_worker error ({type(exc).__name__}): {exc}\n")
        sys.stderr.flush()
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
