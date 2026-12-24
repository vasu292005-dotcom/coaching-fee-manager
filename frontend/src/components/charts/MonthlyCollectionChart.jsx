import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatCompactINR } from '../../utils/currency';
import { ChartTooltip } from './ChartTooltip';

export function MonthlyCollectionChart({ data, height = 265 }) {
  return (
    <div style={{ width: '100%', height }}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="dashCollectedGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#047857" stopOpacity={0.18} />
              <stop offset="95%" stopColor="#047857" stopOpacity={0.0} />
            </linearGradient>
          </defs>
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
          <Tooltip
            content={<ChartTooltip />}
            cursor={{ stroke: '#d6d3d1', strokeWidth: 1, strokeDasharray: '3 3' }}
          />
          <Area
            type="monotone"
            dataKey="collected"
            name="Fees Collected"
            stroke="#047857"
            strokeWidth={2.25}
            activeDot={{ r: 5, strokeWidth: 2, stroke: '#ffffff', fill: '#047857' }}
            fillOpacity={1}
            fill="url(#dashCollectedGradient)"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
