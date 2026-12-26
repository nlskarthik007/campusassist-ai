"""Environment settings, paths, and multi-campus allow-list."""

import json
import os
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any


ROOT_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT_DIR / "data"


@dataclass(frozen=True)
class Settings:
    llm_api_key: str = field(default_factory=lambda: os.getenv("LLM_API_KEY", ""))
    redis_url: str = field(
        default_factory=lambda: os.getenv("REDIS_URL", "redis://localhost:6379/0")
    )
    default_campus_id: str = field(
        default_factory=lambda: os.getenv("DEFAULT_CAMPUS_ID", "hyd_main")
    )
    allowed_campuses: frozenset[str] = frozenset({"hyd_main", "vizag_main", "blr_main"})
    sample_docs_path: Path = DATA_DIR / "sample_docs.json"
    fallback_links_path: Path = DATA_DIR / "fallback_links.json"


settings = Settings()


class InMemoryDataStore:
    """In-memory circular and fallback link store loaded from `data/` JSON files."""

    def __init__(self) -> None:
        self.docs: list[dict[str, Any]] = []
        self.fallback_links: dict[str, list[dict[str, Any]]] = {}
        self.reload()

    def reload(self) -> None:
        self.docs = json.loads(settings.sample_docs_path.read_text(encoding="utf-8"))
        self.fallback_links = json.loads(
            settings.fallback_links_path.read_text(encoding="utf-8")
        )


data_store = InMemoryDataStore()
