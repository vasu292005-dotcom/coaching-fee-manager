import { Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { formatINR } from '../../utils/currency';

const COLORS = ['#059669', '#f59e0b', '#e11d48'];

export function CollectionStatusChart({ collected, pending, overdue, height = 260 }) {
  const data = [
    { name: 'Collected', value: Math.max(0, collected) },
    { name: 'Pending', value: Math.max(0, pending) },
    { name: 'Overdue', value: Math.max(0, overdue) },
  ].filter((d) => d.value > 0);

  return (
    <div style={{ width: '100%', height }}>
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={data}
            dataKey="value"
            nameKey="name"
            cx="50%"
            cy="46%"
            innerRadius={56}
            outerRadius={82}
            paddingAngle={3}
          >
            {data.map((entry, idx) => (
              <Cell key={entry.name} fill={COLORS[idx % COLORS.length]} />
            ))}
          </Pie>
          <Tooltip
            formatter={(val) => formatINR(val)}
            contentStyle={{
              borderRadius: '10px',
              border: '1px solid #e2e8f0',
              fontSize: '12px',
            }}
          />
          <Legend wrapperStyle={{ fontSize: '12px' }} />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}
