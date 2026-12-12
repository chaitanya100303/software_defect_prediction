import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AlertCircle, Play, Sparkles, TrendingDown } from 'lucide-react';
import { predictionApi } from '../services/api';
import { ShapContributionChart, ShapImportanceChart } from '../components/ShapCharts';

export default function ExplainabilityPage() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [history, setHistory] = useState([]);
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Live what-if override state
  const [overrideFeature, setOverrideFeature] = useState('loc');
  const [overrideValue, setOverrideValue] = useState('');
  const [simResult, setSimResult] = useState(null);
  const [simLoading, setSimLoading] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const listRes = await predictionApi.list({ page: 1, limit: 30 });
        if (!active) return;
        setHistory(listRes.items || []);

        const targetId = id || listRes.items?.[0]?._id;
        if (targetId) {
          const detail = await predictionApi.getById(targetId);
          if (!active) return;
          setSelected(detail.prediction);
          const firstTop = detail.prediction?.shapExplanation?.topFive?.[0];
          if (firstTop) {
            setOverrideFeature(firstTop.feature);
            setOverrideValue(String(firstTop.cleanMedian));
          }
        } else {
          setSelected(null);
        }
      } catch (err) {
        if (active) setError(err.response?.data?.message || 'Failed to load SHAP explanation.');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [id]);

  const handleSimulate = async (e) => {
    e.preventDefault();
    if (!selected || overrideValue === '') return;
    setSimLoading(true);
    try {
      const res = await predictionApi.whatIf(selected._id, {
        [overrideFeature]: Number(overrideValue),
      });
      setSimResult(res);
    } catch (err) {
      setError(err.response?.data?.message || 'What-If simulation failed.');
    } finally {
      setSimLoading(false);
    }
  };

  if (loading) {
    return <div className="p-8 text-center text-sm text-slate-500">Loading SHAP explainability...</div>;
  }

  if (!selected) {
    return (
      <div className="card-surface p-10 text-center space-y-3">
        <Sparkles className="h-8 w-8 text-slate-300 mx-auto" />
        <h2 className="text-lg font-semibold text-navy-900">No Analyzed Modules Yet</h2>
        <p className="text-sm text-slate-600">Run a defect prediction first to explore SHAP attributions and what-if simulations.</p>
        <Link
          to="/predict"
          className="inline-flex px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium"
        >
          Analyze a Module
        </Link>
      </div>
    );
  }

  const shap = selected.shapExplanation || {};
  const features = shap.features || [];
  const topFive = shap.topFive || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy-900">Explainable AI (SHAP)</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Inspect feature importance, directional SHAP contributions, metric percentiles, and live counterfactuals.
          </p>
        </div>

        <select
          value={selected._id}
          onChange={(e) => {
            setSimResult(null);
            navigate(`/explain/${e.target.value}`);
          }}
          className="w-full sm:max-w-xs px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-sm font-medium text-navy-900"
        >
          {history.map((h) => (
            <option key={h._id} value={h._id}>
              {h.filename} ({(h.calibratedRisk * 100).toFixed(1)}%)
            </option>
          ))}
        </select>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm flex items-start gap-2">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* Plain-language explanation + Non-causal disclaimer */}
      <div className="card-surface p-6 space-y-3 border-l-4 border-l-blue-600">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h2 className="text-base font-semibold text-navy-900">
            Plain-Language Model Reasoning — {selected.filename}
          </h2>
          <span className="text-xs font-mono px-2.5 py-1 rounded bg-slate-100 text-slate-700">
            {selected.dataset.toUpperCase()} · {selected.modelName} · {selected.imbalanceStrategy}
          </span>
        </div>
        <p className="text-sm text-slate-700 leading-relaxed">{shap.plainLanguageSummary}</p>
        <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900">
          <strong>Important Interpretability Note:</strong> SHAP describes how the trained machine learning model
          attributed risk across static code metrics. A high positive SHAP value means the model associated that metric
          value with higher defect risk — it does <strong>not</strong> prove that the metric caused a defect.
        </div>
      </div>

      {/* Charts */}
      <div className="grid lg:grid-cols-2 gap-6">
        <div className="card-surface p-6 space-y-3">
          <h3 className="text-base font-semibold text-navy-900">SHAP Feature Importance (|SHAP|)</h3>
          <p className="text-xs text-slate-500">Top 10 metrics ranked by absolute contribution magnitude</p>
          <ShapImportanceChart features={features} limit={10} />
        </div>

        <div className="card-surface p-6 space-y-3">
          <h3 className="text-base font-semibold text-navy-900">Positive vs Negative Contributions</h3>
          <p className="text-xs text-slate-500">
            Red increases defect risk; blue decreases risk ({shap.shapUnit || 'log-odds'})
          </p>
          <ShapContributionChart features={features} limit={10} />
        </div>
      </div>

      {/* Top 5 cards + Live What-If */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 card-surface p-6 space-y-4">
          <h3 className="text-base font-semibold text-navy-900">Top 5 Influential Metrics</h3>
          <div className="space-y-3">
            {topFive.map((item, idx) => (
              <div key={item.feature} className="p-3.5 rounded-lg border border-slate-200 bg-slate-50/60 flex items-center justify-between gap-4">
                <div>
                  <div className="text-sm font-semibold text-navy-900">
                    {idx + 1}. {item.label}{' '}
                    <span className="font-mono text-xs text-slate-500">({item.feature})</span>
                  </div>
                  <div className="text-xs text-slate-600 mt-0.5">
                    Actual: <span className="font-mono font-medium">{item.value}</span> · Percentile:{' '}
                    <span className="font-mono">{Math.round((item.percentile || 0) * 100)}th</span> · Clean median:{' '}
                    <span className="font-mono">{item.cleanMedian}</span>
                  </div>
                </div>
                <span
                  className={`font-mono text-sm font-semibold px-2.5 py-1 rounded ${
                    item.shapValue >= 0 ? 'bg-rose-50 text-rose-700' : 'bg-blue-50 text-blue-700'
                  }`}
                >
                  {item.shapValue >= 0 ? '+' : ''}
                  {item.shapValue}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 card-surface p-6 space-y-4">
          <div className="flex items-center gap-2">
            <TrendingDown className="h-4 w-4 text-blue-600" />
            <h3 className="text-base font-semibold text-navy-900">Interactive What-If Simulator</h3>
          </div>
          <p className="text-xs text-slate-600">
            Test how modifying any single metric changes the trained model&apos;s calibrated defect risk.
          </p>

          <form onSubmit={handleSimulate} className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Select Metric</label>
              <select
                value={overrideFeature}
                onChange={(e) => {
                  const feat = e.target.value;
                  setOverrideFeature(feat);
                  const found = features.find((f) => f.feature === feat);
                  if (found) setOverrideValue(String(found.cleanMedian));
                }}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
              >
                {features.map((f) => (
                  <option key={f.feature} value={f.feature}>
                    {f.label} ({f.feature}) — current: {f.value}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Simulated New Value</label>
              <input
                type="number"
                step="any"
                required
                value={overrideValue}
                onChange={(e) => setOverrideValue(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono"
              />
            </div>

            <button
              type="submit"
              disabled={simLoading}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium"
            >
              <Play className="h-4 w-4" />
              {simLoading ? 'Simulating...' : 'Run Live Simulation'}
            </button>
          </form>

          {simResult && (
            <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-1.5 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-600">Original Calibrated Risk</span>
                <span className="font-mono font-medium">{(simResult.originalCalibratedRisk * 100).toFixed(2)}%</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">Simulated Calibrated Risk</span>
                <span className="font-mono font-semibold text-navy-900">
                  {(simResult.newCalibratedRisk * 100).toFixed(2)}%
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">Risk Change</span>
                <span
                  className={`font-mono font-semibold ${
                    simResult.riskDelta <= 0 ? 'text-emerald-700' : 'text-rose-700'
                  }`}
                >
                  {simResult.riskDelta >= 0 ? '+' : ''}
                  {(simResult.riskDelta * 100).toFixed(2)}%
                </span>
              </div>
              <div className="flex justify-between pt-1 border-t border-slate-200">
                <span className="text-slate-600">Simulated Class</span>
                <span className="font-semibold text-navy-900">{simResult.newPredictedClass}</span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* All 21 Metrics Table */}
      <div className="card-surface overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h3 className="text-base font-semibold text-navy-900">All 21 Static Metrics & Percentiles</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase">
              <tr>
                <th className="px-4 py-3">Metric</th>
                <th className="px-4 py-3">Group</th>
                <th className="px-4 py-3">Actual</th>
                <th className="px-4 py-3">Percentile</th>
                <th className="px-4 py-3">Clean Median</th>
                <th className="px-4 py-3">Defect Median</th>
                <th className="px-4 py-3">SHAP Value</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {features.map((f) => (
                <tr key={f.feature} className="hover:bg-slate-50/70">
                  <td className="px-4 py-2.5">
                    <span className="font-medium text-navy-900">{f.label}</span>{' '}
                    <span className="font-mono text-slate-400">({f.feature})</span>
                  </td>
                  <td className="px-4 py-2.5 text-slate-500">{f.group}</td>
                  <td className="px-4 py-2.5 font-mono">{f.value}</td>
                  <td className="px-4 py-2.5 font-mono">{Math.round((f.percentile || 0) * 100)}th</td>
                  <td className="px-4 py-2.5 font-mono text-slate-600">{f.cleanMedian}</td>
                  <td className="px-4 py-2.5 font-mono text-slate-600">{f.defectMedian}</td>
                  <td className={`px-4 py-2.5 font-mono font-medium ${f.shapValue >= 0 ? 'text-rose-600' : 'text-blue-600'}`}>
                    {f.shapValue >= 0 ? '+' : ''}
                    {f.shapValue}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
