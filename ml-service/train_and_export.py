"""
Train, evaluate, and export DefectLens ML models and real experimental results
following Defect_Prediction_Colab_v2.ipynb exactly.
"""
import json
import os
import warnings

os.environ.setdefault("OMP_NUM_THREADS", "1")
os.environ.setdefault("MKL_NUM_THREADS", "1")
os.environ.setdefault("OPENBLAS_NUM_THREADS", "1")

import joblib
import numpy as np
import pandas as pd
from joblib import Parallel, delayed
from scipy.stats import spearmanr, wilcoxon
from sklearn.base import clone
from sklearn.ensemble import RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    accuracy_score,
    brier_score_loss,
    f1_score,
    make_scorer,
    matthews_corrcoef,
    precision_score,
    recall_score,
    roc_auc_score,
)
from sklearn.model_selection import GridSearchCV, RepeatedStratifiedKFold, StratifiedKFold, cross_val_predict
from sklearn.preprocessing import StandardScaler
from imblearn.over_sampling import SMOTE
from imblearn.pipeline import Pipeline
from xgboost import XGBClassifier
import shap

warnings.filterwarnings("ignore")

SEED, N_SPLITS, N_REPEATS = 42, 5, 2
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = os.path.join(BASE_DIR, "data")
ARTIFACTS_DIR = os.path.join(BASE_DIR, "artifacts")
MODELS_DIR = os.path.join(ARTIFACTS_DIR, "models")
RESULTS_DIR = os.path.join(ARTIFACTS_DIR, "results")

os.makedirs(MODELS_DIR, exist_ok=True)
os.makedirs(RESULTS_DIR, exist_ok=True)

STRATEGIES = ["original", "smote", "class_weighted"]
MODELS = ["LogisticRegression", "RandomForest", "XGBoost"]
NAMES = ["cm1", "pc1", "kc1", "kc2"]
LABELS = {"defects", "problems", "defective", "bug", "label", "class"}
THRESHOLDS = np.round(np.arange(0.05, 0.951, 0.01), 2)

GRIDS = {
    "LogisticRegression": {"model__C": [0.01, 0.1, 1, 10]},
    "RandomForest": {"model__max_depth": [None, 10], "model__min_samples_leaf": [1, 3]},
    "XGBoost": {"model__max_depth": [3, 6], "model__learning_rate": [0.05, 0.1]},
}


def load_dataset(path: str):
    df = pd.read_csv(path)
    df.columns = [c.strip() for c in df.columns]
    label_col = [c for c in df.columns if c.lower() in LABELS][0]
    y = df[label_col].astype(str).str.strip().str.lower().isin(["true", "yes", "1", "y"]).astype(int)
    X = df.drop(columns=[label_col] + [c for c in df.columns if c.lower() == "id"])
    X = X.apply(pd.to_numeric, errors="coerce")
    X.columns = [c.lower().replace("(", "_").replace(")", "") for c in X.columns]
    raw_n, raw_pos = len(X), int(y.sum())
    X = X.fillna(X.median())
    full = pd.concat([X, y.rename("y")], axis=1)
    full["source_row"] = np.arange(1, len(full) + 1)
    full = full.drop_duplicates(subset=[c for c in full.columns if c != "source_row"]).reset_index(drop=True)
    feats = [c for c in full.columns if c not in ("y", "source_row")]
    g = full.groupby(feats)["y"].nunique()
    conflict_keys = g[g > 1].index
    in_conflict = full.set_index(feats).index.isin(conflict_keys)
    info = dict(
        raw_modules=raw_n,
        raw_defective=raw_pos,
        clean_modules=len(full),
        clean_defective=int(full["y"].sum()),
        conflicting_groups=int(len(conflict_keys)),
        conflicting_rows=int(in_conflict.sum()),
    )
    return full[feats], full["y"], full["source_row"], info


def make_model(model_name: str, strategy: str, y_train, seed: int):
    weighted = strategy == "class_weighted"
    if model_name == "LogisticRegression":
        return LogisticRegression(max_iter=3000, class_weight="balanced" if weighted else None, random_state=seed)
    if model_name == "RandomForest":
        return RandomForestClassifier(
            n_estimators=200,
            class_weight="balanced" if weighted else None,
            random_state=seed,
            n_jobs=1,
        )
    pos = int(y_train.sum())
    neg = len(y_train) - pos
    return XGBClassifier(
        n_estimators=150,
        eval_metric="logloss",
        random_state=seed,
        n_jobs=1,
        verbosity=0,
        scale_pos_weight=(neg / max(pos, 1)) if weighted else 1.0,
    )


def make_pipeline(model_name: str, strategy: str, y_train, seed: int):
    steps = [("scaler", StandardScaler())]
    if strategy == "smote":
        steps.append(("smote", SMOTE(random_state=seed, k_neighbors=5)))
    steps.append(("model", make_model(model_name, strategy, y_train, seed)))
    return Pipeline(steps)


def fit_model(model_name: str, strategy: str, X_tr, y_tr, seed: int):
    pipe = make_pipeline(model_name, strategy, y_tr, seed)
    inner = StratifiedKFold(3, shuffle=True, random_state=seed)
    gs = GridSearchCV(pipe, GRIDS[model_name], scoring=make_scorer(matthews_corrcoef), cv=inner, n_jobs=1)
    return gs.fit(X_tr, y_tr).best_estimator_


def logit(p):
    p = np.clip(p, 1e-6, 1 - 1e-6)
    return np.log(p / (1 - p))


def tune_threshold_and_calibrator(best, X_tr, y_tr, seed: int):
    inner = StratifiedKFold(3, shuffle=True, random_state=seed + 1000)
    p_in = cross_val_predict(clone(best), X_tr, y_tr, cv=inner, method="predict_proba")[:, 1]
    scores = np.array([matthews_corrcoef(y_tr, (p_in >= t).astype(int)) for t in THRESHOLDS])
    best_ts = THRESHOLDS[scores == scores.max()]
    thr = float(best_ts[np.argmin(np.abs(best_ts - 0.5))])
    cal = LogisticRegression(C=1e4, max_iter=1000).fit(logit(p_in).reshape(-1, 1), y_tr)
    return thr, cal


def recall_at_effort(y, proba, loc, effort=0.2):
    order = np.argsort(-proba, kind="stable")
    cum = np.cumsum(loc[order]) / loc.sum()
    sel = order[cum <= effort]
    return y[sel].sum() / max(y.sum(), 1)


def scores_at(y, proba, thr, prefix=""):
    pred = (proba >= thr).astype(int)
    return {
        f"accuracy{prefix}": accuracy_score(y, pred),
        f"precision{prefix}": precision_score(y, pred, zero_division=0),
        f"recall{prefix}": recall_score(y, pred, zero_division=0),
        f"f1{prefix}": f1_score(y, pred, zero_division=0),
        f"mcc{prefix}": matthews_corrcoef(y, pred),
    }


def run_fold(ds, X, y, fold, tr, te):
    X_tr, X_te, y_tr, y_te = X.iloc[tr], X.iloc[te], y.iloc[tr], y.iloc[te]
    rows, preds = [], []
    for strat in STRATEGIES:
        for mdl in MODELS:
            seed = SEED + fold
            best = fit_model(mdl, strat, X_tr, y_tr, seed)
            p = best.predict_proba(X_te)[:, 1]
            thr, cal = tune_threshold_and_calibrator(best, X_tr, y_tr, seed)
            p_cal = cal.predict_proba(logit(p).reshape(-1, 1))[:, 1]
            r = dict(
                dataset=ds,
                strategy=strat,
                model=mdl,
                fold=fold,
                threshold=thr,
                roc_auc=roc_auc_score(y_te, p),
                brier_raw=brier_score_loss(y_te, p),
                brier_cal=brier_score_loss(y_te, p_cal),
                recall_20loc=recall_at_effort(y_te.values, p, X_te["loc"].values),
            )
            r.update(scores_at(y_te.values, p, 0.5))
            r.update(scores_at(y_te.values, p, thr, "_tuned"))
            rows.append(r)
            preds.append(
                pd.DataFrame(
                    dict(
                        dataset=ds,
                        strategy=strat,
                        model=mdl,
                        fold=fold,
                        idx=X_te.index.values,
                        y=y_te.values,
                        proba=p,
                        proba_cal=p_cal,
                    )
                )
            )
    return rows, preds


def wx(a, b):
    try:
        return wilcoxon(a, b).pvalue
    except ValueError:
        return np.nan


def explain_batch(fitted, X_tr, X_te):
    sc = fitted.named_steps["scaler"]
    model = fitted.named_steps["model"]
    cols = list(X_tr.columns)
    Xtr_s = pd.DataFrame(sc.transform(X_tr), columns=cols)
    Xte_s = pd.DataFrame(sc.transform(X_te), columns=cols)
    if isinstance(model, LogisticRegression):
        e = shap.Explainer(model, Xtr_s.sample(min(100, len(Xtr_s)), random_state=SEED))(Xte_s)
    else:
        e = shap.TreeExplainer(model)(Xte_s, check_additivity=False)
    v, base = e.values, np.asarray(e.base_values)
    if v.ndim == 3:
        v, base = v[..., 1], base[..., 1] if base.ndim > 1 else base
    return v, np.broadcast_to(base, (len(X_te),)).astype(float)


def train_export_single(ds, X, y, strat, mdl, rule_choice, info):
    fitted = fit_model(mdl, strat, X, y, SEED)
    thr, cal = tune_threshold_and_calibrator(fitted, X, y, SEED)
    sc = fitted.named_steps["scaler"]
    cols = list(X.columns)
    X_s = pd.DataFrame(sc.transform(X), columns=cols)
    bg_sample = X_s.sample(min(100, len(X_s)), random_state=SEED)

    clean_median = {c: float(v) for c, v in X[y == 0].median().items()}
    defect_median = {c: float(v) for c, v in X[y == 1].median().items()}
    all_median = {c: float(v) for c, v in X.median().items()}
    feature_quantiles = {c: np.sort(X[c].values).tolist() for c in cols}

    artifact = {
        "dataset": ds,
        "strategy": strat,
        "model_name": mdl,
        "fitted": fitted,
        "calibrator": cal,
        "tuned_threshold": float(thr),
        "default_threshold": 0.5,
        "recommended_rule": rule_choice,
        "active_threshold": float(thr if rule_choice == "tuned" else 0.5),
        "feature_names": cols,
        "clean_median": clean_median,
        "defect_median": defect_median,
        "all_median": all_median,
        "feature_quantiles": feature_quantiles,
        "background_scaled": bg_sample,
        "shap_unit": "log-odds" if mdl != "RandomForest" else "probability",
        "dataset_info": {k: int(v) for k, v in info.items()},
    }
    out_path = os.path.join(MODELS_DIR, f"{ds}__{strat}__{mdl}.joblib")
    joblib.dump(artifact, out_path, compress=3)
    return out_path, artifact["active_threshold"], artifact["tuned_threshold"]


def main():
    print("Loading datasets...")
    DATA, INFO = {}, {}
    for name in NAMES:
        X, y, src, info = load_dataset(os.path.join(DATA_DIR, f"{name}.csv"))
        DATA[name] = (X, y)
        INFO[name] = info

    info_df = pd.DataFrame(INFO).T
    info_df["defective_%_after_cleaning"] = (100 * info_df.clean_defective / info_df.clean_modules).round(1)
    info_df.to_csv(os.path.join(RESULTS_DIR, "dataset_summary.csv"))
    print(info_df)

    print("Running 5x2 repeated stratified CV experiments...")
    jobs = []
    for ds, (X, y) in DATA.items():
        cv = RepeatedStratifiedKFold(n_splits=N_SPLITS, n_repeats=N_REPEATS, random_state=SEED)
        for fold, (tr, te) in enumerate(cv.split(X, y)):
            jobs.append(delayed(run_fold)(ds, X, y, fold, tr, te))

    n_jobs = int(os.environ.get("NJOBS", min(12, os.cpu_count() or 4)))
    print(f"Using n_jobs={n_jobs} workers...")
    out = Parallel(n_jobs=n_jobs, verbose=10)(jobs)
    results = pd.DataFrame([r for rows, _ in out for r in rows])
    oof = pd.concat([p for _, preds in out for p in preds], ignore_index=True)
    results.to_csv(os.path.join(RESULTS_DIR, "results_all_folds.csv"), index=False)
    oof.to_csv(os.path.join(RESULTS_DIR, "oof_predictions.csv"), index=False)

    metrics_cols = [
        "accuracy", "precision", "recall", "f1", "mcc", "roc_auc", "threshold",
        "accuracy_tuned", "precision_tuned", "recall_tuned", "f1_tuned", "mcc_tuned",
        "brier_raw", "brier_cal", "recall_20loc",
    ]
    g = results.groupby(["dataset", "strategy", "model"])[metrics_cols]
    mean = g.mean()
    std = g.std()
    mean.round(4).to_csv(os.path.join(RESULTS_DIR, "table_means.csv"))
    std.round(4).to_csv(os.path.join(RESULTS_DIR, "table_std.csv"))

    # Significance tests
    sig_rows = []
    for (ds, mdl), d in results.groupby(["dataset", "model"]):
        get = lambda s, c: d[d.strategy == s].sort_values("fold")[c].values
        base = get("original", "mcc")
        for s in ["smote", "class_weighted"]:
            sig_rows.append(dict(
                dataset=ds, model=mdl, comparison=f"{s}@0.5 vs original@0.5",
                gain=float(np.mean(get(s, "mcc") - base)), p=wx(get(s, "mcc"), base),
            ))
        for s in STRATEGIES:
            sig_rows.append(dict(
                dataset=ds, model=mdl, comparison=f"{s} tuned vs {s}@0.5",
                gain=float(np.mean(get(s, "mcc_tuned") - get(s, "mcc"))), p=wx(get(s, "mcc_tuned"), get(s, "mcc")),
            ))
        sig_rows.append(dict(
            dataset=ds, model=mdl, comparison="original tuned vs smote@0.5",
            gain=float(np.mean(get("original", "mcc_tuned") - get("smote", "mcc"))),
            p=wx(get("original", "mcc_tuned"), get("smote", "mcc")),
        ))
    sig_df = pd.DataFrame(sig_rows)
    sig_df["gain"] = sig_df.gain.round(4)
    sig_df["p"] = sig_df.p.round(4)
    sig_df.to_csv(os.path.join(RESULTS_DIR, "significance_tests.csv"), index=False)

    brier_rows = [
        dict(
            dataset=ds, strategy=s_, model=m_,
            brier_raw=round(float(d.brier_raw.mean()), 4),
            brier_cal=round(float(d.brier_cal.mean()), 4),
            p=round(float(wx(d.sort_values("fold").brier_cal.values, d.sort_values("fold").brier_raw.values)), 4),
        )
        for (ds, s_, m_), d in results.groupby(["dataset", "strategy", "model"])
    ]
    pd.DataFrame(brier_rows).to_csv(os.path.join(RESULTS_DIR, "brier_tests.csv"), index=False)

    # Best configs
    mr = mean.reset_index()
    best05 = mr.sort_values(["dataset", "mcc", "f1"], ascending=[True, False, False]).groupby("dataset").head(1)
    bestT = mr.sort_values(["dataset", "mcc_tuned", "f1_tuned"], ascending=[True, False, False]).groupby("dataset").head(1)
    opts = pd.concat([mr.assign(rule="0.5", MCC=mr.mcc, F1=mr.f1), mr.assign(rule="tuned", MCC=mr.mcc_tuned, F1=mr.f1_tuned)])
    bestA = opts.sort_values(["dataset", "MCC", "F1"], ascending=[True, False, False]).groupby("dataset").head(1)
    bestA.round(4).to_csv(os.path.join(RESULTS_DIR, "best_overall.csv"), index=False)
    best05.round(4).to_csv(os.path.join(RESULTS_DIR, "best_at_0.5.csv"), index=False)
    bestT.round(4).to_csv(os.path.join(RESULTS_DIR, "best_tuned.csv"), index=False)

    # Effort-aware ranking
    def rec20(yy, score, loc):
        order = np.argsort(-score, kind="stable")
        cum = np.cumsum(loc[order]) / loc.sum()
        sel = order[cum <= 0.2]
        return yy[sel].sum() / max(yy.sum(), 1)

    ea = []
    for (ds, s_, m_, fold), d in oof.groupby(["dataset", "strategy", "model", "fold"]):
        loc = DATA[ds][0]["loc"].values[d.idx.values].astype(float)
        yy = d.y.values
        p = d.proba.values
        ea.append(dict(
            dataset=ds, strategy=s_, model=m_, fold=fold,
            by_prob=rec20(yy, p, loc),
            by_density=rec20(yy, p / np.maximum(loc, 1), loc),
            loc_ascending=rec20(yy, -loc, loc),
        ))
    ea_df = pd.DataFrame(ea)
    ea_df.to_csv(os.path.join(RESULTS_DIR, "effort_aware_folds.csv"), index=False)
    eam = ea_df.groupby(["dataset", "strategy", "model"])[["by_prob", "by_density", "loc_ascending"]].mean()
    eam.round(4).to_csv(os.path.join(RESULTS_DIR, "effort_aware_means.csv"))

    # SHAP stability across strategies for best model per dataset (parallelized)
    def _shap_fold(ds, mdl, X, y, fold, tr, te):
        X_tr, X_te, y_tr = X.iloc[tr], X.iloc[te], y.iloc[tr]
        fold_sv = {}
        for s in STRATEGIES:
            fitted = fit_model(mdl, s, X_tr, y_tr, SEED + fold)
            v, _ = explain_batch(fitted, X_tr, X_te)
            fold_sv[s] = v
        return fold, te, fold_sv

    stab_rows = []
    for _, b in bestA.iterrows():
        ds, mdl = b.dataset, b.model
        X, y = DATA[ds]
        cv = RepeatedStratifiedKFold(n_splits=N_SPLITS, n_repeats=N_REPEATS, random_state=SEED)
        S = {s: np.zeros((N_REPEATS, len(X), X.shape[1])) for s in STRATEGIES}
        shap_jobs = [delayed(_shap_fold)(ds, mdl, X, y, fold, tr, te) for fold, (tr, te) in enumerate(cv.split(X, y))]
        for fold, te, fold_sv in Parallel(n_jobs=n_jobs, verbose=5)(shap_jobs):
            rep = fold // N_SPLITS
            for s in STRATEGIES:
                S[s][rep, te] = fold_sv[s]
        imp = pd.DataFrame({s: np.abs(S[s]).mean(axis=(0, 1)) for s in STRATEGIES}, index=X.columns)
        imp.round(4).to_csv(os.path.join(RESULTS_DIR, f"shap_mean_abs_{ds}.csv"))
        for a, c in [("original", "smote"), ("original", "class_weighted"), ("smote", "class_weighted")]:
            stab_rows.append(dict(
                dataset=ds, model=mdl, pair=f"{a} vs {c}",
                spearman=round(float(spearmanr(imp[a], imp[c]).correlation), 4),
            ))
    pd.DataFrame(stab_rows).to_csv(os.path.join(RESULTS_DIR, "shap_stability.csv"), index=False)

    # Export all 36 production models (parallelized)
    print("Training and exporting 36 production model artifacts...")
    best_lookup = {row["dataset"]: row for _, row in bestA.iterrows()}

    def _export_cfg(ds, strat, mdl):
        X, y = DATA[ds]
        info = INFO[ds]
        b = best_lookup[ds]
        row_m = mr[(mr.dataset == ds) & (mr.strategy == strat) & (mr.model == mdl)].iloc[0]
        rule_choice = "tuned" if float(row_m["mcc_tuned"]) >= float(row_m["mcc"]) else "0.5"
        _, active_thr, tuned_thr = train_export_single(ds, X, y, strat, mdl, rule_choice, info)
        is_best = (strat == b["strategy"]) and (mdl == b["model"])
        return {
            "key": f"{ds}__{strat}__{mdl}",
            "dataset": ds,
            "strategy": strat,
            "model": mdl,
            "is_deployed_best": bool(is_best),
            "recommended_rule": str(b["rule"]) if is_best else rule_choice,
            "active_threshold": float(active_thr),
            "tuned_threshold": float(tuned_thr),
            "feature_names": list(X.columns),
            "shap_unit": "log-odds" if mdl != "RandomForest" else "probability",
        }

    export_jobs = [
        delayed(_export_cfg)(ds, strat, mdl)
        for ds in NAMES
        for strat in STRATEGIES
        for mdl in MODELS
    ]
    registry_configs = Parallel(n_jobs=n_jobs, verbose=10)(export_jobs)

    registry = {
        "datasets": {
            ds: {
                "name": ds.upper(),
                "features": list(DATA[ds][0].columns),
                "info": {k: int(v) for k, v in INFO[ds].items()},
                "deployed_best": {
                    "strategy": str(best_lookup[ds]["strategy"]),
                    "model": str(best_lookup[ds]["model"]),
                    "rule": str(best_lookup[ds]["rule"]),
                    "mcc": round(float(best_lookup[ds]["MCC"]), 4),
                },
            }
            for ds in NAMES
        },
        "models": MODELS,
        "strategies": STRATEGIES,
        "configs": registry_configs,
    }
    with open(os.path.join(ARTIFACTS_DIR, "registry.json"), "w", encoding="utf-8") as f:
        json.dump(registry, f, indent=2)

    print("All experiments and model exports complete!")


if __name__ == "__main__":
    main()
