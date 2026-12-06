import { useEffect, useState } from 'react';
import { api } from '../api';
import Modal from './Modal';
import { DateRangePicker } from '../naf/ui/date-picker';
import { PlatformIcon, platformLabel } from '../platforms';
import { parsePlatforms } from '../campaigns';
import { Button } from '../naf/ui/button';
import { Field, FieldMessage, Label } from '../naf/ui/field';
import { Input } from '../naf/ui/input';
import { RiyalSymbol } from './Money';
import { Select } from '../naf/ui/select';
import { Textarea } from '../naf/ui/textarea';

/* نموذج الحملة — واحدٌ للإنشاء والتعديل.

   نقطة PATCH كانت في الخادم منذ أول يوم ولا ينادِيها أحد: لا زرّ تعديل
   ولا نموذج. فكانت الحملة تُكتب مرّةً ولا تُصحَّح أبداً. */

type Draft = {
  name: string;
  objective: string;
  start_date: string;
  end_date: string;
  target_platforms: string[];
  owner_id: string;
  budget: string;
  target_impressions: string;
  target_engagement: string;
  target_leads: string;
};

const EMPTY: Draft = {
  name: '', objective: '', start_date: '', end_date: '', target_platforms: [],
  owner_id: '', budget: '', target_impressions: '', target_engagement: '', target_leads: '',
};

function toDraft(campaign: any): Draft {
  return {
    name: campaign.name || '',
    objective: campaign.objective || '',
    start_date: campaign.start_date || '',
    end_date: campaign.end_date || '',
    target_platforms: parsePlatforms(campaign.target_platforms),
    owner_id: campaign.owner_id || '',
    // الفراغ يعني «لا قيمة مسجّلة» ويبقى فراغاً — لا يصير صفراً.
    budget: campaign.budget == null ? '' : String(campaign.budget),
    target_impressions: campaign.target_impressions == null ? '' : String(campaign.target_impressions),
    target_engagement: campaign.target_engagement == null ? '' : String(campaign.target_engagement),
    target_leads: campaign.target_leads == null ? '' : String(campaign.target_leads),
  };
}

export default function CampaignForm({
  campaign,
  onClose,
  onSaved,
}: {
  /** موجودةً يكون النموذج تعديلاً، وغائبةً يكون إنشاءً. */
  campaign?: any;
  onClose: () => void;
  onSaved: (id: string) => void;
}) {
  const editing = !!campaign;
  const [draft, setDraft] = useState<Draft>(() => (campaign ? toDraft(campaign) : EMPTY));
  const [platforms, setPlatforms] = useState<string[]>([]);
  const [owners, setOwners] = useState<{ id: string; name: string }[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => {
    api.get('/settings').then((d) => setPlatforms(d.settings?.enabled_platforms || [])).catch(() => {});
    api.get('/campaigns/meta/owners').then((d) => setOwners(d.owners || [])).catch(() => {});
  }, []);

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft((d) => ({ ...d, [key]: value }));

  async function save() {
    setErr('');
    setBusy(true);
    try {
      const body = { ...draft, owner_id: draft.owner_id || undefined };
      if (editing) {
        await api.patch(`/campaigns/${campaign.id}`, body);
        onSaved(campaign.id);
      } else {
        const r = await api.post('/campaigns', body);
        onSaved(r.id);
      }
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal title={editing ? 'تعديل الحملة' : 'حملة جديدة'} onClose={onClose}>
      <Field className="mb-4">
        <Label htmlFor="camp-name">الاسم</Label>
        <Input
          id="camp-name"
          value={draft.name}
          onChange={(e) => set('name', e.target.value)}
          autoFocus
        />
      </Field>

      <Field className="mb-4">
        <Label htmlFor="camp-objective">هدف الحملة</Label>
        <Textarea size="lg"
          id="camp-objective"
          value={draft.objective}
          onChange={(e) => set('objective', e.target.value)}
        />
      </Field>

      <Field className="mb-4">
        <Label>مدّة الحملة</Label>
        <DateRangePicker
          from={draft.start_date}
          to={draft.end_date}
          onChange={(f, t) => setDraft((d) => ({ ...d, start_date: f, end_date: t }))}
          placeholder="بلا مدّة محدّدة"
        />
      </Field>

      <Field className="mb-4">
        <Label htmlFor="camp-owner">مسؤول الحملة</Label>
        <Select
          id="camp-owner"
          value={draft.owner_id}
          onChange={(e) => set('owner_id', e.target.value)}
        >
          <option value="">—</option>
          {owners.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
        </Select>
      </Field>

      <Field className="mb-4">
        <Label>المنصات المستهدفة</Label>
        <div className="row">
          {platforms.map((p) => {
            const on = draft.target_platforms.includes(p);
            return (
              <Button
                key={p}
                type="button"
                variant={on ? 'default' : 'outline'}
                aria-pressed={on}
                onClick={() => set(
                  'target_platforms',
                  on ? draft.target_platforms.filter((x) => x !== p) : [...draft.target_platforms, p],
                )}
              >
                <PlatformIcon platform={p} size={20} /> {platformLabel(p)}
              </Button>
            );
          })}
        </div>
      </Field>

      <Field className="mb-4">
        <Label htmlFor="camp-budget">الميزانية</Label>
        {/* رمز الريال داخل الحقل على طرفه، والوصف بلا «بالريال» — naf-terms §٥ (v2.36.0). */}
        <span className="relative block">
          <Input
            id="camp-budget"
            type="number"
            inputMode="decimal"
            min="0"
            value={draft.budget}
            onChange={(e) => set('budget', e.target.value)}
            placeholder="المخطّط لا المنفَق"
            aria-describedby="camp-budget-unit"
            className="pe-10 tabular-nums"
          />
          <RiyalSymbol id="camp-budget-unit" className="pointer-events-none absolute inset-y-0 end-3 flex items-center text-muted-foreground" />
        </span>
      </Field>

      {/* المستهدفات — رقمٌ بلا سقفٍ يُقاس عليه لا يقول شيئاً، وشريطُ
          الأداء يعرض «لا مستهدف» صراحةً لِما يُترك فارغاً هنا. */}
      <div className="grid cols-3">
        <Field className="mb-4">
          <Label htmlFor="camp-t-imp">مستهدف الظهور</Label>
          <Input id="camp-t-imp" type="number" inputMode="numeric" min="0"
                 value={draft.target_impressions} onChange={(e) => set('target_impressions', e.target.value)} />
        </Field>
        <Field className="mb-4">
          <Label htmlFor="camp-t-eng">مستهدف التفاعل</Label>
          <Input id="camp-t-eng" type="number" inputMode="numeric" min="0"
                 value={draft.target_engagement} onChange={(e) => set('target_engagement', e.target.value)} />
        </Field>
        <Field className="mb-4">
          <Label htmlFor="camp-t-leads">مستهدف العملاء المحتملين</Label>
          <Input id="camp-t-leads" type="number" inputMode="numeric" min="0"
                 value={draft.target_leads} onChange={(e) => set('target_leads', e.target.value)} />
        </Field>
      </div>

      {err && <FieldMessage tone="error">{err}</FieldMessage>}

      <div className="row">
        <div className="spacer" />
        <Button variant="outline" onClick={onClose}>إلغاء</Button>
        <Button disabled={!draft.name.trim() || busy} onClick={save}>حفظ</Button>
      </div>
    </Modal>
  );
}
