"""
Core prediction, Platt calibration, threshold decision, confidence vs risk separation,
and interactive What-If simulation logic.
"""
from typing import Any, Dict, List, Optional
import numpy as np

from app.explainability.shap_explainer import build_explanation, logit
from app.models.registry import registry
from app.preprocessing.validator import validate_and_align_features


def _compute_confidence(raw_prob: float, calibrated_risk: float, threshold: float) -> Dict[str, Any]:
    """
    Distinguishes Prediction Confidence (certainty in the binary classification decision)
    from Calibrated Defect Risk (Platt-calibrated P(Defect | features)).
    """
    predicted_defective = raw_prob >= threshold
    # Calibrated class probability aligned with decision + threshold margin
    margin = abs(raw_prob - threshold)
    max_scale = max(threshold, 1.0 - threshold, 1e-6)
    margin_norm = min(1.0, margin / max_scale)
    calibrated_class_prob = calibrated_risk if predicted_defective else (1.0 - calibrated_risk)
    # Blend calibrated class certainty with normalized decision-boundary distance
    confidence = round(float(0.5 * calibrated_class_prob + 0.5 * (0.5 + 0.5 * margin_norm)), 4)
    return {
        "predictionConfidence": confidence,
        "thresholdMargin": round(float(margin), 4),
        "confidenceNote": (
            "Prediction Confidence measures how decisive the module's classification is relative to the decision threshold, "
            "whereas Calibrated Defect Risk is the Platt-calibrated probability that the module is defective."
        ),
    }


def predict_single(
    metrics: Dict[str, Any],
    dataset: str = "kc2",
    model_name: Optional[str] = None,
    strategy: Optional[str] = None,
    threshold_rule: str = "recommended",
    custom_threshold: Optional[float] = None,
) -> Dict[str, Any]:
    ds = dataset.lower().strip()
    if not model_name or not strategy:
        best = registry.resolve_best_for_dataset(ds)
        model_name = model_name or best["model"]
        strategy = strategy or best["strategy"]

    artifact = registry.load_artifact(ds, strategy, model_name)
    expected_features = artifact["feature_names"]
    X_row = validate_and_align_features(metrics, expected_features)

    fitted = artifact["fitted"]
    calibrator = artifact["calibrator"]

    if custom_threshold is not None:
        threshold = float(custom_threshold)
        applied_rule = "custom"
    elif threshold_rule == "0.5":
        threshold = 0.5
        applied_rule = "0.5"
    elif threshold_rule == "tuned":
        threshold = float(artifact["tuned_threshold"])
        applied_rule = "tuned"
    else:
        threshold = float(artifact["active_threshold"])
        applied_rule = artifact["recommended_rule"]

    raw_prob = float(fitted.predict_proba(X_row)[0, 1])
    calibrated_risk = float(calibrator.predict_proba(logit(np.array([raw_prob])).reshape(-1, 1))[0, 1])
    predicted_class = "Defective" if raw_prob >= threshold else "Non-Defective"

    conf = _compute_confidence(raw_prob, calibrated_risk, threshold)
    explanation = build_explanation(artifact, X_row, raw_prob, calibrated_risk, threshold)

    loc_val = max(float(X_row.iloc[0]["loc"]), 1.0)
    risk_density = round(float(calibrated_risk / loc_val), 6)

    return {
        "dataset": ds,
        "datasetLabel": ds.upper(),
        "modelName": artifact["model_name"],
        "imbalanceStrategy": artifact["strategy"],
        "thresholdRule": applied_rule,
        "decisionThreshold": round(threshold, 4),
        "tunedThreshold": round(float(artifact["tuned_threshold"]), 4),
        "predictedClass": predicted_class,
        "rawProbability": round(raw_prob, 4),
        "calibratedRisk": round(calibrated_risk, 4),
        "calibratedRiskPercent": round(calibrated_risk * 100.0, 2),
        "predictionConfidence": conf["predictionConfidence"],
        "predictionConfidencePercent": round(conf["predictionConfidence"] * 100.0, 2),
        "thresholdMargin": conf["thresholdMargin"],
        "confidenceNote": conf["confidenceNote"],
        "riskDensityPerLoc": risk_density,
        "featureOrder": expected_features,
        "extractedMetrics": {col: round(float(X_row.iloc[0][col]), 4) for col in expected_features},
        "shapExplanation": explanation,
        "whatIfResults": explanation["whatIfResults"],
    }


def simulate_what_if(
    metrics: Dict[str, Any],
    overrides: Dict[str, float],
    dataset: str,
    model_name: str,
    strategy: str,
    decision_threshold: Optional[float] = None,
) -> Dict[str, Any]:
    artifact = registry.load_artifact(dataset, strategy, model_name)
    expected_features = artifact["feature_names"]
    base_df = validate_and_align_features(metrics, expected_features)

    modified = dict(metrics)
    for k, v in overrides.items():
        modified[k] = v
    mod_df = validate_and_align_features(modified, expected_features)

    fitted = artifact["fitted"]
    calibrator = artifact["calibrator"]
    threshold = float(decision_threshold if decision_threshold is not None else artifact["active_threshold"])

    p_orig = float(fitted.predict_proba(base_df)[0, 1])
    c_orig = float(calibrator.predict_proba(logit(np.array([p_orig])).reshape(-1, 1))[0, 1])

    p_new = float(fitted.predict_proba(mod_df)[0, 1])
    c_new = float(calibrator.predict_proba(logit(np.array([p_new])).reshape(-1, 1))[0, 1])

    return {
        "originalCalibratedRisk": round(c_orig, 4),
        "newCalibratedRisk": round(c_new, 4),
        "riskDelta": round(c_new - c_orig, 4),
        "originalPredictedClass": "Defective" if p_orig >= threshold else "Non-Defective",
        "newPredictedClass": "Defective" if p_new >= threshold else "Non-Defective",
        "newRawProbability": round(p_new, 4),
        "decisionThreshold": round(threshold, 4),
    }
