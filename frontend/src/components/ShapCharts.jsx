import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
  Cell,
} from 'recharts';

export function ShapContributionChart({ features = [], limit = 12 }) {
  const data = features.slice(0, limit).map((f) => ({
    name: f.feature,
    label: f.label,
    shapValue: f.shapValue,
    absShap: f.absShap,
    value: f.value,
  }));

  return (
    <div className="h-80 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 8, right: 12, left: 4, bottom: 8 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
          <XAxis type="number" tick={{ fontSize: 11, fill: '#475569' }} />
          <YAxis
            type="category"
            dataKey="name"
            width={92}
            tick={{ fontSize: 10.5, fill: '#0F172A', fontFamily: 'JetBrains Mono' }}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: '#FFFFFF',
              borderColor: '#E2E8F0',
              borderRadius: '8px',
              color: '#0F172A',
              fontSize: '12px',
              boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)',
            }}
            formatter={(val, _name, item) => [
              `${val >= 0 ? '+' : ''}${val} (Metric value: ${item.payload.value})`,
              item.payload.label,
            ]}
          />
          <ReferenceLine x={0} stroke="#64748B" strokeWidth={1.5} />
          <Bar dataKey="shapValue" radius={[4, 4, 4, 4]}>
            {data.map((entry, idx) => (
              <Cell key={idx} fill={entry.shapValue >= 0 ? '#E11D48' : '#2563EB'} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function ShapImportanceChart({ features = [], limit = 10 }) {
  const data = features.slice(0, limit).map((f) => ({
    name: f.feature,
    label: f.label,
    absShap: f.absShap,
    shapValue: f.shapValue,
  }));

  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 8, right: 12, left: 4, bottom: 8 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
          <XAxis type="number" tick={{ fontSize: 11, fill: '#475569' }} />
          <YAxis
            type="category"
            dataKey="name"
            width={92}
            tick={{ fontSize: 10.5, fill: '#0F172A', fontFamily: 'JetBrains Mono' }}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: '#FFFFFF',
              borderColor: '#E2E8F0',
              borderRadius: '8px',
              color: '#0F172A',
              fontSize: '12px',
              boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)',
            }}
            formatter={(val, _name, item) => [`|SHAP| = ${val}`, item.payload.label]}
          />
          <Bar dataKey="absShap" fill="#2563EB" radius={[0, 4, 4, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
