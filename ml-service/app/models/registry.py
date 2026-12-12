"""
Model artifact registry & experimental results loader.
"""
import json
import os
from functools import lru_cache
from typing import Any, Dict, List, Optional
import joblib
import pandas as pd

from app.config.settings import MODELS_DIR, RESULTS_DIR, ARTIFACTS_DIR


class ModelRegistry:
    def __init__(self):
        self._cache: Dict[str, Dict[str, Any]] = {}
        self._registry_meta: Optional[Dict[str, Any]] = None

    def is_ready(self) -> bool:
        return os.path.exists(os.path.join(ARTIFACTS_DIR, "registry.json"))

    def get_registry(self) -> Dict[str, Any]:
        reg_path = os.path.join(ARTIFACTS_DIR, "registry.json")
        if not os.path.exists(reg_path):
            raise FileNotFoundError(
                "Model registry not found. Run `python train_and_export.py` inside ml-service first."
            )
        if self._registry_meta is None:
            with open(reg_path, "r", encoding="utf-8") as f:
                self._registry_meta = json.load(f)
        return self._registry_meta

    def load_artifact(self, dataset: str, strategy: str, model_name: str) -> Dict[str, Any]:
        ds = dataset.lower().strip()
        strat = strategy.lower().strip()
        mdl = model_name.strip()
        key = f"{ds}__{strat}__{mdl}"
        if key not in self._cache:
            path = os.path.join(MODELS_DIR, f"{key}.joblib")
            if not os.path.exists(path):
                raise ValueError(
                    f"Model artifact not found for configuration ({ds}, {strat}, {mdl})."
                )
            self._cache[key] = joblib.load(path)
        return self._cache[key]

    def resolve_best_for_dataset(self, dataset: str) -> Dict[str, Any]:
        reg = self.get_registry()
        ds = dataset.lower().strip()
        if ds not in reg["datasets"]:
            raise ValueError(f"Unsupported dataset '{dataset}'. Supported: {list(reg['datasets'].keys())}")
        return reg["datasets"][ds]["deployed_best"]

    def _read_csv_records(self, filename: str) -> List[Dict[str, Any]]:
        path = os.path.join(RESULTS_DIR, filename)
        if not os.path.exists(path):
            return []
        df = pd.read_csv(path)
        return df.where(pd.notnull(df), None).to_dict(orient="records")

    def get_performance_data(self) -> Dict[str, Any]:
        reg = self.get_registry()
        return {
            "datasetSummary": self._read_csv_records("dataset_summary.csv"),
            "tableMeans": self._read_csv_records("table_means.csv"),
            "tableStd": self._read_csv_records("table_std.csv"),
            "bestOverall": self._read_csv_records("best_overall.csv"),
            "bestAt05": self._read_csv_records("best_at_0.5.csv"),
            "bestTuned": self._read_csv_records("best_tuned.csv"),
            "significanceTests": self._read_csv_records("significance_tests.csv"),
            "brierTests": self._read_csv_records("brier_tests.csv"),
            "effortAwareMeans": self._read_csv_records("effort_aware_means.csv"),
            "shapStability": self._read_csv_records("shap_stability.csv"),
            "datasets": reg["datasets"],
        }


registry = ModelRegistry()
