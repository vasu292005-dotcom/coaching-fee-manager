import {
  Area,
  AreaChart,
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
import { Card, CardHeader } from '../common/Card';
import { ChartTooltip } from '../charts/ChartTooltip';

function EmptyChartMessage({ label }) {
  return (
    <div className="h-[260px] flex items-center justify-center text-xs text-stone-500 bg-[#fafaf8] rounded-xl border border-dashed border-[#dcdbd4]">
      No settled data available for {label} in this date range.
    </div>
  );
}

export function ReportChartPanel({
  reportType,
  dailyData,
  weeklyData,
  monthlyData,
  batchData,
  classData,
  studentData,
  pendingData,
}) {
  if (reportType === 'daily') {
    return (
      <Card>
        <CardHeader
          title="Daily Collection Graph"
          subtitle="Day-by-day settled fee inflows within the selected date range"
        />
        {dailyData.length === 0 ? (
          <EmptyChartMessage label="daily collections" />
        ) : (
          <div style={{ width: '100%', height: 280 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={dailyData} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#ecebe6" />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#78716c' }} axisLine={false} tickLine={false} />
                <YAxis tickFormatter={formatCompactINR} tick={{ fontSize: 11, fill: '#78716c' }} axisLine={false} tickLine={false} width={50} />
                <Tooltip content={<ChartTooltip />} cursor={{ fill: '#f7f7f5' }} />
                <Bar dataKey="collected" name="Daily Collection" fill="#047857" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </Card>
    );
  }

  if (reportType === 'weekly') {
    return (
      <Card>
        <CardHeader
          title="Weekly Collection Graph"
          subtitle="Weekly aggregated fee collections (Monday–Sunday buckets)"
        />
        {weeklyData.length === 0 ? (
          <EmptyChartMessage label="weekly collections" />
        ) : (
          <div style={{ width: '100%', height: 280 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={weeklyData} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#ecebe6" />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#78716c' }} axisLine={false} tickLine={false} />
                <YAxis tickFormatter={formatCompactINR} tick={{ fontSize: 11, fill: '#78716c' }} axisLine={false} tickLine={false} width={50} />
                <Tooltip content={<ChartTooltip />} cursor={{ fill: '#f7f7f5' }} />
                <Legend iconType="circle" iconSize={7} wrapperStyle={{ fontSize: '11px', color: '#57534e', paddingTop: '8px' }} />
                <Bar dataKey="upiAndBank" name="UPI & Bank" fill="#111214" stackId="a" />
                <Bar dataKey="cash" name="Cash" fill="#047857" stackId="a" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </Card>
    );
  }

  if (reportType === 'monthly') {
    return (
      <Card>
        <CardHeader
          title="Monthly Collection Graph"
          subtitle="Expected vs. Collected vs. Pending fees across months in range"
        />
        {monthlyData.length === 0 ? (
          <EmptyChartMessage label="monthly collections" />
        ) : (
          <div style={{ width: '100%', height: 280 }}>
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={monthlyData} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#ecebe6" />
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#78716c' }} axisLine={false} tickLine={false} />
                <YAxis tickFormatter={formatCompactINR} tick={{ fontSize: 11, fill: '#78716c' }} axisLine={false} tickLine={false} width={50} />
                <Tooltip content={<ChartTooltip />} cursor={{ stroke: '#d6d3d1', strokeDasharray: '3 3' }} />
                <Legend iconType="circle" iconSize={7} wrapperStyle={{ fontSize: '11px', color: '#57534e', paddingTop: '8px' }} />
                <Area type="monotone" dataKey="expected" name="Expected" stroke="#78716c" fill="#e7e5e4" fillOpacity={0.35} />
                <Area type="monotone" dataKey="collected" name="Collected" stroke="#047857" fill="#047857" fillOpacity={0.16} strokeWidth={2.25} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </Card>
    );
  }

  if (reportType === 'batch') {
    return (
      <Card>
        <CardHeader
          title="Batch-Wise Collection Graph"
          subtitle="Collected (in date range) vs. Total Pending per Class 11th & 12th batch"
        />
        {batchData.length === 0 ? (
          <EmptyChartMessage label="batch collections" />
        ) : (
          <div style={{ width: '100%', height: 280 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={batchData} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#ecebe6" />
                <XAxis dataKey="batchName" tick={{ fontSize: 11, fill: '#78716c' }} axisLine={false} tickLine={false} />
                <YAxis tickFormatter={formatCompactINR} tick={{ fontSize: 11, fill: '#78716c' }} axisLine={false} tickLine={false} width={50} />
                <Tooltip content={<ChartTooltip />} cursor={{ fill: '#f7f7f5' }} />
                <Legend iconType="circle" iconSize={7} wrapperStyle={{ fontSize: '11px', color: '#57534e', paddingTop: '8px' }} />
                <Bar dataKey="collected" name="Collected (In Range)" fill="#047857" radius={[4, 4, 0, 0]} />
                <Bar dataKey="pending" name="Session Pending" fill="#be123c" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </Card>
    );
  }

  if (reportType === 'class') {
    return (
      <Card>
        <CardHeader
          title="Class-Wise Collection Graph"
          subtitle="Class 11th vs. Class 12th collected and pending fee comparison"
        />
        {classData.length === 0 ? (
          <EmptyChartMessage label="class collections" />
        ) : (
          <div style={{ width: '100%', height: 280 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={classData} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#ecebe6" />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#78716c' }} axisLine={false} tickLine={false} />
                <YAxis tickFormatter={formatCompactINR} tick={{ fontSize: 11, fill: '#78716c' }} axisLine={false} tickLine={false} width={50} />
                <Tooltip content={<ChartTooltip />} cursor={{ fill: '#f7f7f5' }} />
                <Legend iconType="circle" iconSize={7} wrapperStyle={{ fontSize: '11px', color: '#57534e', paddingTop: '8px' }} />
                <Bar dataKey="collected" name="Collected (In Range)" fill="#047857" radius={[4, 4, 0, 0]} />
                <Bar dataKey="pending" name="Pending Balance" fill="#be123c" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </Card>
    );
  }

  if (reportType === 'student') {
    const topStudents = studentData.slice(0, 10);
    return (
      <Card>
        <CardHeader
          title="Student-Wise Fee Graph"
          subtitle="Session Paid vs. Pending balance across students (showing top 10)"
        />
        {topStudents.length === 0 ? (
          <EmptyChartMessage label="student fees" />
        ) : (
          <div style={{ width: '100%', height: 280 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={topStudents} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#ecebe6" />
                <XAxis dataKey="studentName" tick={{ fontSize: 10, fill: '#78716c' }} axisLine={false} tickLine={false} />
                <YAxis tickFormatter={formatCompactINR} tick={{ fontSize: 11, fill: '#78716c' }} axisLine={false} tickLine={false} width={50} />
                <Tooltip content={<ChartTooltip />} cursor={{ fill: '#f7f7f5' }} />
                <Legend iconType="circle" iconSize={7} wrapperStyle={{ fontSize: '11px', color: '#57534e', paddingTop: '8px' }} />
                <Bar dataKey="totalPaid" name="Total Paid" fill="#047857" radius={[4, 4, 0, 0]} />
                <Bar dataKey="pending" name="Pending" fill="#be123c" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </Card>
    );
  }

  // Pending Fee Report Chart: group pending dues by batch
  const pendingByBatchMap = new Map();
  pendingData.forEach((d) => {
    const prev = pendingByBatchMap.get(d.batchName) || { batchName: d.batchName, pending: 0 };
    prev.pending += d.pending;
    pendingByBatchMap.set(d.batchName, prev);
  });
  const pendingChartData = Array.from(pendingByBatchMap.values());

  return (
    <Card>
      <CardHeader
        title="Pending Fee Distribution Graph"
        subtitle="Remaining unpaid fee balance grouped by batch"
      />
      {pendingChartData.length === 0 ? (
        <EmptyChartMessage label="pending fees" />
      ) : (
        <div style={{ width: '100%', height: 280 }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={pendingChartData} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#ecebe6" />
              <XAxis dataKey="batchName" tick={{ fontSize: 11, fill: '#78716c' }} axisLine={false} tickLine={false} />
              <YAxis tickFormatter={formatCompactINR} tick={{ fontSize: 11, fill: '#78716c' }} axisLine={false} tickLine={false} width={50} />
              <Tooltip content={<ChartTooltip />} cursor={{ fill: '#f7f7f5' }} />
              <Bar dataKey="pending" name="Pending Balance" fill="#be123c" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </Card>
  );
}
