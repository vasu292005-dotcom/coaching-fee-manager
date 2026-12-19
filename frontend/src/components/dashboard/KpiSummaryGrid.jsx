import { AlertCircle, CalendarClock, GraduationCap, IndianRupee, Layers, ScanLine } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { formatINR } from '../../utils/currency';
import { StatCard } from '../common/StatCard';

export function KpiSummaryGrid({
  isAdmin,
  collectedThisMonth,
  totalPendingDues,
  overdueCount,
  activeStudentCount,
  pendingScreenshotsCount,
  assignedBatchCount,
  todayClassCount,
}) {
  const navigate = useNavigate();

  if (isAdmin) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          label="Collected (Dec 2026)"
          value={formatINR(collectedThisMonth)}
          subtext="Verified manual & UPI receipts"
          icon={IndianRupee}
          tone="emerald"
          onClick={() => navigate('/fees')}
        />
        <StatCard
          label="Total Pending Dues"
          value={formatINR(totalPendingDues)}
          subtext={`${overdueCount} overdue installments (>15d)`}
          icon={AlertCircle}
          tone="rose"
          onClick={() => navigate('/fees')}
        />
        <StatCard
          label="Active Students"
          value={activeStudentCount}
          subtext="Class 11th & 12th enrolled"
          icon={GraduationCap}
          tone="indigo"
          onClick={() => navigate('/students')}
        />
        <StatCard
          label="WhatsApp AI Queue"
          value={pendingScreenshotsCount}
          subtext="Screenshots awaiting review"
          icon={ScanLine}
          tone="amber"
          onClick={() => navigate('/screenshots')}
        />
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
      <StatCard
        label="Assigned Batches"
        value={assignedBatchCount}
        subtext="Class 11th & 12th active"
        icon={Layers}
        tone="indigo"
        onClick={() => navigate('/batches')}
      />
      <StatCard
        label="My Students"
        value={activeStudentCount}
        subtext="Across assigned batches"
        icon={GraduationCap}
        tone="sky"
        onClick={() => navigate('/students')}
      />
      <StatCard
        label="Classes Today"
        value={todayClassCount}
        subtext="Scheduled lectures & tests"
        icon={CalendarClock}
        tone="emerald"
        onClick={() => navigate('/schedule')}
      />
      <StatCard
        label="AI Screenshot Queue"
        value={pendingScreenshotsCount}
        subtext="Upload parent UPI receipts"
        icon={ScanLine}
        tone="amber"
        onClick={() => navigate('/screenshots')}
      />
    </div>
  );
}
