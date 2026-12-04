import {
  Archive,
  CalendarClock,
  CircleCheck,
  CircleDotDashed,
  CircleX,
  Clock,
  FilePen,
  NotepadTextDashed,
  Send,
  TriangleAlert,
  UserCheck,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { STATUS_LABELS, STATUS_BADGE } from '../api';
import { Badge } from '../naf/ui/badge';

/* شارة حالة المحتوى — لون وأيقونة ونص معاً، لا لون وحده.
   الأيقونات من جدول «دورة حياة المحتوى» في naf-icons.md#v1.56.0. */

const STATUS_ICON: Record<string, LucideIcon> = {
  idea: NotepadTextDashed,
  draft: FilePen,
  pending_marketing: Clock,
  pending_gm: UserCheck,
  approved: CircleCheck,
  scheduled: CalendarClock,
  late: TriangleAlert,
  partial: CircleDotDashed,
  published: Send,
  archived: Archive,
  rejected: CircleX,
};

export default function StatusBadge({
  status,
  size = 16,
  iconOnly = false,
}: {
  status: string;
  size?: number;
  iconOnly?: boolean;
}) {
  const Icon = STATUS_ICON[status];
  const label = STATUS_LABELS[status] || status;
  return (
    <Badge variant={STATUS_BADGE[status] || 'default'} title={iconOnly ? label : undefined}>
      {Icon && <Icon size={size} />}
      {!iconOnly && label}
    </Badge>
  );
}
