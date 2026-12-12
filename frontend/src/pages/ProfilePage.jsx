import { useState } from 'react';
import { CheckCircle2, Save } from 'lucide-react';
import { DEFAULT_RISK_BANDS, useAuth } from '../context/AuthContext';

export default function ProfilePage() {
  const { user, updatePreferences } = useAuth();
  const [name, setName] = useState(user?.name || '');
  const [lowMax, setLowMax] = useState(() => ((user?.riskBands?.[0]?.maxRisk ?? 0.3) * 100).toFixed(0));
  const [modMax, setModMax] = useState(() => ((user?.riskBands?.[1]?.maxRisk ?? 0.6) * 100).toFixed(0));
  const [savedMsg, setSavedMsg] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSave = async (e) => {
    e.preventDefault();
    setSavedMsg('');
    const low = Math.max(5, Math.min(90, Number(lowMax) || 30)) / 100;
    const mod = Math.max(low + 0.05, Math.min(0.99, (Number(modMax) || 60) / 100));

    setSaving(true);
    try {
      await updatePreferences({
        name,
        riskBands: [
          { name: 'Low', maxRisk: low, color: 'emerald' },
          { name: 'Moderate', maxRisk: mod, color: 'amber' },
          { name: 'High', maxRisk: 1.01, color: 'rose' },
        ],
      });
      setSavedMsg('Profile and configurable risk thresholds saved.');
    } finally {
      setSaving(false);
    }
  };

  const handleReset = () => {
    setLowMax(String(DEFAULT_RISK_BANDS[0].maxRisk * 100));
    setModMax(String(DEFAULT_RISK_BANDS[1].maxRisk * 100));
  };

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-navy-900">Profile & Preferences</h1>
        <p className="text-sm text-slate-600 mt-0.5">Manage your account and configurable risk display thresholds.</p>
      </div>

      <form onSubmit={handleSave} className="card-surface p-6 space-y-5">
        {savedMsg && (
          <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4" />
            <span>{savedMsg}</span>
          </div>
        )}

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Full Name</label>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Email</label>
          <input
            type="email"
            disabled
            value={user?.email || ''}
            className="w-full px-3.5 py-2 rounded-lg border border-slate-200 bg-slate-50 text-sm text-slate-500"
          />
        </div>

        <div className="pt-2 border-t border-slate-200 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-navy-900">Configurable Risk Category Thresholds</h2>
            <button type="button" onClick={handleReset} className="text-xs text-blue-600 hover:underline">
              Reset defaults
            </button>
          </div>
          <p className="text-xs text-slate-500">
            These thresholds customize how calibrated risk percentages are grouped into Low, Moderate, and High labels
            in the UI. They are presentation aids and not scientifically validated cutoffs; classification flags
            always follow the model&apos;s tuned decision threshold.
          </p>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Low Risk Upper Bound (%)</label>
              <input
                type="number"
                min={5}
                max={90}
                value={lowMax}
                onChange={(e) => setLowMax(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Moderate Risk Upper Bound (%)</label>
              <input
                type="number"
                min={10}
                max={99}
                value={modMax}
                onChange={(e) => setModMax(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono"
              />
            </div>
          </div>
        </div>

        <div className="pt-2 flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium"
          >
            <Save className="h-4 w-4" />
            {saving ? 'Saving...' : 'Save Preferences'}
          </button>
        </div>
      </form>
    </div>
  );
}
