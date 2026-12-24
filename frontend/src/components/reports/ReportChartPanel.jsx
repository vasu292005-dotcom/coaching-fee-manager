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
import { formatCompactINR, formatINR } from '../../utils/currency';
import { Card, CardHeader } from '../common/Card';

const TOOLTIP_STYLE = {
  backgroundColor: '#ffffff',
  borderRadius: '12px',
  border: '1px solid #e2e8f0',
  boxShadow: '0 10px 25px -5px rgba(15, 23, 42, 0.1)',
  fontSize: '12px',
  padding: '8px 12px',
};

function EmptyChartMessage({ label }) {
  return (
    <div className="h-[260px] flex items-center justify-center text-xs text-slate-500 bg-slate-50/70 rounded-xl border border-dashed border-slate-200">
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
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" strokeOpacity={0.8} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <YAxis tickFormatter={formatCompactINR} tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} width={52} />
                <Tooltip contentStyle={TOOLTIP_STYLE} cursor={{ fill: '#f8fafc' }} formatter={(val) => [formatINR(val), 'Collected']} />
                <Bar dataKey="collected" name="Daily Collection" fill="#059669" radius={[4, 4, 0, 0]} />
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
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" strokeOpacity={0.8} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <YAxis tickFormatter={formatCompactINR} tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} width={52} />
                <Tooltip contentStyle={TOOLTIP_STYLE} cursor={{ fill: '#f8fafc' }} formatter={(val, name) => [formatINR(val), name]} />
                <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
                <Bar dataKey="upiAndBank" name="UPI & Bank" fill="#4f46e5" stackId="a" />
                <Bar dataKey="cash" name="Cash" fill="#059669" stackId="a" radius={[4, 4, 0, 0]} />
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
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" strokeOpacity={0.8} />
                <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <YAxis tickFormatter={formatCompactINR} tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} width={52} />
                <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(val, name) => [formatINR(val), name]} />
                <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
                <Area type="monotone" dataKey="expected" name="Expected" stroke="#64748b" fill="#e2e8f0" fillOpacity={0.35} />
                <Area type="monotone" dataKey="collected" name="Collected" stroke="#059669" fill="#059669" fillOpacity={0.18} strokeWidth={2.5} />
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
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" strokeOpacity={0.8} />
                <XAxis dataKey="batchName" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <YAxis tickFormatter={formatCompactINR} tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} width={52} />
                <Tooltip contentStyle={TOOLTIP_STYLE} cursor={{ fill: '#f8fafc' }} formatter={(val, name) => [formatINR(val), name]} />
                <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
                <Bar dataKey="collected" name="Collected (In Range)" fill="#059669" radius={[4, 4, 0, 0]} />
                <Bar dataKey="pending" name="Session Pending" fill="#e11d48" radius={[4, 4, 0, 0]} />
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
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" strokeOpacity={0.8} />
                <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <YAxis tickFormatter={formatCompactINR} tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} width={52} />
                <Tooltip contentStyle={TOOLTIP_STYLE} cursor={{ fill: '#f8fafc' }} formatter={(val, name) => [formatINR(val), name]} />
                <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
                <Bar dataKey="collected" name="Collected (In Range)" fill="#059669" radius={[4, 4, 0, 0]} />
                <Bar dataKey="pending" name="Pending Balance" fill="#e11d48" radius={[4, 4, 0, 0]} />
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
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" strokeOpacity={0.8} />
                <XAxis dataKey="studentName" tick={{ fontSize: 10, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <YAxis tickFormatter={formatCompactINR} tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} width={52} />
                <Tooltip contentStyle={TOOLTIP_STYLE} cursor={{ fill: '#f8fafc' }} formatter={(val, name) => [formatINR(val), name]} />
                <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
                <Bar dataKey="totalPaid" name="Total Paid" fill="#059669" radius={[4, 4, 0, 0]} />
                <Bar dataKey="pending" name="Pending" fill="#e11d48" radius={[4, 4, 0, 0]} />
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
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" strokeOpacity={0.8} />
              <XAxis dataKey="batchName" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
              <YAxis tickFormatter={formatCompactINR} tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} width={52} />
              <Tooltip contentStyle={TOOLTIP_STYLE} cursor={{ fill: '#f8fafc' }} formatter={(val) => [formatINR(val), 'Pending Fees']} />
              <Bar dataKey="pending" name="Pending Balance" fill="#e11d48" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </Card>
  );
}
