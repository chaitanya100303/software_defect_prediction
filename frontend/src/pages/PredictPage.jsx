import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  FileCode2,
  FileSpreadsheet,
  Info,
  Play,
  SlidersHorizontal,
  Trash2,
  Upload,
} from 'lucide-react';
import { modelApi, predictionApi } from '../services/api';

const DEFAULT_21_METRICS = {
  loc: '',
  v_g: '',
  ev_g: '',
  iv_g: '',
  n: '',
  v: '',
  l: '',
  d: '',
  i: '',
  e: '',
  b: '',
  t: '',
  locode: '',
  locomment: '',
  loblank: '',
  loccodeandcomment: '',
  uniq_op: '',
  uniq_opnd: '',
  total_op: '',
  total_opnd: '',
  branchcount: '',
};

// Real sample row from NASA CM1 / KC2 test distribution for quick demonstration
const SAMPLE_HIGH_COMPLEXITY = {
  loc: 83,
  v_g: 11,
  ev_g: 1,
  iv_g: 11,
  n: 171,
  v: 927.89,
  l: 0.04,
  d: 23.04,
  i: 40.27,
  e: 21378.61,
  b: 0.31,
  t: 1187.7,
  locode: 65,
  locomment: 10,
  loblank: 6,
  loccodeandcomment: 0,
  uniq_op: 18,
  uniq_opnd: 25,
  total_op: 107,
  total_opnd: 64,
  branchcount: 21,
};

function formatBytes(bytes) {
  if (!bytes) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${(bytes / Math.pow(k, i)).toFixed(1)} ${sizes[i]}`;
}

export default function PredictPage({ defaultTab = 'code' }) {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState(defaultTab);
  const [registry, setRegistry] = useState(null);
  const [regError, setRegError] = useState('');

  // Model configuration state
  const [dataset, setDataset] = useState('kc2');
  const [useBest, setUseBest] = useState(true);
  const [modelName, setModelName] = useState('LogisticRegression');
  const [strategy, setStrategy] = useState('original');
  const [thresholdRule, setThresholdRule] = useState('recommended');

  // Upload state
  const [language, setLanguage] = useState('python');
  const [selectedFile, setSelectedFile] = useState(null);
  const [csvRowIndex, setCsvRowIndex] = useState(0);
  const [batchMode, setBatchMode] = useState(false);

  // Manual state
  const [moduleName, setModuleName] = useState('custom_module_metrics');
  const [metrics, setMetrics] = useState(DEFAULT_21_METRICS);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [batchResult, setBatchResult] = useState(null);

  useEffect(() => {
    setActiveTab(defaultTab);
  }, [defaultTab]);

  useEffect(() => {
    modelApi
      .getRegistry()
      .then((res) => {
        setRegistry(res);
        if (!res.ready) {
          setRegError(res.error || 'ML artifacts are pending training export.');
        }
      })
      .catch((err) => {
        setRegError(err.response?.data?.message || 'Unable to connect to ML model registry.');
      });
  }, []);

  const deployedBest = registry?.datasets?.[dataset]?.deployed_best;
  const expectedFeatures = useMemo(() => {
    return registry?.datasets?.[dataset]?.features || Object.keys(DEFAULT_21_METRICS);
  }, [registry, dataset]);

  const supportedLanguages = registry?.supportedSourceLanguages || [
    { id: 'python', name: 'Python (.py)', extensions: ['.py'], supported: true },
    { id: 'c', name: 'C (.c, .h)', extensions: ['.c', '.h'], supported: true },
    { id: 'cpp', name: 'C++ (.cpp, .cc, .hpp)', extensions: ['.cpp', '.cc', '.cxx', '.hpp'], supported: true },
    { id: 'java', name: 'Java (.java)', extensions: ['.java'], supported: true },
    { id: 'javascript', name: 'JavaScript / TypeScript (.js, .ts)', extensions: ['.js', '.jsx', '.ts', '.tsx'], supported: true },
  ];

  const selectedLangObj = supportedLanguages.find((l) => l.id === language);

  const SOURCE_ACCEPT = '.py,.c,.h,.cpp,.cc,.cxx,.hpp,.java,.js,.jsx,.ts,.tsx';

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    setError('');
    setBatchResult(null);
    if (!file) return;

    const ext = `.${file.name.split('.').pop()?.toLowerCase()}`;
    if (activeTab === 'code') {
      const matchedLang = supportedLanguages.find((l) => l.extensions?.includes(ext));
      if (!matchedLang || !matchedLang.supported) {
        setError(
          `Unsupported file extension '${ext}'. Supported source files: .py, .c, .h, .cpp, .cc, .hpp, .java, .js, .ts.`
        );
        return;
      }
      setLanguage(matchedLang.id);
    }
    if (activeTab === 'csv' && ext !== '.csv') {
      setError(`Please select a valid .csv file containing NASA static code metrics.`);
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setError('File exceeds the 2 MB upload limit.');
      return;
    }
    setSelectedFile(file);
  };

  const handleSubmitUpload = async (e) => {
    e.preventDefault();
    setError('');
    setBatchResult(null);

    if (activeTab === 'code' && !selectedLangObj?.supported) {
      setError(
        `Metric extraction for ${selectedLangObj?.name} is not implemented. Select Python (.py) or switch to CSV / Manual Metric Entry.`
      );
      return;
    }
    if (!selectedFile) {
      setError('Please upload a file before submitting.');
      return;
    }

    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('file', selectedFile);
      formData.append('dataset', dataset);
      if (!useBest) {
        formData.append('modelName', modelName);
        formData.append('strategy', strategy);
      }
      formData.append('thresholdRule', thresholdRule);
      formData.append('language', language);
      if (activeTab === 'csv') {
        formData.append('csvRowIndex', String(csvRowIndex));
        formData.append('batchMode', String(batchMode));
      }

      const res = await predictionApi.uploadFile(formData);
      if (res.batch) {
        setBatchResult(res);
      } else if (res.prediction?._id) {
        navigate(`/predictions/${res.prediction._id}`);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Prediction request failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitManual = async (e) => {
    e.preventDefault();
    setError('');
    const numericMetrics = {};
    for (const feat of expectedFeatures) {
      const raw = metrics[feat] ?? metrics[feat === 'locodeandcomment' ? 'loccodeandcomment' : feat];
      const num = Number(raw);
      if (raw === '' || raw === undefined || Number.isNaN(num)) {
        setError(`Please enter a valid number for metric '${feat}'.`);
        return;
      }
      numericMetrics[feat] = num;
    }

    setSubmitting(true);
    try {
      const res = await predictionApi.manualPredict({
        filename: moduleName,
        metrics: numericMetrics,
        dataset,
        modelName: useBest ? null : modelName,
        strategy: useBest ? null : strategy,
        thresholdRule,
      });
      if (res.prediction?._id) {
        navigate(`/predictions/${res.prediction._id}`);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Manual prediction failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const loadSampleMetrics = () => {
    const next = { ...DEFAULT_21_METRICS };
    for (const key of Object.keys(SAMPLE_HIGH_COMPLEXITY)) {
      next[key] = SAMPLE_HIGH_COMPLEXITY[key];
    }
    next.locodeandcomment = SAMPLE_HIGH_COMPLEXITY.loccodeandcomment;
    setMetrics(next);
    setModuleName('sample_nasa_module_vector');
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-navy-900">Analyze Software Module</h1>
        <p className="text-sm text-slate-600 mt-0.5">
          Extract static metrics from Python source code, upload NASA-format CSV metrics, or enter values manually.
        </p>
      </div>

      {regError && (
        <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-sm flex items-start gap-2.5">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{regError}</span>
        </div>
      )}

      {/* Input Mode Tabs */}
      <div className="grid grid-cols-1 sm:flex sm:flex-wrap gap-2 border-b border-slate-200 pb-3">
        {[
          { id: 'code', label: 'Source Code Upload (.py, .c, .cpp, .java, .js)', icon: FileCode2 },
          { id: 'csv', label: 'Metrics CSV Upload', icon: FileSpreadsheet },
          { id: 'manual', label: 'Manual 21-Metric Entry', icon: SlidersHorizontal },
        ].map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => {
              setActiveTab(id);
              setSelectedFile(null);
              setError('');
              setBatchResult(null);
            }}
            className={`inline-flex items-center justify-center sm:justify-start gap-2 px-4 py-2.5 sm:py-2 rounded-lg text-xs sm:text-sm font-medium transition-colors ${
              activeTab === id
                ? 'bg-blue-600 text-white shadow-sm'
                : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            <Icon className="h-4 w-4 shrink-0" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        {/* Left: Input Form */}
        <div className="lg:col-span-8 space-y-5">
          {error && (
            <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm flex items-start gap-2.5">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {activeTab !== 'manual' ? (
            <form onSubmit={handleSubmitUpload} className="card-surface p-6 space-y-5">
              {activeTab === 'code' && (
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">
                    Programming Language
                  </label>
                  <select
                    value={language}
                    onChange={(e) => {
                      setLanguage(e.target.value);
                      setSelectedFile(null);
                      setError('');
                    }}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                  >
                    {supportedLanguages.map((lang) => (
                      <option key={lang.id} value={lang.id}>
                        {lang.name} — {lang.supported ? 'Supported' : 'Not Supported (Use CSV/Manual)'}
                      </option>
                    ))}
                  </select>
                  {!selectedLangObj?.supported && (
                    <p className="mt-2 text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg p-2.5">
                      Static code metric extraction is only implemented for Python (.py). For C/C++, Java, or JS,
                      please extract metrics using your static analyzer and upload via CSV or Manual Entry.
                    </p>
                  )}
                </div>
              )}

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">
                  {activeTab === 'code'
                    ? 'Source Code File (.py, .c, .cpp, .java, .js, .ts)'
                    : 'NASA Static Metrics File (.csv)'}
                </label>

                {!selectedFile ? (
                  <label className="flex flex-col items-center justify-center border-2 border-dashed border-slate-300 hover:border-blue-500 rounded-xl p-10 cursor-pointer bg-slate-50/70 hover:bg-blue-50/30 transition-colors">
                    <Upload className="h-8 w-8 text-slate-400 mb-2" />
                    <span className="text-sm font-medium text-navy-900">
                      Click to select {activeTab === 'code' ? 'a source file (.py, .c, .cpp, .java, .js)' : 'a .csv file'}
                    </span>
                    <span className="text-xs text-slate-500 mt-1">Maximum file size: 2 MB · Temp files deleted immediately</span>
                    <input
                      type="file"
                      accept={activeTab === 'code' ? SOURCE_ACCEPT : '.csv'}
                      onChange={handleFileChange}
                      className="hidden"
                    />
                  </label>
                ) : (
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl border border-slate-200 bg-slate-50">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="h-10 w-10 rounded-lg bg-blue-600/10 text-blue-700 flex items-center justify-center shrink-0">
                        {activeTab === 'code' ? <FileCode2 className="h-5 w-5" /> : <FileSpreadsheet className="h-5 w-5" />}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-navy-900 truncate">{selectedFile.name}</p>
                        <p className="text-xs text-slate-500">{formatBytes(selectedFile.size)}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 self-end sm:self-auto">
                      <label className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer">
                        Replace
                        <input
                          type="file"
                          accept={activeTab === 'code' ? SOURCE_ACCEPT : '.csv'}
                          onChange={handleFileChange}
                          className="hidden"
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() => setSelectedFile(null)}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50"
                        title="Remove file"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {activeTab === 'csv' && (
                <div className="grid sm:grid-cols-2 gap-4 pt-1">
                  <label className="flex items-start gap-2.5 p-3 rounded-lg border border-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={batchMode}
                      onChange={(e) => setBatchMode(e.target.checked)}
                      className="mt-1 rounded border-slate-300"
                    />
                    <div>
                      <div className="text-sm font-medium text-navy-900">Effort-Aware Batch Ranking</div>
                      <div className="text-xs text-slate-500">
                        Analyze up to 50 CSV modules and rank by calibrated risk per LOC
                      </div>
                    </div>
                  </label>
                  {!batchMode && (
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Row Index (0-based if multi-row CSV)
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={csvRowIndex}
                        onChange={(e) => setCsvRowIndex(Number(e.target.value) || 0)}
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono"
                      />
                    </div>
                  )}
                </div>
              )}

              <div className="pt-2 flex justify-end">
                <button
                  type="submit"
                  disabled={submitting || !selectedFile}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-sm font-medium transition-colors"
                >
                  <Play className="h-4 w-4" />
                  {submitting ? 'Running ML Pipeline...' : 'Run Defect Prediction'}
                </button>
              </div>
            </form>
          ) : (
            <form onSubmit={handleSubmitManual} className="card-surface p-6 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex-1">
                  <label className="block text-xs font-medium text-slate-700 mb-1">Module Identifier</label>
                  <input
                    type="text"
                    value={moduleName}
                    onChange={(e) => setModuleName(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono"
                  />
                </div>
                <button
                  type="button"
                  onClick={loadSampleMetrics}
                  className="self-end px-3.5 py-2 rounded-lg border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Load Sample NASA Vector
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {expectedFeatures.map((feat) => {
                  const meta = registry?.metricMetadata?.[feat];
                  const val = metrics[feat] ?? '';
                  return (
                    <div key={feat}>
                      <label className="block text-xs font-medium text-slate-700 mb-1 truncate" title={meta?.description || feat}>
                        <span className="font-mono text-navy-900">{feat}</span>
                        {meta?.label && <span className="text-slate-400 ml-1">({meta.group})</span>}
                      </label>
                      <input
                        type="number"
                        step="any"
                        required
                        value={val}
                        onChange={(e) => setMetrics((prev) => ({ ...prev, [feat]: e.target.value }))}
                        placeholder="0"
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-blue-600"
                      />
                    </div>
                  );
                })}
              </div>

              <div className="pt-2 flex justify-end">
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-sm font-medium transition-colors"
                >
                  <Play className="h-4 w-4" />
                  {submitting ? 'Predicting...' : 'Predict & Explain'}
                </button>
              </div>
            </form>
          )}

          {/* Batch Results Table */}
          {batchResult?.batch && (
            <div className="card-surface overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
                <div>
                  <h2 className="text-base font-semibold text-navy-900">
                    Effort-Aware Batch Ranking ({batchResult.batch.count} Modules)
                  </h2>
                  <p className="text-xs text-slate-500">
                    Sorted by calibrated defect risk density (Risk per LOC). Module #1 saved to history.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => navigate(`/predictions/${batchResult.prediction._id}`)}
                  className="text-xs font-medium text-blue-600 hover:underline"
                >
                  Inspect Saved Module #1
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase">
                    <tr>
                      <th className="px-4 py-2.5">Row</th>
                      <th className="px-4 py-2.5">LOC</th>
                      <th className="px-4 py-2.5">Prediction</th>
                      <th className="px-4 py-2.5">Calibrated Risk</th>
                      <th className="px-4 py-2.5">Risk / 1k LOC</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {[...batchResult.batch.results]
                      .sort((a, b) => b.riskDensityPerLoc - a.riskDensityPerLoc)
                      .map((r) => (
                        <tr key={r.rowNumber}>
                          <td className="px-4 py-2.5 font-mono">#{r.rowNumber}</td>
                          <td className="px-4 py-2.5 font-mono">{r.extractedMetrics.loc}</td>
                          <td className="px-4 py-2.5">
                            <span
                              className={`px-2 py-0.5 rounded-full font-medium ${
                                r.predictedClass === 'Defective'
                                  ? 'bg-rose-50 text-rose-700'
                                  : 'bg-emerald-50 text-emerald-700'
                              }`}
                            >
                              {r.predictedClass}
                            </span>
                          </td>
                          <td className="px-4 py-2.5 font-mono">{r.calibratedRiskPercent}%</td>
                          <td className="px-4 py-2.5 font-mono">{(r.riskDensityPerLoc * 1000).toFixed(2)}</td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Right: Model Configuration */}
        <div className="lg:col-span-4 space-y-5">
          <div className="card-surface p-5 space-y-4">
            <h2 className="text-base font-semibold text-navy-900">Model Configuration</h2>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">NASA Dataset Model Domain</label>
              <select
                value={dataset}
                onChange={(e) => setDataset(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
              >
                <option value="cm1">NASA CM1 (Spacecraft Instrument)</option>
                <option value="pc1">NASA PC1 (Flight Software)</option>
                <option value="kc1">NASA KC1 (Storage Management)</option>
                <option value="kc2">NASA KC2 (Science Data Processing)</option>
              </select>
            </div>

            <label className="flex items-start gap-2.5 p-3 rounded-lg bg-blue-50/70 border border-blue-200 cursor-pointer">
              <input
                type="checkbox"
                checked={useBest}
                onChange={(e) => setUseBest(e.target.checked)}
                className="mt-1 rounded border-slate-300"
              />
              <div>
                <div className="text-sm font-medium text-navy-900">Use Deployed Best (Highest MCC)</div>
                {deployedBest && (
                  <div className="text-xs text-blue-700 mt-0.5 font-mono">
                    {deployedBest.model} · {deployedBest.strategy} · MCC {deployedBest.mcc}
                  </div>
                )}
              </div>
            </label>

            {!useBest && (
              <div className="space-y-3 pt-1">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Classifier</label>
                  <select
                    value={modelName}
                    onChange={(e) => setModelName(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                  >
                    <option value="LogisticRegression">Logistic Regression</option>
                    <option value="RandomForest">Random Forest</option>
                    <option value="XGBoost">XGBoost</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Imbalance Strategy</label>
                  <select
                    value={strategy}
                    onChange={(e) => setStrategy(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                  >
                    <option value="original">Original Dataset</option>
                    <option value="smote">SMOTE Oversampling</option>
                    <option value="class_weighted">Class Weighted</option>
                  </select>
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Decision Threshold Rule</label>
              <select
                value={thresholdRule}
                onChange={(e) => setThresholdRule(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
              >
                <option value="recommended">Recommended (Best MCC Rule)</option>
                <option value="tuned">MCC-Tuned Threshold</option>
                <option value="0.5">Standard 0.50 Threshold</option>
              </select>
            </div>
          </div>

          <div className="card-surface p-5 space-y-2.5 text-xs text-slate-600">
            <div className="flex items-center gap-2 font-semibold text-navy-900 text-sm">
              <Info className="h-4 w-4 text-blue-600" />
              Pipeline Integrity Guarantees
            </div>
            <p className="flex items-start gap-2">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0 mt-0.5" />
              Exact 21-feature schema & order verified before inference.
            </p>
            <p className="flex items-start gap-2">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0 mt-0.5" />
              Uses Platt-calibrated probabilities alongside tuned decision thresholds.
            </p>
            <p className="flex items-start gap-2">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0 mt-0.5" />
              Uploaded source files are never stored permanently or used to retrain models.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
