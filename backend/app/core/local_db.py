from datetime import datetime
import json
from pathlib import Path
import threading
from typing import Any, Dict, List, Optional
import uuid


def _json_default(obj: Any) -> str:
    if isinstance(obj, datetime):
        return obj.isoformat()
    return str(obj)


class LocalCursor:
    def __init__(self, docs: List[Dict[str, Any]]):
        self._docs = docs

    def sort(self, key: str, direction: int = 1) -> "LocalCursor":
        reverse = direction == -1
        self._docs.sort(key=lambda d: str(d.get(key, "")), reverse=reverse)
        return self

    def skip(self, n: int) -> "LocalCursor":
        self._docs = self._docs[n:]
        return self

    def limit(self, n: int) -> "LocalCursor":
        self._docs = self._docs[:n]
        return self

    async def to_list(self, length: Optional[int] = None) -> List[Dict[str, Any]]:
        if length is not None:
            return self._docs[:length]
        return list(self._docs)


class LocalCollection:
    def __init__(self, name: str, db: "LocalMongoDatabase"):
        self._name = name
        self._db = db

    @staticmethod
    def _matches(doc: Dict[str, Any], query: Dict[str, Any]) -> bool:
        for k, v in query.items():
            if k == "$or":
                if not any(LocalCollection._matches(doc, sub) for sub in v):
                    return False
            elif isinstance(v, dict) and "$in" in v:
                if doc.get(k) not in v["$in"]:
                    return False
            elif doc.get(k) != v:
                return False
        return True

    async def create_index(self, *args, **kwargs) -> None:
        return None

    async def find_one(self, query: Dict[str, Any]) -> Optional[Dict[str, Any]]:
        with self._db.lock:
            for doc in self._db.collections[self._name].values():
                if self._matches(doc, query):
                    return dict(doc)
        return None

    def find(self, query: Dict[str, Any]) -> LocalCursor:
        with self._db.lock:
            matched = [
                dict(d)
                for d in self._db.collections[self._name].values()
                if self._matches(d, query)
            ]
        return LocalCursor(matched)

    async def count_documents(self, query: Dict[str, Any]) -> int:
        with self._db.lock:
            return sum(
                1
                for d in self._db.collections[self._name].values()
                if self._matches(d, query)
            )

    async def insert_one(self, doc: Dict[str, Any]) -> None:
        with self._db.lock:
            d = json.loads(json.dumps(doc, default=_json_default))
            doc_id = str(d.get("_id") or uuid.uuid4())
            d["_id"] = doc_id
            self._db.collections[self._name][doc_id] = d
            self._db.save()

    async def update_one(
        self,
        query: Dict[str, Any],
        update: Dict[str, Any],
        upsert: bool = False,
    ) -> None:
        with self._db.lock:
            col = self._db.collections[self._name]
            target_id = None
            for doc_id, doc in col.items():
                if self._matches(doc, query):
                    target_id = doc_id
                    break

            patch = json.loads(json.dumps(update.get("$set", {}), default=_json_default))
            if target_id is not None:
                col[target_id].update(patch)
                self._db.save()
            elif upsert:
                doc_id = str(patch.get("_id") or uuid.uuid4())
                patch["_id"] = doc_id
                col[doc_id] = patch
                self._db.save()

    async def delete_one(self, query: Dict[str, Any]) -> None:
        with self._db.lock:
            col = self._db.collections[self._name]
            for doc_id, doc in list(col.items()):
                if self._matches(doc, query):
                    col.pop(doc_id, None)
                    self._db.save()
                    return

    async def delete_many(self, query: Dict[str, Any]) -> None:
        with self._db.lock:
            col = self._db.collections[self._name]
            keys = [doc_id for doc_id, doc in col.items() if self._matches(doc, query)]
            if keys:
                for k in keys:
                    col.pop(k, None)
                self._db.save()


class LocalMongoDatabase:
    """
    Lightweight persistent JSON-backed MongoDB-compatible store.
    Used automatically when no MongoDB server is reachable locally.
    """

    def __init__(self, storage_path: Optional[Path] = None):
        default_path = Path(__file__).resolve().parents[2] / "data" / "local_db.json"
        self.storage_path = storage_path or default_path
        self.storage_path.parent.mkdir(parents=True, exist_ok=True)
        self.lock = threading.Lock()
        self.collections: Dict[str, Dict[str, Dict[str, Any]]] = {
            "users": {},
            "documents": {},
            "screening_results": {},
        }
        self._load()

    def _load(self) -> None:
        if self.storage_path.exists():
            try:
                raw = json.loads(self.storage_path.read_text(encoding="utf-8"))
                if isinstance(raw, dict):
                    for k, v in raw.items():
                        if isinstance(v, dict):
                            self.collections[k] = v
            except Exception:
                pass

    def save(self) -> None:
        self.storage_path.write_text(
            json.dumps(self.collections, indent=2, default=_json_default),
            encoding="utf-8",
        )

    def __getitem__(self, name: str) -> LocalCollection:
        with self.lock:
            self.collections.setdefault(name, {})
        return LocalCollection(name, self)
