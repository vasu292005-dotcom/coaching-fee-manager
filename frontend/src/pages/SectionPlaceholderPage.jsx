import {
  AlertCircle,
  BarChart3,
  CreditCard,
  GraduationCap,
  Layers,
  LayoutDashboard,
  PlusCircle,
  Settings,
} from 'lucide-react';
import { EmptyState } from '../components/common/EmptyState';
import { PageHeader } from '../components/layout/PageHeader';

const ICON_MAP = {
  LayoutDashboard,
  GraduationCap,
  Layers,
  CreditCard,
  PlusCircle,
  AlertCircle,
  BarChart3,
  Settings,
};

export function SectionPlaceholderPage({ title, description, icon = 'LayoutDashboard' }) {
  const Icon = ICON_MAP[icon] || LayoutDashboard;

  return (
    <div>
      <PageHeader title={title} description={description} />
      <EmptyState
        icon={Icon}
        title={`${title} view ready`}
        description="Layout shell is active and routed. Individual page content will be implemented in the next phase."
      />
    </div>
  );
}
