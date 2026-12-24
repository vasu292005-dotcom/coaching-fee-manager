import { Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { ChartTooltip } from './ChartTooltip';

const BATCH_COLORS = ['#111214', '#047857', '#0284c7', '#d97706', '#64748b'];

export function BatchDistributionChart({ data, height = 265 }) {
  const totalStudents = data.reduce((sum, item) => sum + Number(item.students || 0), 0);

  return (
    <div className="relative" style={{ width: '100%', height }}>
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
            content={
              <ChartTooltip valueFormatter={(val) => `${val} student${val === 1 ? '' : 's'}`} />
            }
          />
          <Legend
            iconType="circle"
            iconSize={7}
            wrapperStyle={{ fontSize: '11px', color: '#57534e', paddingTop: '6px' }}
          />
        </PieChart>
      </ResponsiveContainer>

      {/* Center total callout inside donut */}
      <div className="pointer-events-none absolute inset-x-0 top-[43%] -translate-y-1/2 flex flex-col items-center justify-center">
        <span className="text-xl font-bold font-display text-[#111214] tabular-nums leading-none">
          {totalStudents}
        </span>
        <span className="text-[10px] uppercase tracking-wider text-stone-400 font-medium mt-1">
          Active
        </span>
      </div>
    </div>
  );
}
