import { Link } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  FileCode2,
  PlusCircle,
  ShieldCheck,
} from 'lucide-react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { usePredictions } from '../hooks/usePredictions';

export default function DashboardPage() {
  const { items, summary, loading, error } = usePredictions({ page: 1, limit: 15 });

  const distributionData = [
    { name: 'Defective', value: summary.defectiveCount, color: '#E11D48' },
    { name: 'Non-Defective', value: summary.nonDefectiveCount, color: '#059669' },
  ];

  const trendData = [...items]
    .reverse()
    .map((item, idx) => ({
      index: `#${idx + 1}`,
      name: item.filename.slice(0, 16),
      riskPct: Number((item.calibratedRisk * 100).toFixed(1)),
    }));

  const stats = [
    {
      label: 'Total Files Analyzed',
      value: summary.totalAnalyzed,
      icon: FileCode2,
      tone: 'text-navy-800 bg-slate-100',
    },
    {
      label: 'Defective Modules',
      value: summary.defectiveCount,
      icon: AlertTriangle,
      tone: 'text-rose-700 bg-rose-50',
    },
    {
      label: 'Non-Defective Modules',
      value: summary.nonDefectiveCount,
      icon: CheckCircle2,
      tone: 'text-emerald-700 bg-emerald-50',
    },
    {
      label: 'Avg. Calibrated Risk',
      value: `${(summary.avgCalibratedRisk * 100).toFixed(1)}%`,
      icon: Activity,
      tone: 'text-blue-700 bg-blue-50',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy-900">Analytics Dashboard</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Monitor module defect predictions, calibrated risk levels, and inspection priorities.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <Link
            to="/predict"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium transition-colors"
          >
            <PlusCircle className="h-4 w-4" />
            Analyze Module
          </Link>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">{error}</div>
      )}

      {/* Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {stats.map(({ label, value, icon: Icon, tone }) => (
          <div key={label} className="card-surface p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-slate-500">{label}</p>
              <p className="text-2xl font-bold text-navy-900 mt-1.5 font-mono">
                {loading ? '—' : value}
              </p>
            </div>
            <div className={`h-11 w-11 rounded-lg flex items-center justify-center ${tone}`}>
              <Icon className="h-5 w-5" />
            </div>
          </div>
        ))}
      </div>

      {/* Charts */}
      <div className="grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 card-surface p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-semibold text-navy-900">Calibrated Risk Trend</h2>
              <p className="text-xs text-slate-500">Calibrated defect probability across your recent analyses</p>
            </div>
          </div>
          {trendData.length === 0 ? (
            <div className="h-64 flex flex-col items-center justify-center text-center text-slate-500 text-sm">
              <ShieldCheck className="h-8 w-8 text-slate-300 mb-2" />
              No predictions recorded yet. Run your first analysis to populate trends.
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={trendData} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="riskFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#2563EB" stopOpacity={0.22} />
                      <stop offset="95%" stopColor="#2563EB" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="index" tick={{ fontSize: 11, fill: '#64748B' }} />
                  <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 11, fill: '#64748B' }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      borderColor: '#E2E8F0',
                      borderRadius: '8px',
                      color: '#0F172A',
                      fontSize: '12px',
                      boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)',
                    }}
                    formatter={(v, _n, p) => [`${v}%`, p.payload.name]}
                  />
                  <Area
                    type="monotone"
                    dataKey="riskPct"
                    stroke="#2563EB"
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#riskFill)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="card-surface p-5 flex flex-col">
          <div className="mb-4">
            <h2 className="text-base font-semibold text-navy-900">Module Distribution</h2>
            <p className="text-xs text-slate-500">Defective vs. Non-Defective classifications</p>
          </div>
          {summary.totalAnalyzed === 0 ? (
            <div className="flex-1 flex items-center justify-center text-sm text-slate-500">No data yet</div>
          ) : (
            <>
              <div className="h-52 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={distributionData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={52}
                      outerRadius={78}
                      paddingAngle={3}
                    >
                      {distributionData.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="flex items-center justify-center gap-6 text-xs mt-2">
                {distributionData.map((d) => (
                  <div key={d.name} className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: d.color }} />
                    <span className="text-slate-700 font-medium">
                      {d.name}: {d.value}
                    </span>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Recent Predictions */}
      <div className="card-surface overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-base font-semibold text-navy-900">Recent Predictions</h2>
          <Link
            to="/history"
            className="text-xs font-medium text-blue-600 hover:text-blue-500 inline-flex items-center gap-1"
          >
            View all history
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {items.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            No prediction records found.{' '}
            <Link to="/predict" className="text-blue-600 font-medium hover:underline">
              Analyze a module or CSV
            </Link>{' '}
            to get started.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="px-5 py-3 font-medium">Module / File</th>
                  <th className="px-5 py-3 font-medium">Configuration</th>
                  <th className="px-5 py-3 font-medium">Prediction</th>
                  <th className="px-5 py-3 font-medium">Calibrated Risk</th>
                  <th className="px-5 py-3 font-medium">Date</th>
                  <th className="px-5 py-3 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {items.slice(0, 6).map((row) => (
                  <tr key={row._id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-5 py-3.5 font-medium text-navy-900">
                      <div>{row.filename}</div>
                      <div className="text-[11px] text-slate-500 uppercase">{row.fileType}</div>
                    </td>
                    <td className="px-5 py-3.5 text-slate-600 text-xs font-mono">
                      {row.dataset.toUpperCase()} · {row.modelName} · {row.imbalanceStrategy}
                    </td>
                    <td className="px-5 py-3.5">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${
                          row.predictedClass === 'Defective'
                            ? 'bg-rose-50 text-rose-700 border-rose-200'
                            : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        }`}
                      >
                        {row.predictedClass}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 font-mono font-medium text-navy-900">
                      {(row.calibratedRisk * 100).toFixed(1)}%
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-500">
                      {new Date(row.createdAt).toLocaleString()}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <Link
                        to={`/predictions/${row._id}`}
                        className="text-xs font-medium text-blue-600 hover:text-blue-500"
                      >
                        View details
                      </Link>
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
