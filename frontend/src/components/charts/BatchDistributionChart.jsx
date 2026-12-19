import { Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';

const BATCH_COLORS = ['#0f172a', '#059669', '#2563eb', '#7c3aed', '#d97706'];

export function BatchDistributionChart({ data, height = 260 }) {
  return (
    <div style={{ width: '100%', height }}>
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={data}
            dataKey="students"
            nameKey="name"
            cx="50%"
            cy="44%"
            innerRadius={52}
            outerRadius={78}
            paddingAngle={3}
          >
            {data.map((entry, idx) => (
              <Cell key={entry.id} fill={BATCH_COLORS[idx % BATCH_COLORS.length]} />
            ))}
          </Pie>
          <Tooltip
            formatter={(val, name) => [`${val} students`, name]}
            contentStyle={{
              backgroundColor: '#ffffff',
              borderRadius: '10px',
              border: '1px solid #e2e8f0',
              fontSize: '12px',
            }}
          />
          <Legend wrapperStyle={{ fontSize: '11px' }} />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}
