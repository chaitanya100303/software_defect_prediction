import { useEffect, useMemo, useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';
import { Award, AlertCircle } from 'lucide-react';
import { modelApi } from '../services/api';

const MODEL_SHORT = {
  LogisticRegression: 'LR',
  RandomForest: 'RF',
  XGBoost: 'XGB',
};

const STRAT_SHORT = {
  original: 'Original',
  smote: 'SMOTE',
  class_weighted: 'Class-Wt',
};

export default function ModelPerformancePage() {
  const [perf, setPerf] = useState(null);
  const [dataset, setDataset] = useState('kc2');
  const [thresholdMode, setThresholdMode] = useState('tuned');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setLoading(true);
    modelApi
      .getPerformance()
      .then((data) => setPerf(data))
      .catch((err) => setError(err.response?.data?.message || 'Experimental performance results are not available yet.'))
      .finally(() => setLoading(false));
  }, []);

  const filteredRows = useMemo(() => {
    if (!perf?.tableMeans) return [];
    return perf.tableMeans.filter((r) => r.dataset === dataset);
  }, [perf, dataset]);

  const mccChartData = useMemo(() => {
    return filteredRows.map((r) => ({
      config: `${STRAT_SHORT[r.strategy]} · ${MODEL_SHORT[r.model]}`,
      default05: Number(r.mcc?.toFixed(3)),
      tuned: Number(r.mcc_tuned?.toFixed(3)),
    }));
  }, [filteredRows]);

  const brierChartData = useMemo(() => {
    return filteredRows.map((r) => ({
      config: `${STRAT_SHORT[r.strategy]} · ${MODEL_SHORT[r.model]}`,
      raw: Number(r.brier_raw?.toFixed(3)),
      calibrated: Number(r.brier_cal?.toFixed(3)),
    }));
  }, [filteredRows]);

  const effortData = useMemo(() => {
    if (!perf?.effortAwareMeans) return [];
    return perf.effortAwareMeans
      .filter((r) => r.dataset === dataset)
      .map((r) => ({
        config: `${STRAT_SHORT[r.strategy]} · ${MODEL_SHORT[r.model]}`,
        byProb: Number(r.by_prob?.toFixed(3)),
        byDensity: Number(r.by_density?.toFixed(3)),
        smallestFirst: Number(r.loc_ascending?.toFixed(3)),
      }));
  }, [perf, dataset]);

  const bestForDataset = useMemo(() => {
    return perf?.bestOverall?.find((b) => b.dataset === dataset);
  }, [perf, dataset]);

  if (loading) {
    return <div className="p-8 text-center text-sm text-slate-500">Loading experimental model performance...</div>;
  }

  if (error || !perf) {
    return (
      <div className="card-surface p-6 text-rose-700 bg-rose-50 border-rose-200 flex items-center gap-2 text-sm">
        <AlertCircle className="h-4 w-4 shrink-0" />
        <span>{error}</span>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy-900">Model Performance & Empirical Benchmark</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Actual 5×2 Repeated Stratified CV results from your NASA CM1, PC1, KC1, and KC2 experiments.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {['cm1', 'pc1', 'kc1', 'kc2'].map((ds) => (
            <button
              key={ds}
              type="button"
              onClick={() => setDataset(ds)}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold uppercase tracking-wider transition-colors ${
                dataset === ds
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              {ds}
            </button>
          ))}
        </div>
      </div>

      {/* Deployed Best Highlight */}
      {bestForDataset && (
        <div className="card-surface p-5 bg-blue-50/80 text-slate-900 border-blue-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-lg bg-blue-600 text-white flex items-center justify-center">
              <Award className="h-5 w-5" />
            </div>
            <div>
              <div className="text-xs text-blue-700 font-semibold uppercase tracking-wider">
                Deployed Best Configuration — {dataset.toUpperCase()}
              </div>
              <div className="text-lg font-semibold text-slate-900">
                {bestForDataset.model} ({STRAT_SHORT[bestForDataset.strategy]}) · Threshold Rule: {bestForDataset.rule}
              </div>
            </div>
          </div>
          <div className="flex flex-wrap gap-4 sm:gap-6 text-left sm:text-right font-mono">
            <div>
              <div className="text-[11px] text-slate-500">Mean MCC</div>
              <div className="text-lg font-bold text-emerald-700">{Number(bestForDataset.MCC).toFixed(3)}</div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500">ROC-AUC</div>
              <div className="text-lg font-bold text-blue-700">{Number(bestForDataset.roc_auc).toFixed(3)}</div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500">Brier (Cal)</div>
              <div className="text-lg font-bold text-slate-900">{Number(bestForDataset.brier_cal).toFixed(3)}</div>
            </div>
          </div>
        </div>
      )}

      {/* Charts Grid */}
      <div className="grid lg:grid-cols-2 gap-6">
        <div className="card-surface p-6 space-y-3">
          <h2 className="text-base font-semibold text-navy-900">
            MCC: Default (0.5) vs. Tuned Threshold — {dataset.toUpperCase()}
          </h2>
          <p className="text-xs text-slate-500">Inner-fold MCC-optimal threshold tuning vs standard 0.50 cutoff</p>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={mccChartData} margin={{ top: 10, right: 12, left: -10, bottom: 28 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="config" angle={-25} textAnchor="end" interval={0} tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="default05" name="Threshold 0.50" fill="#94A3B8" radius={[4, 4, 0, 0]} />
                <Bar dataKey="tuned" name="Tuned Threshold" fill="#2563EB" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card-surface p-6 space-y-3">
          <h2 className="text-base font-semibold text-navy-900">
            Platt Probability Calibration (Brier Score) — {dataset.toUpperCase()}
          </h2>
          <p className="text-xs text-slate-500">Lower Brier score indicates better probability calibration</p>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={brierChartData} margin={{ top: 10, right: 12, left: -10, bottom: 28 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="config" angle={-25} textAnchor="end" interval={0} tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="raw" name="Raw Brier" fill="#CBD5E1" radius={[4, 4, 0, 0]} />
                <Bar dataKey="calibrated" name="Calibrated Brier" fill="#059669" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Metrics Table */}
      <div className="card-surface overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-navy-900">
              All 9 Strategy × Model Configurations ({dataset.toUpperCase()})
            </h2>
            <p className="text-xs text-slate-500">Mean metrics over 10 stratified folds</p>
          </div>
          <div className="inline-flex rounded-lg border border-slate-200 p-0.5 bg-slate-50 text-xs">
            <button
              type="button"
              onClick={() => setThresholdMode('tuned')}
              className={`px-3 py-1.5 rounded-md font-medium ${
                thresholdMode === 'tuned' ? 'bg-white shadow-sm text-navy-900' : 'text-slate-600'
              }`}
            >
              Tuned Threshold
            </button>
            <button
              type="button"
              onClick={() => setThresholdMode('0.5')}
              className={`px-3 py-1.5 rounded-md font-medium ${
                thresholdMode === '0.5' ? 'bg-white shadow-sm text-navy-900' : 'text-slate-600'
              }`}
            >
              Default 0.50
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase">
              <tr>
                <th className="px-4 py-3">Strategy</th>
                <th className="px-4 py-3">Model</th>
                <th className="px-4 py-3">Accuracy</th>
                <th className="px-4 py-3">Precision</th>
                <th className="px-4 py-3">Recall</th>
                <th className="px-4 py-3">F1-Score</th>
                <th className="px-4 py-3">MCC</th>
                <th className="px-4 py-3">ROC-AUC</th>
                <th className="px-4 py-3">Brier (Raw → Cal)</th>
                <th className="px-4 py-3">Recall@20%LOC</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 font-mono">
              {filteredRows.map((r) => {
                const suffix = thresholdMode === 'tuned' ? '_tuned' : '';
                return (
                  <tr key={`${r.strategy}-${r.model}`} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-sans font-medium text-navy-900">{STRAT_SHORT[r.strategy]}</td>
                    <td className="px-4 py-3 font-sans text-slate-700">{r.model}</td>
                    <td className="px-4 py-3">{Number(r[`accuracy${suffix}`] ?? 0).toFixed(3)}</td>
                    <td className="px-4 py-3">{Number(r[`precision${suffix}`] ?? 0).toFixed(3)}</td>
                    <td className="px-4 py-3">{Number(r[`recall${suffix}`] ?? 0).toFixed(3)}</td>
                    <td className="px-4 py-3">{Number(r[`f1${suffix}`] ?? 0).toFixed(3)}</td>
                    <td className="px-4 py-3 font-semibold text-blue-700">
                      {Number(r[`mcc${suffix}`] ?? 0).toFixed(3)}
                    </td>
                    <td className="px-4 py-3">{Number(r.roc_auc ?? 0).toFixed(3)}</td>
                    <td className="px-4 py-3">
                      {Number(r.brier_raw).toFixed(3)} → {Number(r.brier_cal).toFixed(3)}
                    </td>
                    <td className="px-4 py-3">{Number(r.recall_20loc ?? 0).toFixed(3)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Effort-Aware + SHAP Stability */}
      <div className="grid lg:grid-cols-2 gap-6">
        <div className="card-surface p-6 space-y-3">
          <h2 className="text-base font-semibold text-navy-900">
            Effort-Aware Recall@20%LOC — {dataset.toUpperCase()}
          </h2>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={effortData} margin={{ top: 10, right: 12, left: -10, bottom: 28 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="config" angle={-25} textAnchor="end" interval={0} tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                <Bar dataKey="byProb" name="By Probability" fill="#94A3B8" />
                <Bar dataKey="byDensity" name="By Risk / LOC" fill="#D97706" />
                <Bar dataKey="smallestFirst" name="Smallest First" fill="#1E40AF" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card-surface p-6 space-y-3">
          <h2 className="text-base font-semibold text-navy-900">SHAP Explanation Stability (Spearman ρ)</h2>
          <p className="text-xs text-slate-500">
            Rank correlation of mean |SHAP| feature importance across imbalance strategies
          </p>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase">
                <tr>
                  <th className="px-3 py-2.5">Dataset</th>
                  <th className="px-3 py-2.5">Best Model</th>
                  <th className="px-3 py-2.5">Strategy Pair</th>
                  <th className="px-3 py-2.5 text-right">Spearman ρ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {(perf.shapStability || []).map((s, idx) => (
                  <tr key={idx}>
                    <td className="px-3 py-2 font-mono uppercase">{s.dataset}</td>
                    <td className="px-3 py-2">{s.model}</td>
                    <td className="px-3 py-2 text-slate-600">{s.pair}</td>
                    <td className="px-3 py-2 text-right font-mono font-semibold text-navy-900">{s.spearman}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Dataset Summary & Wilcoxon Significance Tests */}
      <div className="grid lg:grid-cols-2 gap-6">
        <div className="card-surface overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200">
            <h2 className="text-base font-semibold text-navy-900">NASA Dataset Cleaning & Conflict Audit</h2>
            <p className="text-xs text-slate-500">Module counts after deduplication and conflicting-label inspection</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase">
                <tr>
                  <th className="px-4 py-2.5">Dataset</th>
                  <th className="px-4 py-2.5">Raw</th>
                  <th className="px-4 py-2.5">Clean</th>
                  <th className="px-4 py-2.5">Defective %</th>
                  <th className="px-4 py-2.5">Conflicts</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 font-mono">
                {Object.entries(perf.datasets || {}).map(([dsKey, dsVal]) => {
                  const info = dsVal.info || {};
                  const defPct = info.clean_modules
                    ? ((100 * info.clean_defective) / info.clean_modules).toFixed(1)
                    : '0.0';
                  return (
                    <tr key={dsKey}>
                      <td className="px-4 py-2.5 font-semibold text-navy-900 uppercase">{dsKey}</td>
                      <td className="px-4 py-2.5">{info.raw_modules}</td>
                      <td className="px-4 py-2.5">{info.clean_modules}</td>
                      <td className="px-4 py-2.5">{defPct}%</td>
                      <td className="px-4 py-2.5">{info.conflicting_rows} rows</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card-surface overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200">
            <h2 className="text-base font-semibold text-navy-900">
              Paired Wilcoxon Significance Tests ({dataset.toUpperCase()})
            </h2>
            <p className="text-xs text-slate-500">MCC comparison across the 10 identical cross-validation folds</p>
          </div>
          <div className="overflow-x-auto max-h-72">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase sticky top-0">
                <tr>
                  <th className="px-4 py-2.5">Model</th>
                  <th className="px-4 py-2.5">Comparison</th>
                  <th className="px-4 py-2.5 text-right">MCC Gain</th>
                  <th className="px-4 py-2.5 text-right">p-value</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 font-mono">
                {(perf.significanceTests || [])
                  .filter((t) => t.dataset === dataset)
                  .map((t, idx) => (
                    <tr key={idx}>
                      <td className="px-4 py-2 font-sans text-navy-900">{MODEL_SHORT[t.model] || t.model}</td>
                      <td className="px-4 py-2 font-sans text-slate-600">{t.comparison}</td>
                      <td
                        className={`px-4 py-2 text-right font-semibold ${
                          t.gain >= 0 ? 'text-emerald-700' : 'text-rose-700'
                        }`}
                      >
                        {t.gain >= 0 ? '+' : ''}
                        {Number(t.gain).toFixed(3)}
                      </td>
                      <td className="px-4 py-2 text-right text-slate-700">
                        {t.p === null || t.p === undefined ? '—' : Number(t.p).toFixed(4)}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
