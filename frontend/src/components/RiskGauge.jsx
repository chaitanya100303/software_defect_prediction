export default function RiskGauge({ risk = 0, band = { name: 'Low', color: 'emerald' } }) {
  const clamped = Math.max(0, Math.min(1, Number(risk) || 0));
  const pct = (clamped * 100).toFixed(1);
  const radius = 72;
  const circumference = Math.PI * radius;
  const dashOffset = circumference * (1 - clamped);

  const colorMap = {
    emerald: { stroke: '#059669', badge: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
    amber: { stroke: '#D97706', badge: 'bg-amber-50 text-amber-700 border-amber-200' },
    rose: { stroke: '#E11D48', badge: 'bg-rose-50 text-rose-700 border-rose-200' },
    slate: { stroke: '#475569', badge: 'bg-slate-100 text-slate-700 border-slate-200' },
  };
  const palette = colorMap[band?.color] || colorMap.slate;

  return (
    <div className="flex flex-col items-center">
      <div className="relative w-48 h-28 flex items-end justify-center">
        <svg viewBox="0 0 180 100" className="w-full h-full overflow-visible">
          <path
            d="M 18 90 A 72 72 0 0 1 162 90"
            fill="none"
            stroke="#E2E8F0"
            strokeWidth="12"
            strokeLinecap="round"
          />
          <path
            d="M 18 90 A 72 72 0 0 1 162 90"
            fill="none"
            stroke={palette.stroke}
            strokeWidth="12"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            className="transition-all duration-500 ease-out"
          />
        </svg>
        <div className="absolute bottom-1 text-center">
          <div className="text-2xl font-bold text-navy-900 font-mono">{pct}%</div>
          <div className="text-[11px] uppercase tracking-wider text-slate-500 font-medium">Calibrated Risk</div>
        </div>
      </div>

      <span className={`mt-2 inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${palette.badge}`}>
        {band?.name || 'Configured'} Band (Configurable)
      </span>
    </div>
  );
}
