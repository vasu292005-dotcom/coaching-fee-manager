import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatCompactINR } from '../../utils/currency';
import { ChartTooltip } from './ChartTooltip';

export function MonthlyComparisonChart({ data, height = 275 }) {
  return (
    <div style={{ width: '100%', height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, right: 12, left: 0, bottom: 0 }} barGap={4}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#ecebe6" />
          <XAxis
            dataKey="month"
            tick={{ fontSize: 11, fill: '#78716c' }}
            axisLine={false}
            tickLine={false}
            dy={6}
          />
          <YAxis
            tickFormatter={formatCompactINR}
            tick={{ fontSize: 11, fill: '#78716c' }}
            axisLine={false}
            tickLine={false}
            width={50}
          />
          <Tooltip content={<ChartTooltip />} cursor={{ fill: '#f7f7f5' }} />
          <Legend
            iconType="circle"
            iconSize={7}
            wrapperStyle={{ fontSize: '11px', color: '#57534e', paddingTop: '8px' }}
          />
          <Bar dataKey="expected" name="Expected" fill="#d6d3ce" radius={[4, 4, 0, 0]} />
          <Bar dataKey="collected" name="Collected" fill="#047857" radius={[4, 4, 0, 0]} />
          <Bar dataKey="pending" name="Pending" fill="#be123c" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
