import { useEffect, useState } from 'react';
import { api, FORMAT_LABELS } from '../api';
import Modal from './Modal';
import { DatePicker } from '../naf/ui/date-picker';
import { PlatformIcon, platformLabel } from '../platforms';
import { EMPTY_PLAN, pillarsFrom, planPayload, type PlanDraft } from '../planning';
import { lockedState, type PlatformState } from '../postPlatforms';
import { CalendarClock, CircleX, Loader, Send, TriangleAlert, type LucideIcon } from 'lucide-react';
import { Button } from '../naf/ui/button';
import { Checkbox } from '../naf/ui/checkbox';
import type { BadgeVariant } from '../api';
import { Badge } from '../naf/ui/badge';
import { Field, FieldMessage, Label } from '../naf/ui/field';
import { Input } from '../naf/ui/input';
import { Select } from '../naf/ui/select';
import { Textarea } from '../naf/ui/textarea';

/* حال المنصة على رقاقتها — أيقونةٌ ولونٌ ونصٌّ للقارئ الآلي، لا لونٌ وحده. والأيقونات
   من naf-icons: «مجدول» و«متأخر» و«منشور» من دورة حياة المحتوى، و«فاشل» من الإرسال،
   و`Loader` لما يجري الآن كـ«قيد الإرسال». والنصوص هي شارات «مواعيد النشر». */
const STATE_MARK: Record<Exclude<PlatformState, 'none'>, { icon: LucideIcon; label: string; tone: BadgeVariant }> = {
  pending: { icon: CalendarClock, label: 'معلّق', tone: 'info' },
  late: { icon: TriangleAlert, label: 'متأخر', tone: 'destructive' },
  processing: { icon: Loader, label: 'قيد النشر', tone: 'info' },
  published: { icon: Send, label: 'منشور', tone: 'success' },
  failed: { icon: CircleX, label: 'فاشل', tone: 'destructive' },
};

/* حقول خطة المحتوى ونافذة «إضافة فكرة».

   مكوّن ميزةٍ مشترك بين صفحتين — المحرّر وإدارة المحتوى والتقويم — كـ`CampaignForm`،
   لا عنصر سجلّ. والحقول وتسمياتها من naf-terms «حقول خطة المحتوى»، بلا أيقونات:
   كلٌّ منها حقلٌ بعنوانٍ نصّي ظاهر (naf-icons، بعد «حالات الحملة»). */

export type PlanOptions = {
  platforms: string[];
  labels: Record<string, string>;
  assignees: { id: string; name: string }[];
  pillars: string[];
  campaigns: { id: string; name: string }[];
};

/** خيارات الحقول من الإعدادات والمسؤولين والحملات — ثلاثة نداءات تسقط صامتة. */
export function usePlanOptions(): PlanOptions {
  const [opts, setOpts] = useState<PlanOptions>({ platforms: [], labels: {}, assignees: [], pillars: [], campaigns: [] });
  useEffect(() => {
    // الصمت قرار: خيارٌ غائب يُبقي حقله على «بلا …» ولا يمنع الحفظ
    api.get('/settings').then((d) => setOpts((o) => ({
      ...o,
      platforms: d.settings?.enabled_platforms || [],
      labels: d.settings?.platform_labels || {},
      pillars: pillarsFrom(d.settings),
    }))).catch(() => {});
    api.get('/posts/meta/assignees').then((d) => setOpts((o) => ({ ...o, assignees: d.assignees || [] }))).catch(() => {});
    api.get('/campaigns').then((d) => setOpts((o) => ({ ...o, campaigns: d.campaigns || [] }))).catch(() => {});
  }, []);
  return opts;
}

/** رقائق منصات التواصل — في حقول الخطة، ونافذة «منصات التواصل»، و«جدولة النشر»،
    ونموذج الحملة. شبكةٌ بأعمدةٍ متساوية (`.plan-platforms`)، والمختارة تُرى بضغط
    خانةٍ بمربّع اختيار `Checkbox` من السجلّ — «اختيار متعدد» — وإطارٍ وسطحٍ
    للمختارة. وكان الزرّ يبدّل variant فتصير المختارة فاتحةً في الداكن والباقية
    داكنة، فلا يُعرف ما اختير. */
export function PlatformChips({
  platforms, labels, selected, onChange, states = {}, disabled = false, labelledBy,
}: {
  platforms: string[];
  labels: Record<string, string>;
  selected: string[];
  onChange: (v: string[]) => void;
  states?: Record<string, PlatformState>;
  disabled?: boolean;
  labelledBy: string;
}) {
  return (
    <div className="plan-platforms" role="group" aria-labelledby={labelledBy}>
      {platforms.map((p) => {
        const on = selected.includes(p);
        const state = states[p];
        const mark = state && state !== 'none' ? STATE_MARK[state] : null;
        const locked = disabled || lockedState(state);
        return (
          <label key={p} className="platform-cell" data-checked={on || undefined} data-disabled={locked || undefined}>
            <Checkbox
              checked={on}
              disabled={locked}
              onChange={() => onChange(on ? selected.filter((x) => x !== p) : [...selected, p])}
            />
            <PlatformIcon platform={p} size={20} />
            <span className="platform-cell-name">{platformLabel(p, labels)}</span>
            {mark && (
              <Badge variant={mark.tone} title={mark.label}>
                <mark.icon size={16} aria-hidden="true" />
                <span className="sr-only">{mark.label}</span>
              </Badge>
            )}
          </label>
        );
      })}
    </div>
  );
}

export function PlanFields({
  draft,
  onChange,
  options,
  disabled = false,
  idPrefix,
  assigneeName,
  states = {},
}: {
  draft: PlanDraft;
  onChange: (d: PlanDraft) => void;
  options: PlanOptions;
  disabled?: boolean;
  /** يميّز معرّفات الحقول حين تظهر الحقول في نافذةٍ فوق صفحةٍ فيها مثلها. */
  idPrefix: string;
  /** اسم المسؤول الحالي إن لم يكن بين الخيارات — حسابٌ عُطّل بعد إسناده. */
  assigneeName?: string;
  /** حال كل منصةٍ من مواعيدها — تظهر على رقاقتها، والمنشورة والتي تُنشر الآن مقفلة. */
  states?: Record<string, PlatformState>;
}) {
  const set = <K extends keyof PlanDraft>(key: K, value: PlanDraft[K]) => onChange({ ...draft, [key]: value });
  const id = (k: string) => `${idPrefix}-${k}`;
  // ما سُجّل على المحتوى يبقى خياراً وإن غاب من القائمة، فلا يُمسح بحفظٍ لم يقصده أحد
  const pillars = draft.pillar && !options.pillars.includes(draft.pillar) ? [...options.pillars, draft.pillar] : options.pillars;
  const assignees = draft.assignee_id && !options.assignees.some((a) => a.id === draft.assignee_id)
    ? [...options.assignees, { id: draft.assignee_id, name: assigneeName || draft.assignee_id }]
    : options.assignees;
  const platforms = [...options.platforms, ...draft.planned_platforms.filter((p) => !options.platforms.includes(p))];

  return (
    <>
      <Field className="mb-4">
        <Label htmlFor={id('day')}>يوم النشر المستهدف</Label>
        <DatePicker id={id('day')} value={draft.planned_on} onChange={(v) => set('planned_on', v)} placeholder="بلا يوم محدّد" disabled={disabled} />
      </Field>

      <Field className="mb-4">
        <Label id={id('platforms')}>منصات التواصل</Label>
        <PlatformChips
          platforms={platforms}
          labels={options.labels}
          selected={draft.planned_platforms}
          onChange={(v) => set('planned_platforms', v)}
          states={states}
          disabled={disabled}
          labelledBy={id('platforms')}
        />
      </Field>

      <Field className="mb-4">
        <Label htmlFor={id('format')}>الشكل</Label>
        <Select id={id('format')} value={draft.format} onChange={(e) => set('format', e.target.value)} disabled={disabled}>
          {Object.entries(FORMAT_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </Select>
      </Field>

      <Field className="mb-4">
        <Label htmlFor={id('assignee')}>مسؤول التنفيذ</Label>
        <Select id={id('assignee')} value={draft.assignee_id} onChange={(e) => set('assignee_id', e.target.value)} disabled={disabled}>
          <option value="">بلا مسؤول</option>
          {assignees.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
        </Select>
      </Field>

      <Field className="mb-4">
        <Label htmlFor={id('pillar')}>السلسلة</Label>
        <Select id={id('pillar')} value={draft.pillar} onChange={(e) => set('pillar', e.target.value)} disabled={disabled}>
          <option value="">بلا سلسلة</option>
          {pillars.map((p) => <option key={p} value={p}>{p}</option>)}
        </Select>
      </Field>

      <Field className="mb-4">
        <Label htmlFor={id('campaign')}>الحملة</Label>
        <Select id={id('campaign')} value={draft.campaign_id} onChange={(e) => set('campaign_id', e.target.value)} disabled={disabled}>
          <option value="">بدون حملة</option>
          {options.campaigns.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </Select>
      </Field>

      <Field className="mb-4">
        <Label htmlFor={id('brief')}>ملخّص الفكرة</Label>
        <Textarea size="lg" id={id('brief')} value={draft.brief} onChange={(e) => set('brief', e.target.value)} disabled={disabled} />
      </Field>
    </>
  );
}

/** نافذة «إضافة فكرة»: عنوانٌ إلزاميّ وحقول الخطة، بلا نصّ — فتُنشأ فكرةً. */
export default function PlanItemModal({
  day = '',
  onClose,
  onCreated,
}: {
  /** يوم النشر المستهدف مملوءاً سلفاً — من خانة يومه في التقويم. */
  day?: string;
  onClose: () => void;
  onCreated: (id: string) => void;
}) {
  const options = usePlanOptions();
  const [title, setTitle] = useState('');
  const [draft, setDraft] = useState<PlanDraft>({ ...EMPTY_PLAN, planned_on: day });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  async function submit() {
    setErr('');
    if (!title.trim()) return setErr('هذا الحقل مطلوب');
    setBusy(true);
    try {
      const r = await api.post('/posts', { title: title.trim(), body: '', source: 'manual', ...planPayload(draft) });
      onCreated(r.id);
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal title="إضافة فكرة" onClose={onClose}>
      <Field className="mb-4">
        <Label htmlFor="plan-new-title">العنوان</Label>
        <Input id="plan-new-title" value={title} onChange={(e) => setTitle(e.target.value)} autoFocus />
      </Field>
      <PlanFields draft={draft} onChange={setDraft} options={options} idPrefix="plan-new" />
      {err && <FieldMessage tone="error">{err}</FieldMessage>}
      <div className="row">
        <div className="spacer" />
        <Button variant="outline" type="button" onClick={onClose}>إلغاء</Button>
        <Button type="button" disabled={busy} onClick={submit}>إضافة</Button>
      </div>
    </Modal>
  );
}
