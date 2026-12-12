import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Download,
  Info,
  Sparkles,
  TrendingDown,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { downloadPdfReport, predictionApi } from '../services/api';
import RiskGauge from '../components/RiskGauge';
import { ShapContributionChart } from '../components/ShapCharts';

export default function PredictionResultPage() {
  const { id } = useParams();
  const { resolveRiskBand } = useAuth();
  const [prediction, setPrediction] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    setLoading(true);
    predictionApi
      .getById(id)
      .then((res) => setPrediction(res.prediction))
      .catch((err) => setError(err.response?.data?.message || 'Unable to load prediction details.'))
      .finally(() => setLoading(false));
  }, [id]);

  const handleDownloadPdf = async () => {
    if (!prediction) return;
    setDownloading(true);
    try {
      await downloadPdfReport(prediction._id, `DefectLens-${prediction.filename}.pdf`);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to generate PDF report.');
    } finally {
      setDownloading(false);
    }
  };

  if (loading) {
    return <div className="p-8 text-center text-sm text-slate-500">Loading prediction results...</div>;
  }

  if (error || !prediction) {
    return (
      <div className="card-surface p-8 text-center space-y-3">
        <p className="text-rose-600 text-sm">{error || 'Prediction not found.'}</p>
        <Link to="/history" className="text-sm text-blue-600 hover:underline">
          Return to History
        </Link>
      </div>
    );
  }

  const isDefective = prediction.predictedClass === 'Defective';
  const band = resolveRiskBand(prediction.calibratedRisk);
  const shap = prediction.shapExplanation || {};
  const topFive = shap.topFive || [];
  const allFeatures = shap.features || [];
  const whatIf = prediction.whatIfResults || [];

  return (
    <div className="space-y-6">
      {/* Top Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link to="/history" className="p-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-600">
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-navy-900">{prediction.filename}</h1>
            <p className="text-xs text-slate-500 font-mono mt-0.5">
              {prediction.datasetOrModelConfiguration} · {new Date(prediction.createdAt).toLocaleString()}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            to={`/explain/${prediction._id}`}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-sm font-medium text-navy-900"
          >
            <Sparkles className="h-4 w-4 text-blue-600" />
            Explainable AI
          </Link>
          <button
            type="button"
            onClick={handleDownloadPdf}
            disabled={downloading}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-medium"
          >
            <Download className="h-4 w-4" />
            {downloading ? 'Generating PDF...' : 'Download PDF'}
          </button>
        </div>
      </div>

      {/* Status Banner */}
      <div
        className={`rounded-xl p-5 border flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
          isDefective
            ? 'bg-rose-50/70 border-rose-200 text-rose-950'
            : 'bg-emerald-50/70 border-emerald-200 text-emerald-950'
        }`}
      >
        <div className="flex items-start gap-3.5">
          <div
            className={`h-10 w-10 rounded-lg flex items-center justify-center shrink-0 ${
              isDefective ? 'bg-rose-600 text-white' : 'bg-emerald-600 text-white'
            }`}
          >
            {isDefective ? <AlertTriangle className="h-5 w-5" /> : <CheckCircle2 className="h-5 w-5" />}
          </div>
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider opacity-75">Prediction Status</div>
            <div className="text-xl font-bold">{prediction.predictedClass} Module</div>
            <p className="text-sm opacity-90 mt-0.5">
              {isDefective
                ? 'Module exceeds the active decision threshold and is flagged for pre-testing inspection.'
                : 'Module falls below the active decision threshold based on extracted static metrics.'}
            </p>
          </div>
        </div>
        <div className="text-left sm:text-right shrink-0 border-t sm:border-t-0 pt-2 sm:pt-0 border-current/10">
          <div className="text-xs opacity-75">Decision Threshold ({prediction.thresholdRule})</div>
          <div className="text-lg font-mono font-bold">{prediction.decisionThreshold}</div>
          <div className="text-xs opacity-75">Raw score: {(prediction.rawProbability * 100).toFixed(1)}%</div>
        </div>
      </div>

      {/* Gauge + Confidence + Metadata */}
      <div className="grid lg:grid-cols-3 gap-6">
        <div className="card-surface p-6 flex flex-col items-center justify-center">
          <RiskGauge risk={prediction.calibratedRisk} band={band} />
          <p className="text-[11px] text-slate-500 text-center mt-3">
            Risk bands are configurable in Profile settings and are not scientifically validated thresholds.
          </p>
        </div>

        <div className="card-surface p-6 space-y-4">
          <div>
            <div className="text-xs font-medium uppercase tracking-wider text-slate-500">Prediction Confidence</div>
            <div className="text-3xl font-bold text-navy-900 font-mono mt-1">
              {(prediction.predictionConfidence * 100).toFixed(1)}%
            </div>
            <div className="w-full bg-slate-100 h-2 rounded-full mt-2 overflow-hidden">
              <div
                className="bg-blue-600 h-full rounded-full"
                style={{ width: `${Math.min(100, prediction.predictionConfidence * 100)}%` }}
              />
            </div>
          </div>
          <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-600 flex items-start gap-2">
            <Info className="h-4 w-4 text-blue-600 shrink-0 mt-0.5" />
            <span>
              <strong>Confidence vs. Calibrated Risk:</strong> Calibrated Defect Risk (
              {(prediction.calibratedRisk * 100).toFixed(1)}%) is the Platt-calibrated defect probability, whereas
              Confidence ({(prediction.predictionConfidence * 100).toFixed(1)}%) reflects certainty in the binary class
              assignment relative to threshold {prediction.decisionThreshold}.
            </span>
          </div>
        </div>

        <div className="card-surface p-6 space-y-3 text-sm">
          <h2 className="font-semibold text-navy-900">Configuration Metadata</h2>
          <div className="space-y-2 text-xs">
            <div className="flex justify-between py-1 border-b border-slate-100">
              <span className="text-slate-500">Dataset Domain</span>
              <span className="font-mono font-medium text-navy-900">{prediction.dataset.toUpperCase()}</span>
            </div>
            <div className="flex justify-between py-1 border-b border-slate-100">
              <span className="text-slate-500">Algorithm</span>
              <span className="font-mono font-medium text-navy-900">{prediction.modelName}</span>
            </div>
            <div className="flex justify-between py-1 border-b border-slate-100">
              <span className="text-slate-500">Imbalance Strategy</span>
              <span className="font-mono font-medium text-navy-900">{prediction.imbalanceStrategy}</span>
            </div>
            <div className="flex justify-between py-1 border-b border-slate-100">
              <span className="text-slate-500">SHAP Unit</span>
              <span className="font-mono font-medium text-navy-900">{shap.shapUnit || 'log-odds'}</span>
            </div>
            <div className="flex justify-between py-1">
              <span className="text-slate-500">Risk Density (per 1k LOC)</span>
              <span className="font-mono font-medium text-navy-900">
                {(prediction.riskDensityPerLoc * 1000).toFixed(3)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* SHAP + Suggestions */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 card-surface p-6 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-navy-900">SHAP Feature Contributions</h2>
            <p className="text-xs text-slate-500">
              Red bars increase estimated defect risk; blue bars decrease risk ({shap.shapUnit || 'log-odds'}).
            </p>
          </div>
          <ShapContributionChart features={allFeatures} limit={10} />
          <p className="text-xs text-slate-500 italic">{shap.causalDisclaimer}</p>
        </div>

        <div className="lg:col-span-5 space-y-6">
          <div className="card-surface p-6 space-y-3">
            <h2 className="text-base font-semibold text-navy-900">Actionable Suggestions</h2>
            <ul className="space-y-2.5 text-sm text-slate-700">
              {(shap.suggestions || []).map((s, idx) => (
                <li key={idx} className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs leading-relaxed">
                  {s}
                </li>
              ))}
            </ul>
          </div>

          <div className="card-surface p-6 space-y-3">
            <div className="flex items-center gap-2">
              <TrendingDown className="h-4 w-4 text-blue-600" />
              <h2 className="text-base font-semibold text-navy-900">What-If Risk Reduction</h2>
            </div>
            {whatIf.length === 0 ? (
              <p className="text-xs text-slate-500">
                No positive SHAP drivers exceeded the non-defective training median.
              </p>
            ) : (
              <div className="space-y-2.5">
                {whatIf.map((wi) => (
                  <div key={wi.feature} className="p-3 rounded-lg border border-slate-200 text-xs">
                    <div className="font-medium text-navy-900">
                      Reduce <span className="font-mono">{wi.feature}</span>: {wi.currentValue} → {wi.targetValue}
                    </div>
                    <div className="text-slate-600 mt-1">
                      Calibrated risk: {(wi.currentCalibratedRisk * 100).toFixed(1)}% →{' '}
                      <span className="font-semibold text-emerald-700">
                        {(wi.newCalibratedRisk * 100).toFixed(1)}%
                      </span>{' '}
                      ({wi.newPredictedClass})
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Top 5 Metrics Table */}
      <div className="card-surface overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h2 className="text-base font-semibold text-navy-900">Top 5 Influential Metrics & Percentiles</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-6 py-3">Metric</th>
                <th className="px-6 py-3">Actual Value</th>
                <th className="px-6 py-3">Percentile</th>
                <th className="px-6 py-3">Clean Median</th>
                <th className="px-6 py-3">SHAP Contribution</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {topFive.map((m) => (
                <tr key={m.feature}>
                  <td className="px-6 py-3">
                    <div className="font-medium text-navy-900">{m.label}</div>
                    <div className="text-xs text-slate-500 font-mono">{m.feature}</div>
                  </td>
                  <td className="px-6 py-3 font-mono">{m.value}</td>
                  <td className="px-6 py-3 font-mono">{Math.round((m.percentile || 0) * 100)}th</td>
                  <td className="px-6 py-3 font-mono text-slate-600">{m.cleanMedian}</td>
                  <td className={`px-6 py-3 font-mono font-medium ${m.shapValue >= 0 ? 'text-rose-600' : 'text-blue-600'}`}>
                    {m.shapValue >= 0 ? '+' : ''}
                    {m.shapValue}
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
