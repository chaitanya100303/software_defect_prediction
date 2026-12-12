"""
Validates and aligns incoming feature dictionaries or CSV rows to the exact
normalized feature names and column order used during model training.
"""
from typing import Any, Dict, List
import math
import pandas as pd


ALIAS_MAP = {
    "loccodeandcomment": "locodeandcomment",
    "locodeandcomment": "loccodeandcomment",
    "v_g": "v_g_",
    "v_g_": "v_g",
    "ev_g": "ev_g_",
    "ev_g_": "ev_g",
    "iv_g": "iv_g_",
    "iv_g_": "iv_g",
}


def normalize_feature_name(name: str) -> str:
    return name.strip().lower().replace("(", "_").replace(")", "")


def validate_and_align_features(
    raw_metrics: Dict[str, Any],
    expected_features: List[str],
) -> pd.DataFrame:
    """
    Normalize keys identically to `load_dataset` in Defect_Prediction_Colab_v2.ipynb,
    resolve the KC2 `lOCodeAndComment` vs `locCodeAndComment` casing difference,
    validate all expected features exist and are finite numbers, and return a
    1-row DataFrame in the exact expected column order.
    """
    normalized: Dict[str, float] = {}
    for k, v in raw_metrics.items():
        nk = normalize_feature_name(str(k))
        try:
            val = float(v)
        except (TypeError, ValueError) as exc:
            raise ValueError(f"Metric '{k}' must be a valid number, got '{v}'.") from exc
        if math.isnan(val) or math.isinf(val):
            raise ValueError(f"Metric '{k}' must be a finite number.")
        normalized[nk] = val

    row = {}
    missing = []
    for feat in expected_features:
        if feat in normalized:
            row[feat] = normalized[feat]
        elif feat in ALIAS_MAP and ALIAS_MAP[feat] in normalized:
            row[feat] = normalized[ALIAS_MAP[feat]]
        else:
            missing.append(feat)

    if missing:
        raise ValueError(
            f"Missing required static metrics ({len(missing)}): {', '.join(missing)}. "
            f"Expected exact order: {', '.join(expected_features)}"
        )

    return pd.DataFrame([[row[f] for f in expected_features]], columns=expected_features)
