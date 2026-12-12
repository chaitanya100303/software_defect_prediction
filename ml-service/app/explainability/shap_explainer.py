"""
SHAP explainability, empirical percentiles, developer-friendly explanations,
actionable suggestions, and What-If counterfactuals matching Defect_Prediction_Colab_v2.ipynb.
"""
from typing import Any, Dict, List
import numpy as np
import pandas as pd
import shap
from sklearn.linear_model import LogisticRegression

from app.config.settings import METRIC_METADATA


def logit(p: np.ndarray) -> np.ndarray:
    p = np.clip(p, 1e-6, 1.0 - 1e-6)
    return np.log(p / (1.0 - p))


def compute_percentile(sorted_values: List[float], value: float) -> float:
    if not sorted_values:
        return 0.5
    arr = np.asarray(sorted_values, dtype=float)
    rank = np.searchsorted(arr, value, side="right")
    return round(float(rank / len(arr)), 3)


def compute_shap_values(artifact: Dict[str, Any], X_row: pd.DataFrame):
    fitted = artifact["fitted"]
    sc = fitted.named_steps["scaler"]
    model = fitted.named_steps["model"]
    cols = artifact["feature_names"]

    X_scaled = pd.DataFrame(sc.transform(X_row[cols]), columns=cols)
    if isinstance(model, LogisticRegression):
        bg = artifact["background_scaled"]
        explainer = shap.Explainer(model, bg)
        exp = explainer(X_scaled)
    else:
        explainer = shap.TreeExplainer(model)
        exp = explainer(X_scaled, check_additivity=False)

    values = np.asarray(exp.values)
    base = np.asarray(exp.base_values)
    if values.ndim == 3:
        values = values[..., 1]
        base = base[..., 1] if base.ndim > 1 else base

    shap_vec = values[0].astype(float)
    base_val = float(np.broadcast_to(base, (1,))[0])
    return shap_vec, base_val


def _suggestion_for_metric(feature: str, value: float, clean_med: float) -> str:
    if feature in ("v_g", "v_g_", "branchcount"):
        return (
            f"Cyclomatic/branch complexity ({value:.1f} vs clean median {clean_med:.1f}) is elevated. "
            "Extract nested conditionals into smaller helper functions or early-return guard clauses."
        )
    if feature in ("ev_g", "ev_g_"):
        return (
            f"Essential complexity ({value:.1f} vs clean median {clean_med:.1f}) indicates unstructured control flow. "
            "Replace multiple loop breaks/continues or scattered returns with structured single-entry/exit blocks."
        )
    if feature in ("iv_g", "iv_g_"):
        return (
            f"Design complexity ({value:.1f} vs clean median {clean_med:.1f}) reflects dense call-coupled branches. "
            "Decouple module responsibilities and isolate external call logic behind cohesive interfaces."
        )
    if feature in ("loc", "locode"):
        return (
            f"Module size ({value:.1f} vs clean median {clean_med:.1f}) is high. "
            "Decompose this module into smaller, single-responsibility units to lower inspection and testing burden."
        )
    if feature in ("n", "v", "d", "e", "b", "t", "total_op", "total_opnd", "uniq_op", "uniq_opnd"):
        return (
            f"Halstead metric '{feature}' ({value:.2f} vs clean median {clean_med:.2f}) signals dense operator/operand usage. "
            "Simplify complex expressions, introduce meaningful intermediate variables, and reduce duplicate logic."
        )
    if feature in ("locomment", "loccodeandcomment", "locodeandcomment"):
        return (
            f"Comment ratio/count ({value:.1f} vs clean median {clean_med:.1f}) differs from typical clean modules. "
            "Ensure non-obvious invariants, edge cases, and preconditions are clearly documented."
        )
    if feature == "l":
        return (
            f"Halstead program level ({value:.3f} vs clean median {clean_med:.3f}) is low, indicating higher implementation difficulty. "
            "Break complex multi-step operations into higher-level abstractions."
        )
    return (
        f"Metric '{feature}' ({value:.2f}) differs noticeably from the non-defective training median ({clean_med:.2f}); "
        "review this dimension during code inspection."
    )


def build_explanation(
    artifact: Dict[str, Any],
    X_row: pd.DataFrame,
    raw_prob: float,
    calibrated_risk: float,
    threshold: float,
) -> Dict[str, Any]:
    cols = artifact["feature_names"]
    clean_median = artifact["clean_median"]
    defect_median = artifact["defect_median"]
    quantiles = artifact["feature_quantiles"]
    fitted = artifact["fitted"]
    calibrator = artifact["calibrator"]

    shap_vec, base_val = compute_shap_values(artifact, X_row)

    features_detail = []
    for idx, col in enumerate(cols):
        meta = METRIC_METADATA.get(col, {"label": col, "group": "Metric", "description": col})
        val = float(X_row.iloc[0][col])
        sv = float(shap_vec[idx])
        pct = compute_percentile(quantiles.get(col, []), val)
        features_detail.append({
            "feature": col,
            "label": meta["label"],
            "group": meta["group"],
            "description": meta["description"],
            "value": round(val, 4),
            "percentile": pct,
            "cleanMedian": round(float(clean_median[col]), 4),
            "defectMedian": round(float(defect_median[col]), 4),
            "shapValue": round(sv, 5),
            "absShap": round(abs(sv), 5),
            "direction": "increases_risk" if sv > 0 else ("decreases_risk" if sv < 0 else "neutral"),
        })

    features_sorted = sorted(features_detail, key=lambda x: x["absShap"], reverse=True)
    top_five = features_sorted[:5]

    # Top 3 positive SHAP contributors for What-If (matching analysis.py)
    pos_indices = [j for j in np.argsort(-shap_vec)[:5] if shap_vec[j] > 0]
    what_if_results = []
    suggestions = []

    for j in pos_indices:
        col = cols[j]
        cur_val = float(X_row.iloc[0][col])
        target_val = float(clean_median[col])
        if cur_val != target_val and len(what_if_results) < 3:
            xm = X_row.copy()
            xm[col] = target_val
            p_new = float(fitted.predict_proba(xm)[0, 1])
            p_cal_new = float(calibrator.predict_proba(logit(np.array([p_new])).reshape(-1, 1))[0, 1])
            meta = METRIC_METADATA.get(col, {"label": col})
            what_if_results.append({
                "feature": col,
                "label": meta["label"],
                "currentValue": round(cur_val, 4),
                "targetValue": round(target_val, 4),
                "currentCalibratedRisk": round(calibrated_risk, 4),
                "newCalibratedRisk": round(p_cal_new, 4),
                "riskDelta": round(p_cal_new - calibrated_risk, 4),
                "newPredictedClass": "Defective" if p_new >= threshold else "Non-Defective",
            })
        if len(suggestions) < 4 and cur_val > target_val * 1.1:
            suggestions.append(_suggestion_for_metric(col, cur_val, target_val))

    if not suggestions:
        for item in top_five[:3]:
            if item["shapValue"] > 0:
                suggestions.append(_suggestion_for_metric(item["feature"], item["value"], item["cleanMedian"]))

    if not suggestions:
        suggestions.append(
            "Static complexity and Halstead metrics are within typical non-defective ranges. "
            "Continue standard unit testing and peer review before release."
        )

    pos_names = [f["label"] for f in top_five if f["shapValue"] > 0][:3]
    neg_names = [f["label"] for f in top_five if f["shapValue"] < 0][:2]
    status_word = "above" if raw_prob >= threshold else "below"
    summary_parts = [
        f"The model placed this module {status_word} its tuned decision threshold ({threshold:.2f}) "
        f"with a calibrated defect risk of {calibrated_risk * 100:.1f}%."
    ]
    if pos_names:
        summary_parts.append(f"Primary metrics pushing the model's risk estimate upward: {', '.join(pos_names)}.")
    if neg_names:
        summary_parts.append(f"Metrics offsetting the risk estimate downward: {', '.join(neg_names)}.")
    summary_parts.append(
        "Note: SHAP attributions describe how the trained model weighed these static metrics; "
        "they explain model reasoning and do not prove that any individual metric caused a defect."
    )

    return {
        "shapUnit": artifact["shap_unit"],
        "baseValue": round(base_val, 5),
        "features": features_sorted,
        "topFive": top_five,
        "plainLanguageSummary": " ".join(summary_parts),
        "suggestions": suggestions,
        "whatIfResults": what_if_results,
        "causalDisclaimer": (
            "SHAP values explain how the trained model combined the extracted static metrics to produce its prediction; "
            "they indicate statistical feature attribution within the model and do not prove causal defect generation."
        ),
    }
