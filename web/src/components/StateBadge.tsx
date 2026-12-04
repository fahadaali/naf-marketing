import {
  Archive,
  CalendarX2,
  CalendarClock,
  CalendarRange,
  CircleCheck,
  CirclePlay,
  CircleSlash,
  CircleX,
  Clock,
  FilePen,
  Link2,
  Link2Off,
  Loader,
  MailCheck,
  MailX,
  ShieldAlert,
  ShieldCheck,
  UserMinus,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { BadgeVariant } from '../api';
import { Badge } from '../naf/ui/badge';

/* شارات الحالات المسجّلة في naf-icons.md#v1.4.0 — لون وأيقونة ونص معاً.
   أربع مجموعات: الاشتراك البريدي، والإرسال البريدي، والربط والتفعيل،
   وحالات الحملة. */

type State = { label: string; badge: BadgeVariant; icon: LucideIcon };

const SUBSCRIPTION: Record<string, State> = {
  active: { label: 'نشط', badge: 'success', icon: CircleCheck },
  pending: { label: 'بانتظار التأكيد', badge: 'warning', icon: Clock },
  unsubscribed: { label: 'ألغى الاشتراك', badge: 'default', icon: UserMinus },
  bounced: { label: 'مرتدّ', badge: 'destructive', icon: MailX },
};

/* «قيد الإرسال» و«أُرسلت» و«فاشل» من جدول الإرسال البريدي.
   و«مسودة» و«مجدول» و«مؤرشف» من جدول دورة حياة المحتوى — النشرة تمرّ
   بالحالتين، فالمصطلح والأيقونة واللون من الجدول الذي يخصّ كلاً منها. */
const DELIVERY: Record<string, State> = {
  draft: { label: 'مسودة', badge: 'default', icon: FilePen },
  scheduled: { label: 'مجدول', badge: 'info', icon: CalendarClock },
  sending: { label: 'قيد الإرسال', badge: 'info', icon: Loader },
  sent: { label: 'أُرسلت', badge: 'success', icon: MailCheck },
  archived: { label: 'مؤرشف', badge: 'default', icon: Archive },
  failed: { label: 'فاشل', badge: 'destructive', icon: CircleX },
};

/* حالات الحملة. طرفاها تقويمان: مدّةٌ حُدّدت ولم تبدأ، ومدّةٌ انقضت.
   ولا CircleCheck لـ«نشطة» وإن حملتها SUBSCRIPTION أعلاه لـ«نشط»:
   صفحة الحملة تعرض شارتها وشارةَ المستهدف وبطاقةَ منشورٍ معتمد معاً،
   فثلاثُ علاماتٍ خضراء متطابقة تُلغي الفرق الذي وُجدت الأيقونة لتقوله.
   و«مكتملة» blue لا green — الاكتمال انقضاءُ مدّةٍ لا حكمٌ بالنجاح. */
const CAMPAIGN: Record<string, State> = {
  planned: { label: 'مخطّطة', badge: 'default', icon: CalendarRange },
  active: { label: 'نشطة', badge: 'success', icon: CirclePlay },
  completed: { label: 'مكتملة', badge: 'info', icon: CalendarX2 },
  archived: { label: 'مؤرشفة', badge: 'default', icon: Archive },
};

/** ثنائيات الربط والتفعيل — النوع يحدّد المصطلح، والقيمة تحدّد الجهة. */
const CONNECTION: Record<string, [State, State]> = {
  enabled: [
    { label: 'مفعّل', badge: 'success', icon: CircleCheck },
    { label: 'معطّل', badge: 'default', icon: CircleSlash },
  ],
  configured: [
    { label: 'مضبوط', badge: 'success', icon: ShieldCheck },
    { label: 'غير مضبوط', badge: 'destructive', icon: ShieldAlert },
  ],
  linked: [
    { label: 'مربوط', badge: 'success', icon: Link2 },
    { label: 'غير مربوط', badge: 'default', icon: Link2Off },
  ],
};

function render(state: State | undefined, fallback: string, size: number) {
  if (!state) return <Badge>{fallback}</Badge>;
  const Icon = state.icon;
  return (
    <Badge variant={state.badge}>
      <Icon size={size} />
      {state.label}
    </Badge>
  );
}

/** حالة مشترك في النشرة البريدية. */
export function SubscriptionBadge({ state, size = 16 }: { state: string; size?: number }) {
  return render(SUBSCRIPTION[state], state, size);
}

/** حالة نشرة بريدية من حيث الإرسال. */
export function DeliveryBadge({ state, size = 16 }: { state: string; size?: number }) {
  return render(DELIVERY[state], state, size);
}

/** ثنائية ربط أو تفعيل: `on` تختار الجهة، و`kind` يختار المصطلح. */
export function ConnectionBadge({
  kind,
  on,
  size = 16,
}: {
  kind: keyof typeof CONNECTION;
  on: boolean;
  size?: number;
}) {
  const [yes, no] = CONNECTION[kind];
  return render(on ? yes : no, '—', size);
}

/* حالة حملة. والمقاس ١٦ — أدنى المقاسات الثلاثة المسجّلة، وهو ما
   يخصّ النصوص والشارات. وما فوقُه في هذا الملفّ ١٣ من قبل التسجيل. */
export function CampaignBadge({ state, size = 16 }: { state: string; size?: number }) {
  return render(CAMPAIGN[state], state, size);
}
