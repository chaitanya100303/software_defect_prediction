from typing import Any, Dict, List, Optional
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from app.config.settings import DEFAULT_RISK_BANDS, METRIC_METADATA, SUPPORTED_SOURCE_LANGUAGES
from app.extraction.clike_metrics import extract_clike_metrics
from app.extraction.line_risk import analyze_source_lines
from app.extraction.python_metrics import extract_python_metrics
from app.models.registry import registry
from app.prediction.predictor import predict_single, simulate_what_if

router = APIRouter()


class ExtractRequest(BaseModel):
    language: str = Field(..., description="Programming language identifier, e.g. 'python'")
    filename: str = Field(..., description="Original filename")
    sourceCode: str = Field(..., description="Source code text")


class PredictRequest(BaseModel):
    metrics: Dict[str, Any]
    dataset: str = "kc2"
    modelName: Optional[str] = None
    strategy: Optional[str] = None
    thresholdRule: str = "recommended"
    customThreshold: Optional[float] = None


class BatchPredictRequest(BaseModel):
    rows: List[Dict[str, Any]]
    dataset: str = "kc2"
    modelName: Optional[str] = None
    strategy: Optional[str] = None
    thresholdRule: str = "recommended"


class WhatIfRequest(BaseModel):
    metrics: Dict[str, Any]
    overrides: Dict[str, float]
    dataset: str
    modelName: str
    strategy: str
    decisionThreshold: Optional[float] = None


class LineRiskRequest(BaseModel):
    language: str
    sourceCode: str
    positiveShapMetrics: Optional[List[str]] = None


@router.get("/health")
def health():
    return {
        "status": "ok",
        "service": "DefectLens ML Service",
        "artifactsReady": registry.is_ready(),
    }


@router.get("/models")
def get_models():
    try:
        reg = registry.get_registry()
        return {
            "ready": True,
            "datasets": reg["datasets"],
            "models": reg["models"],
            "strategies": reg["strategies"],
            "configs": reg["configs"],
            "metricMetadata": METRIC_METADATA,
            "supportedSourceLanguages": SUPPORTED_SOURCE_LANGUAGES,
            "defaultRiskBands": DEFAULT_RISK_BANDS,
        }
    except FileNotFoundError as exc:
        return {
            "ready": False,
            "error": str(exc),
            "supportedSourceLanguages": SUPPORTED_SOURCE_LANGUAGES,
            "defaultRiskBands": DEFAULT_RISK_BANDS,
        }


@router.get("/models/performance")
def get_performance():
    try:
        return registry.get_performance_data()
    except FileNotFoundError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc


@router.post("/extract-metrics")
def extract_metrics(req: ExtractRequest):
    lang = req.language.lower().strip()
    try:
        if lang == "python":
            metrics = extract_python_metrics(req.sourceCode)
        elif lang in ("c", "cpp", "java", "javascript", "typescript"):
            norm_lang = "javascript" if lang == "typescript" else lang
            metrics = extract_clike_metrics(req.sourceCode, norm_lang)
        else:
            raise HTTPException(
                status_code=400,
                detail=(
                    f"Static metric extraction for '{req.language}' is not implemented. "
                    "Supported languages: Python (.py), C (.c/.h), C++ (.cpp/.hpp), Java (.java), and JavaScript/TypeScript (.js/.ts)."
                ),
            )
        return {
            "language": lang,
            "filename": req.filename,
            "metrics": metrics,
            "metricCount": len(metrics),
        }
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.post("/predict")
def predict(req: PredictRequest):
    try:
        return predict_single(
            metrics=req.metrics,
            dataset=req.dataset,
            model_name=req.modelName,
            strategy=req.strategy,
            threshold_rule=req.thresholdRule,
            custom_threshold=req.customThreshold,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except FileNotFoundError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc


@router.post("/predict/batch")
def predict_batch(req: BatchPredictRequest):
    if not req.rows:
        raise HTTPException(status_code=400, detail="CSV contains no metric rows.")
    if len(req.rows) > 200:
        raise HTTPException(status_code=400, detail="Batch prediction is limited to 200 rows per request.")
    results = []
    for idx, row in enumerate(req.rows, start=1):
        try:
            pred = predict_single(
                metrics=row,
                dataset=req.dataset,
                model_name=req.modelName,
                strategy=req.strategy,
                threshold_rule=req.thresholdRule,
            )
            pred["rowNumber"] = idx
            results.append(pred)
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=f"Row {idx}: {exc}") from exc

    ranked = sorted(results, key=lambda r: r["riskDensityPerLoc"], reverse=True)
    return {"count": len(results), "results": results, "effortRankedOrder": [r["rowNumber"] for r in ranked]}


@router.post("/what-if")
def what_if(req: WhatIfRequest):
    try:
        return simulate_what_if(
            metrics=req.metrics,
            overrides=req.overrides,
            dataset=req.dataset,
            model_name=req.modelName,
            strategy=req.strategy,
            decision_threshold=req.decisionThreshold,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.post("/analyze-lines")
def analyze_lines(req: LineRiskRequest):
    lang = req.language.lower().strip()
    if lang not in ("python", "c", "cpp", "java", "javascript", "typescript"):
        raise HTTPException(status_code=400, detail=f"Unsupported language '{req.language}' for line analysis.")
    return analyze_source_lines(req.sourceCode, lang, req.positiveShapMetrics)
