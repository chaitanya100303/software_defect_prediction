import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Download, FileText, Plus } from 'lucide-react';
import { downloadPdfReport, predictionApi, reportApi } from '../services/api';

export default function ReportsPage() {
  const [reports, setReports] = useState([]);
  const [predictions, setPredictions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState('');

  const loadData = async () => {
    setLoading(true);
    try {
      const [repRes, predRes] = await Promise.all([
        reportApi.list(),
        predictionApi.list({ page: 1, limit: 25 }),
      ]);
      setReports(repRes.reports || []);
      setPredictions(predRes.items || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleGenerate = async (predictionId) => {
    setBusyId(predictionId);
    try {
      await reportApi.generate(predictionId);
      await loadData();
    } finally {
      setBusyId('');
    }
  };

  const handleDownload = async (id, filename) => {
    setBusyId(id);
    try {
      await downloadPdfReport(id, filename);
    } finally {
      setBusyId('');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-navy-900">PDF Prediction Reports</h1>
        <p className="text-sm text-slate-600 mt-0.5">
          Generate, view, and download audit-ready PDF reports containing calibrated risk, SHAP contributions, and suggestions.
        </p>
      </div>

      {/* Existing Reports */}
      <div className="card-surface overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h2 className="text-base font-semibold text-navy-900">Generated Reports ({reports.length})</h2>
        </div>
        {loading ? (
          <div className="p-6 text-sm text-slate-500">Loading reports...</div>
        ) : reports.length === 0 ? (
          <div className="p-6 text-sm text-slate-500">
            No PDF reports generated yet. Generate one from your analyzed modules below.
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {reports.map((rep) => (
              <div key={rep._id} className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="h-9 w-9 rounded-lg bg-navy-800/5 text-navy-800 flex items-center justify-center">
                    <FileText className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="text-sm font-medium text-navy-900">{rep.reportFilename}</div>
                    <div className="text-xs text-slate-500">
                      {rep.summary?.predictedClass} · Risk: {((rep.summary?.calibratedRisk || 0) * 100).toFixed(1)}% ·{' '}
                      {new Date(rep.createdAt).toLocaleString()}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Link
                    to={`/predictions/${rep.predictionId}`}
                    className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    View Prediction
                  </Link>
                  <button
                    type="button"
                    disabled={busyId === rep._id}
                    onClick={() => handleDownload(rep._id, rep.reportFilename)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download PDF
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Prediction Summaries Ready for PDF Export */}
      <div className="card-surface overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h2 className="text-base font-semibold text-navy-900">Generate Report from Prediction Summaries</h2>
        </div>
        {predictions.length === 0 ? (
          <div className="p-6 text-sm text-slate-500">No predictions available yet.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3">Module</th>
                  <th className="px-5 py-3">Prediction</th>
                  <th className="px-5 py-3">Calibrated Risk</th>
                  <th className="px-5 py-3">Model</th>
                  <th className="px-5 py-3 text-right">Report Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {predictions.map((p) => (
                  <tr key={p._id}>
                    <td className="px-5 py-3 font-medium text-navy-900">{p.filename}</td>
                    <td className="px-5 py-3">{p.predictedClass}</td>
                    <td className="px-5 py-3 font-mono">{(p.calibratedRisk * 100).toFixed(1)}%</td>
                    <td className="px-5 py-3 text-xs font-mono text-slate-600">
                      {p.dataset.toUpperCase()} · {p.modelName}
                    </td>
                    <td className="px-5 py-3 text-right">
                      <button
                        type="button"
                        disabled={busyId === p._id}
                        onClick={() => handleGenerate(p._id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-medium text-navy-900 hover:bg-slate-50"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        {busyId === p._id ? 'Generating...' : 'Generate PDF'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
