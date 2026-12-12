import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Cpu,
  Database,
  FileCode2,
  GitCompare,
  Layers,
  Scale,
  Server,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import BrandMark from '../components/BrandMark';
import { useAuth } from '../context/AuthContext';

const HOW_IT_WORKS = [
  {
    step: '01',
    title: 'Upload Code or Static Metrics',
    desc: 'Upload a Python (.py) file for deterministic AST/McCabe/Halstead metric extraction, upload a NASA-format CSV, or enter the 21 static code metrics manually.',
  },
  {
    step: '02',
    title: 'Validate & Standardize Features',
    desc: 'The backend cleans temporary files immediately and validates exact feature names and ordering before scaling with the trained StandardScaler.',
  },
  {
    step: '03',
    title: 'Predict, Threshold & Calibrate',
    desc: 'Trained Logistic Regression, Random Forest, or XGBoost models evaluate defect risk using MCC-tuned thresholds and Platt sigmoid probability calibration.',
  },
  {
    step: '04',
    title: 'Explain with SHAP & Export PDF',
    desc: 'Inspect top positive/negative metric contributions, empirical percentiles, What-If risk reductions, and download a structured PDF audit report.',
  },
];

const FEATURES = [
  {
    icon: ShieldAlert,
    title: 'Calibrated Risk vs. Confidence',
    desc: 'Clearly separates Platt-calibrated probability of defect from threshold-margin classification confidence so QA teams never confuse the two.',
  },
  {
    icon: Sparkles,
    title: 'SHAP Explainable AI',
    desc: 'Module-level TreeExplainer and linear SHAP attributions in raw metric units with plain-language summaries and non-causal disclaimers.',
  },
  {
    icon: GitCompare,
    title: 'Class Imbalance Handling',
    desc: 'Compares Original, SMOTE oversampling, and Class-Weighted training across 36 validated models on NASA CM1, PC1, KC1, and KC2.',
  },
  {
    icon: Layers,
    title: 'What-If Counterfactual Analysis',
    desc: 'Simulates reducing top risk-driving complexity or Halstead metrics to non-defective medians to estimate risk reduction.',
  },
  {
    icon: BarChart3,
    title: 'Effort-Aware Defect Ranking',
    desc: 'Ranks modules by calibrated risk density per Line of Code (Recall@20%LOC) so inspection effort targets the highest-leverage code first.',
  },
  {
    icon: FileCode2,
    title: 'Audit-Ready PDF Reports',
    desc: 'Generates downloadable PDF reports storing prediction metadata, SHAP tables, percentiles, What-If results, and refactoring guidance.',
  },
];

const METRIC_GROUPS = [
  {
    group: 'Size & Line Counts (5 Metrics)',
    items: 'loc, lOCode, lOComment, lOBlank, locCodeAndComment',
  },
  {
    group: 'McCabe Complexity (4 Metrics)',
    items: 'v(g) Cyclomatic, ev(g) Essential, iv(g) Design, branchCount',
  },
  {
    group: 'Halstead Effort & Volume (12 Metrics)',
    items: 'n, v, l, d, i, e, b, t, uniq_Op, uniq_Opnd, total_Op, total_Opnd',
  },
];

const TECH_STACK = [
  'React.js + Vite',
  'Tailwind CSS',
  'Recharts',
  'Axios + React Router',
  'Node.js + Express.js',
  'MongoDB + Mongoose',
  'JWT + bcrypt',
  'Python + FastAPI',
  'Scikit-learn',
  'XGBoost',
  'Imbalanced-learn (SMOTE)',
  'SHAP',
];

export default function LandingPage() {
  const { isAuthenticated } = useAuth();

  return (
    <div className="min-h-screen bg-white text-slate-900">
      {/* Navbar */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <Link to="/">
            <BrandMark />
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <a href="#overview" className="hover:text-blue-600 transition-colors">
              About Project
            </a>
            <a href="#how-it-works" className="hover:text-blue-600 transition-colors">
              How It Works
            </a>
            <a href="#pipeline" className="hover:text-blue-600 transition-colors">
              ML & Architecture
            </a>
            <a href="#features" className="hover:text-blue-600 transition-colors">
              Features
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            {isAuthenticated ? (
              <Link
                to="/dashboard"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 transition-colors"
              >
                Go to Dashboard
                <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="px-3.5 py-2 rounded-lg text-sm font-medium text-slate-700 hover:text-slate-900 hover:bg-slate-100 transition-colors"
                >
                  Login
                </Link>
                <Link
                  to="/register"
                  className="px-3.5 py-2 rounded-lg border border-slate-300 text-sm font-medium text-slate-800 hover:bg-slate-50 transition-colors"
                >
                  Register
                </Link>
                <Link
                  to="/register"
                  className="hidden sm:inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 transition-colors shadow-sm"
                >
                  Get Started
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="bg-gradient-to-b from-blue-50/90 via-slate-50/60 to-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20 grid lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-100/80 border border-blue-200 text-blue-700 text-xs font-semibold">
              <Cpu className="h-3.5 w-3.5" />
              Final-Year Academic Project · Explainable Software Defect Prediction
            </div>
            <h1 className="text-4xl sm:text-5xl font-bold tracking-tight leading-tight text-slate-900">
              Detect Software Defects Before They Reach Testing.
            </h1>
            <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-2xl">
              <strong>DefectLens</strong> is a full-stack machine learning and explainable AI platform that predicts
              potentially defective software modules prior to QA testing using static code metrics, class imbalance
              handling, calibrated probabilities, and SHAP explanations.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                to={isAuthenticated ? '/predict' : '/register'}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-medium text-sm shadow-sm transition-colors"
              >
                Get Started
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/login"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-white hover:bg-slate-50 border border-slate-300 text-slate-800 font-medium text-sm transition-colors"
              >
                Sign In to Workspace
              </Link>
              <a
                href="#overview"
                className="px-4 py-3 text-sm font-medium text-blue-700 hover:text-blue-800"
              >
                About the Project ↓
              </a>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="rounded-2xl bg-white border border-slate-200 p-6 space-y-4 shadow-md">
              <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                <span className="text-xs font-mono font-semibold text-slate-500">SYSTEM SPECIFICATION</span>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-50 text-blue-700 border border-blue-200">
                  Platt Calibrated
                </span>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3.5 rounded-xl bg-blue-50/60 border border-blue-100">
                  <div className="text-xs text-slate-500">NASA Benchmarks</div>
                  <div className="text-xl font-bold text-slate-900 mt-1 font-mono">4 Datasets</div>
                  <div className="text-[11px] text-slate-500 mt-0.5">CM1 · PC1 · KC1 · KC2</div>
                </div>
                <div className="p-3.5 rounded-xl bg-blue-50/60 border border-blue-100">
                  <div className="text-xs text-slate-500">Trained Models</div>
                  <div className="text-xl font-bold text-slate-900 mt-1 font-mono">36 Configs</div>
                  <div className="text-[11px] text-slate-500 mt-0.5">3 Algorithms × 3 Strategies</div>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
                  <div className="text-xs text-slate-500">Static Code Metrics</div>
                  <div className="text-xl font-bold text-slate-900 mt-1 font-mono">21 Features</div>
                  <div className="text-[11px] text-slate-500 mt-0.5">LOC · McCabe · Halstead</div>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
                  <div className="text-xs text-slate-500">Evaluation Protocol</div>
                  <div className="text-xl font-bold text-slate-900 mt-1 font-mono">5×2 CV</div>
                  <div className="text-[11px] text-slate-500 mt-0.5">Repeated Stratified Folds</div>
                </div>
              </div>
              <div className="space-y-2 pt-1 text-xs text-slate-600">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                  <span>Inner-fold MCC threshold tuning + Platt sigmoid calibration</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                  <span>SHAP feature contributions, percentiles, and What-If simulation</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                  <span>JWT auth, MongoDB history, and downloadable PDF reports</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* About the Project */}
      <section id="overview" className="py-16 lg:py-20 bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="max-w-3xl">
            <span className="text-xs font-mono font-semibold uppercase tracking-wider text-blue-600">
              About the Project
            </span>
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 mt-1">
              Why DefectLens? Solving Imbalance, Calibration & Explainability Together
            </h2>
            <p className="text-slate-600 mt-3 leading-relaxed">
              In real-world software repositories, defective modules typically make up only 7%–28% of codebases.
              Standard machine learning models trained on raw accuracy often miss defective modules, output
              overconfident uncalibrated probabilities, and provide no reasoning for developers. DefectLens directly
              addresses these three research gaps.
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-6">
            <div className="p-6 rounded-xl bg-blue-50/40 border border-blue-100 space-y-2.5">
              <div className="h-9 w-9 rounded-lg bg-blue-600 text-white flex items-center justify-center">
                <Scale className="h-4.5 w-4.5" />
              </div>
              <h3 className="text-base font-semibold text-slate-900">1. Class Imbalance & Threshold Tuning</h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Systematically compares <strong>Original</strong>, <strong>SMOTE</strong>, and{' '}
                <strong>Class-Weighted</strong> pipelines across Logistic Regression, Random Forest, and XGBoost,
                selecting MCC-optimal decision thresholds strictly on inner training folds.
              </p>
            </div>

            <div className="p-6 rounded-xl bg-blue-50/40 border border-blue-100 space-y-2.5">
              <div className="h-9 w-9 rounded-lg bg-blue-600 text-white flex items-center justify-center">
                <BarChart3 className="h-4.5 w-4.5" />
              </div>
              <h3 className="text-base font-semibold text-slate-900">2. Calibrated Risk & Effort Ranking</h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Applies Platt sigmoid calibration to improve Brier scores and cleanly separates{' '}
                <strong>Calibrated Defect Risk %</strong> from <strong>Prediction Confidence %</strong>, plus{' '}
                <strong>Recall@20%LOC</strong> risk-density prioritization.
              </p>
            </div>

            <div className="p-6 rounded-xl bg-blue-50/40 border border-blue-100 space-y-2.5">
              <div className="h-9 w-9 rounded-lg bg-blue-600 text-white flex items-center justify-center">
                <Sparkles className="h-4.5 w-4.5" />
              </div>
              <h3 className="text-base font-semibold text-slate-900">3. Actionable SHAP Explainability</h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Computes module-level SHAP attributions in raw metric units alongside empirical percentiles, developer
                refactoring tips, and live single-metric What-If counterfactual simulations.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="py-16 lg:py-20 bg-slate-50 border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-12">
            <span className="text-xs font-mono font-semibold uppercase tracking-wider text-blue-600">Workflow</span>
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 mt-1">How DefectLens Works</h2>
            <p className="text-slate-600 mt-2">
              An end-to-end pipeline connecting static software metrics to calibrated, explainable defect predictions.
            </p>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {HOW_IT_WORKS.map((item) => (
              <div key={item.step} className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm">
                <div className="text-xs font-mono font-semibold text-blue-600 mb-3">STEP {item.step}</div>
                <h3 className="text-base font-semibold text-slate-900 mb-2">{item.title}</h3>
                <p className="text-sm text-slate-600 leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Architecture & ML Pipeline */}
      <section id="pipeline" className="py-16 lg:py-20 bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="max-w-2xl">
            <span className="text-xs font-mono font-semibold uppercase tracking-wider text-blue-600">
              System Architecture
            </span>
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 mt-1">
              Three-Tier Full-Stack & ML Architecture
            </h2>
            <p className="text-slate-600 mt-2">
              Clean separation between interactive analytics UI, secure REST/MongoDB persistence, and FastAPI model inference.
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-6">
            <div className="p-6 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2">
              <div className="flex items-center gap-2 text-blue-700 font-semibold text-sm">
                <Layers className="h-4 w-4" />
                Frontend Tier (`/frontend`)
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                React.js, Vite, Tailwind CSS, Axios, React Router, and Recharts powering the analytics dashboard,
                upload workflows, risk gauge, SHAP visualizations, and benchmark comparisons.
              </p>
            </div>
            <div className="p-6 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2">
              <div className="flex items-center gap-2 text-blue-700 font-semibold text-sm">
                <Database className="h-4 w-4" />
                Backend & DB Tier (`/backend`)
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                Node.js, Express.js, Mongoose, bcrypt, JWT authentication, Multer temporary upload handling, CSV
                validation, MongoDB persistence, and PDFKit report generation.
              </p>
            </div>
            <div className="p-6 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2">
              <div className="flex items-center gap-2 text-blue-700 font-semibold text-sm">
                <Server className="h-4 w-4" />
                ML Service Tier (`/ml-service`)
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                Python FastAPI serving 36 trained Scikit-learn / XGBoost / SMOTE pipelines, deterministic Python AST
                metric extraction, Platt calibration, SHAP explainability, and What-If simulation.
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-blue-50/40 p-6">
            <h3 className="text-sm font-semibold text-slate-900 mb-4">
              21 Static Software Metrics Analyzed per Module
            </h3>
            <div className="grid md:grid-cols-3 gap-4">
              {METRIC_GROUPS.map((mg) => (
                <div key={mg.group} className="bg-white rounded-lg border border-slate-200 p-4">
                  <div className="text-xs font-semibold text-blue-700 mb-1.5">{mg.group}</div>
                  <p className="text-xs font-mono text-slate-600 leading-relaxed">{mg.items}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Core Features */}
      <section id="features" className="py-16 lg:py-20 bg-slate-50 border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-12">
            <span className="text-xs font-mono font-semibold uppercase tracking-wider text-blue-600">Capabilities</span>
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 mt-1">Core Capabilities</h2>
            <p className="text-slate-600 mt-2">
              Built for rigorous empirical evaluation and practical pre-testing developer inspection.
            </p>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {FEATURES.map(({ icon: Icon, title, desc }) => (
              <div
                key={title}
                className="p-6 rounded-xl border border-slate-200 hover:border-blue-300 transition-colors bg-white shadow-sm"
              >
                <div className="h-10 w-10 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center mb-4">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="text-base font-semibold text-slate-900 mb-1.5">{title}</h3>
                <p className="text-sm text-slate-600 leading-relaxed">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Technologies & Bottom CTA */}
      <section className="py-16 bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          <div className="text-center">
            <h2 className="text-lg font-semibold text-slate-900 mb-5">Technologies Used</h2>
            <div className="flex flex-wrap justify-center gap-2.5">
              {TECH_STACK.map((tech) => (
                <span
                  key={tech}
                  className="px-3.5 py-1.5 rounded-full bg-slate-50 border border-slate-200 text-xs font-medium text-slate-700"
                >
                  {tech}
                </span>
              ))}
            </div>
          </div>

          <div className="rounded-2xl bg-blue-50 border border-blue-200 p-8 sm:p-10 flex flex-col md:flex-row items-center justify-between gap-6">
            <div>
              <h3 className="text-xl font-bold text-slate-900">Ready to Inspect Your Software Modules?</h3>
              <p className="text-sm text-slate-600 mt-1">
                Create an account to upload Python code or NASA metric CSVs, explore SHAP insights, and export PDF reports.
              </p>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <Link
                to={isAuthenticated ? '/dashboard' : '/register'}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium shadow-sm transition-colors"
              >
                {isAuthenticated ? 'Open Dashboard' : 'Get Started Free'}
                <ArrowRight className="h-4 w-4" />
              </Link>
              {!isAuthenticated && (
                <Link
                  to="/login"
                  className="px-4 py-2.5 rounded-lg bg-white border border-slate-300 text-slate-800 text-sm font-medium hover:bg-slate-50"
                >
                  Login
                </Link>
              )}
            </div>
          </div>
        </div>
      </section>

      <footer className="bg-white text-slate-500 py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs">
          <span>DefectLens — An Explainable Software Defect Prediction System with Class Imbalance Handling</span>
          <span>React + Node.js/Express + MongoDB + FastAPI + Scikit-learn + XGBoost + SHAP</span>
        </div>
      </footer>
    </div>
  );
}
