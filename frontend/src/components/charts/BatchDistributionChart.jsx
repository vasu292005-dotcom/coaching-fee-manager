import { Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';

const BATCH_COLORS = ['#4f46e5', '#059669', '#0ea5e9', '#8b5cf6', '#f59e0b'];

const TOOLTIP_STYLE = {
  backgroundColor: '#ffffff',
  borderRadius: '12px',
  border: '1px solid #e2e8f0',
  boxShadow: '0 10px 25px -5px rgba(15, 23, 42, 0.1)',
  fontSize: '12px',
  padding: '8px 12px',
};

export function BatchDistributionChart({ data, height = 270 }) {
  return (
    <div style={{ width: '100%', height }}>
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={data}
            dataKey="students"
            nameKey="name"
            cx="50%"
            cy="43%"
            innerRadius={56}
            outerRadius={80}
            paddingAngle={3}
            stroke="#ffffff"
            strokeWidth={2}
          >
            {data.map((entry, idx) => (
              <Cell key={entry.id} fill={BATCH_COLORS[idx % BATCH_COLORS.length]} />
            ))}
          </Pie>
          <Tooltip
            formatter={(val, name) => [`${val} students`, name]}
            contentStyle={TOOLTIP_STYLE}
          />
          <Legend
            iconType="circle"
            iconSize={8}
            wrapperStyle={{ fontSize: '11px', color: '#475569', paddingTop: '6px' }}
          />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}
