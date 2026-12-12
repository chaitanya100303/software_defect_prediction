import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Download, Eye, Search, Trash2 } from 'lucide-react';
import { usePredictions } from '../hooks/usePredictions';
import { downloadPdfReport, predictionApi } from '../services/api';

export default function HistoryPage() {
  const { items, pagination, params, setParams, loading, error, refresh } = usePredictions({
    page: 1,
    limit: 10,
    search: '',
    predictedClass: '',
    dataset: '',
    modelName: '',
  });
  const [searchInput, setSearchInput] = useState('');
  const [busyId, setBusyId] = useState('');

  const handleSearch = (e) => {
    e.preventDefault();
    setParams((p) => ({ ...p, page: 1, search: searchInput }));
  };

  const handleDelete = async (id) => {
    setBusyId(id);
    try {
      await predictionApi.deleteById(id);
      await refresh();
    } finally {
      setBusyId('');
    }
  };

  const handleDownload = async (item) => {
    setBusyId(item._id);
    try {
      await downloadPdfReport(item._id, `DefectLens-${item.filename}.pdf`);
    } finally {
      setBusyId('');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy-900">Prediction History</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Search, filter, inspect, export PDF reports, or delete past module analyses.
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="card-surface p-4 flex flex-col lg:flex-row gap-3">
        <form onSubmit={handleSearch} className="flex-1 flex gap-2">
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search by filename..."
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>
          <button
            type="submit"
            className="px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700"
          >
            Search
          </button>
        </form>

        <div className="grid grid-cols-1 sm:grid-cols-3 lg:flex lg:flex-wrap gap-2">
          <select
            value={params.predictedClass || ''}
            onChange={(e) => setParams((p) => ({ ...p, page: 1, predictedClass: e.target.value }))}
            className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
          >
            <option value="">All Classes</option>
            <option value="Defective">Defective</option>
            <option value="Non-Defective">Non-Defective</option>
          </select>

          <select
            value={params.dataset || ''}
            onChange={(e) => setParams((p) => ({ ...p, page: 1, dataset: e.target.value }))}
            className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
          >
            <option value="">All Datasets</option>
            <option value="cm1">CM1</option>
            <option value="pc1">PC1</option>
            <option value="kc1">KC1</option>
            <option value="kc2">KC2</option>
          </select>

          <select
            value={params.modelName || ''}
            onChange={(e) => setParams((p) => ({ ...p, page: 1, modelName: e.target.value }))}
            className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
          >
            <option value="">All Models</option>
            <option value="LogisticRegression">Logistic Regression</option>
            <option value="RandomForest">Random Forest</option>
            <option value="XGBoost">XGBoost</option>
          </select>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">{error}</div>
      )}

      {/* Table */}
      <div className="card-surface overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-5 py-3">Filename</th>
                <th className="px-5 py-3">Date & Time</th>
                <th className="px-5 py-3">Prediction</th>
                <th className="px-5 py-3">Calibrated Risk</th>
                <th className="px-5 py-3">Model Used</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-slate-500">
                    Loading history...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-slate-500">
                    No matching prediction records found.
                  </td>
                </tr>
              ) : (
                items.map((item) => (
                  <tr key={item._id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5 font-medium text-navy-900">
                      <div>{item.filename}</div>
                      <div className="text-[11px] text-slate-400 uppercase">{item.fileType}</div>
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-500">
                      {new Date(item.createdAt).toLocaleString()}
                    </td>
                    <td className="px-5 py-3.5">
                      <span
                        className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-medium border ${
                          item.predictedClass === 'Defective'
                            ? 'bg-rose-50 text-rose-700 border-rose-200'
                            : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        }`}
                      >
                        {item.predictedClass}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 font-mono font-medium">
                      {(item.calibratedRisk * 100).toFixed(1)}%
                    </td>
                    <td className="px-5 py-3.5 text-xs font-mono text-slate-600">
                      {item.dataset.toUpperCase()} · {item.modelName} ({item.imbalanceStrategy})
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center justify-end gap-1.5">
                        <Link
                          to={`/predictions/${item._id}`}
                          className="p-1.5 rounded-lg text-slate-600 hover:text-blue-600 hover:bg-blue-50"
                          title="View details"
                        >
                          <Eye className="h-4 w-4" />
                        </Link>
                        <button
                          type="button"
                          disabled={busyId === item._id}
                          onClick={() => handleDownload(item)}
                          className="p-1.5 rounded-lg text-slate-600 hover:text-navy-900 hover:bg-slate-100"
                          title="Download PDF report"
                        >
                          <Download className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          disabled={busyId === item._id}
                          onClick={() => handleDelete(item._id)}
                          className="p-1.5 rounded-lg text-slate-600 hover:text-rose-600 hover:bg-rose-50"
                          title="Delete entry"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="px-5 py-3.5 border-t border-slate-200 flex items-center justify-between text-xs text-slate-600">
          <span>
            Page {pagination.page} of {pagination.pages} ({pagination.total} total)
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={pagination.page <= 1}
              onClick={() => setParams((p) => ({ ...p, page: p.page - 1 }))}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-slate-300 bg-white disabled:opacity-40"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              Prev
            </button>
            <button
              type="button"
              disabled={pagination.page >= pagination.pages}
              onClick={() => setParams((p) => ({ ...p, page: p.page + 1 }))}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-slate-300 bg-white disabled:opacity-40"
            >
              Next
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
