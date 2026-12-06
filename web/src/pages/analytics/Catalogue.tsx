import { useEffect, useState } from 'react';
import { CalendarCheck, Compass, Gauge, Megaphone, Save } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { api, formatRiyadh } from '../../api';
import { formatNumber, formatCount, COUNT_FORMS } from '../../lib/format';
import Modal from '../../components/Modal';
import { Money } from '../../components/Money';
import {
  CADENCE_LABELS, CLASS_LABELS, DIMENSION_LABELS, INTEGRATION_LABELS, LAYERS, REFERENCE_LABELS, SOURCE_LABELS, UNIT_SUFFIX,
  spendChannelOptions, type MetricClass, type MetricUnit,
} from '../../metrics';
import { platformLabel, spendChannelLabel, usePlatformLabels } from '../../platforms';
import { Button } from '../../naf/ui/button';
import { Field, FieldMessage, Label } from '../../naf/ui/field';
import { Input } from '../../naf/ui/input';
import { Select } from '../../naf/ui/select';
import { Card } from '../../naf/ui/card';
import { Table, TableHeader, TableBody, TableHead, TableRow, TableCell } from '../../naf/ui/table';
import { Badge } from '../../naf/ui/badge';
import { useNotice } from '../../naf/ui/notice';

/* دليل المؤشرات — كلُّ ما يُقاس، بمصدره ودوريته ومستهدفه.

   وهو الشاشة التي تُقرأ حين يُسأل «هل نقيس كذا؟». والمؤشر الذي لا مصدر له
   اليوم يظهر هنا بلا قيمة: ثغرةٌ معروفة مكتوبة، لا رقمٌ مفقود لا يعرف أحد
   أنه كان مطلوباً. */

const CLASS_ICON: Record<MetricClass, LucideIcon> = {
  north_star: Compass,
  operational: Gauge,
  vanity: Megaphone,
};

type Definition = {
  key: string; layer: string; name_ar: string; name_en: string; unit: MetricUnit;
  class: MetricClass; source: string; integration_key: string | null; cadence: string;
  dim_key: string; target_value: number | null; target_direction: string;
  target_min: number | null; target_max: number | null; board_rank: number | null;
  benchmark_value: number | null; benchmark_note: string | null;
  decision: string | null; reviewed_at: string | null;
};

function TargetText({ d }: { d: Definition }) {
  if (d.target_direction === 'range') {
    if (d.target_min === null && d.target_max === null) return <span className="muted">لا مستهدف</span>;
    return <bdi>{d.target_min ?? '—'} – {d.target_max ?? '—'}</bdi>;
  }
  if (d.target_value === null) return <span className="muted">لا مستهدف</span>;
  if (d.unit === 'currency') return <Money value={d.target_value} />;
  return <bdi>{formatNumber(d.target_value)}{UNIT_SUFFIX[d.unit]}</bdi>;
}

export default function Catalogue({ canManage, period, start, onChanged }: {
  canManage: boolean;
  period: string;
  start: string;
  onChanged: () => void;
}) {
  const [defs, setDefs] = useState<Definition[]>([]);
  const [layer, setLayer] = useState('');
  const [picked, setPicked] = useState<Definition | null>(null);
  const [msg, setMsg] = useState('');

  function load() {
    api.get('/metrics/definitions').then((d) => setDefs(d.definitions || [])).catch((e) => setMsg(e.message));
  }
  useEffect(load, []);

  const shown = layer ? defs.filter((d) => d.layer === layer) : defs;
  const layerLabel = (key: string) => LAYERS.find((l) => l.key === key)?.label ?? key;

  return (
    <>
      <Card className="p-6" style={{ marginBottom: 'var(--space-4)' }}>
        <div className="row" style={{ alignItems: 'flex-end', gap: 'var(--space-4)' }}>
          <Field className="mb-4" style={{ margin: 0, minWidth: 'calc(var(--spacing) * 50)' }}>
            <Label htmlFor="cat-layer">الطبقة</Label>
            <Select id="cat-layer" value={layer} onChange={(e) => setLayer(e.target.value)}>
              <option value="">كل الطبقات</option>
              {LAYERS.filter((l) => l.key !== 'board' && l.key !== 'catalogue').map((l) => (
                <option key={l.key} value={l.key}>{l.label}</option>
              ))}
            </Select>
          </Field>
          <div className="spacer" />
          <span className="muted" style={{ fontSize: 'var(--text-xs)' }}>
            {formatCount(shown.length, COUNT_FORMS.metric)}
          </span>
        </div>
      </Card>

      {msg && <p className="muted">{msg}</p>}

      <Card className="p-6">
        <div className="table-scroll">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>المؤشر</TableHead><TableHead>الطبقة</TableHead><TableHead>الفئة</TableHead><TableHead>المصدر</TableHead>
                <TableHead>الدورية</TableHead><TableHead>المستهدف</TableHead><TableHead>المعيار القطاعي</TableHead>
                <TableHead>القرار المحتمل</TableHead>{canManage && <TableHead />}
              </TableRow>
            </TableHeader>
            <TableBody>
              {shown.map((d) => {
                const Icon = CLASS_ICON[d.class];
                return (
                  <TableRow key={d.key}>
                    <TableCell>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 'var(--space-2)' }}>
                        {d.board_rank !== null && <Badge><bdi>{d.board_rank}</bdi></Badge>}
                        {d.name_ar}
                      </span>
                    </TableCell>
                    <TableCell className="muted">{layerLabel(d.layer)}</TableCell>
                    <TableCell>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 'var(--space-2)' }}>
                        <Icon size={16} aria-hidden="true" />
                        {CLASS_LABELS[d.class]}
                      </span>
                    </TableCell>
                    <TableCell className="muted">
                      {SOURCE_LABELS[d.source as keyof typeof SOURCE_LABELS] ?? d.source}
                      {d.integration_key && ` — ${INTEGRATION_LABELS[d.integration_key] ?? d.integration_key}`}
                    </TableCell>
                    <TableCell className="muted">{CADENCE_LABELS[d.cadence] ?? d.cadence}</TableCell>
                    <TableCell><TargetText d={d} /></TableCell>
                    <TableCell title={d.benchmark_note ?? undefined}>
                      {d.benchmark_value === null
                        ? <span className="muted">—</span>
                        : <bdi>{formatNumber(d.benchmark_value)}{UNIT_SUFFIX[d.unit]}</bdi>}
                    </TableCell>
                    {/* الدليل: لا تقس ما لا تنوي التصرف بناءً عليه. والخانة
                        الفارغة هنا سؤالٌ مطروح لا نقصٌ في العرض. */}
                    <TableCell className="muted">{d.decision ?? '—'}</TableCell>
                    {canManage && (
                      <TableCell>
                        <Button variant="outline" type="button" onClick={() => setPicked(d)}>تسجيل</Button>
                      </TableCell>
                    )}
                  </TableRow>
                );
              })}
              {shown.length === 0 && (
                <TableRow><TableCell colSpan={canManage ? 9 : 8} className="muted">لا مؤشر في هذه الطبقة بعد.</TableCell></TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </Card>

      {/* المفتاح على المؤشر: اللوح يبدأ حقوله من `def` مرّةً واحدة عند تركيبه،
          فبلا مفتاحٍ يبقى مستهدفُ المؤشر السابق مكتوباً في خانة التالي. */}
      {picked && (
        <RecordPanel
          key={picked.key}
          def={picked}
          period={period}
          start={start}
          onClose={() => setPicked(null)}
          onSaved={() => { setPicked(null); load(); onChanged(); }}
        />
      )}
    </>
  );
}

/* تسجيل قيمةٍ ومستهدفٍ لمؤشر — القيمة تحمل اسم من أدخلها ووقته.

   ═══ ولماذا في نافذة لا تحت الجدول ═══

   كان اللوح يُلحق بعد بطاقة الجدول، والجدول مئةٌ واثنان وعشرون صفاً بلا سقف
   ارتفاع — ستّة آلاف بكسل على الشاشة العريضة وتسعة على الجوال. فمن ضغط
   «تسجيل» على صفٍّ في الأعلى فتح لوحاً على بُعد ستّة آلاف بكسل تحت أسفل
   الشاشة: لا شيء يتغيّر أمامه، فيضغط ثانيةً وثالثة ثم يبلّغ أن الزرّ معطّل.

   والنافذة تحلّ هذا بلا حساب: `position: fixed` في وسط الشاشة أيّاً كان
   موضع الصفّ المضغوط، ولا تحتاج تمريراً ولا تخمين ارتفاع. */
function RecordPanel({ def, period, start, onClose, onSaved }: {
  def: Definition; period: string; start: string; onClose: () => void; onSaved: () => void;
}) {
  const [value, setValue] = useState('');
  const [dimValue, setDimValue] = useState('');
  const [note, setNote] = useState('');
  const [target, setTarget] = useState(def.target_value === null ? '' : String(def.target_value));
  const [benchmark, setBenchmark] = useState(def.benchmark_value === null ? '' : String(def.benchmark_value));
  const [decision, setDecision] = useState(def.decision ?? '');
  const [msg, setMsg] = useState('');
  const notice = useNotice(); // نجاح الفعل وخطؤه رسالةٌ عابرة — naf-notice، naf-terms §٤
  const [busy, setBusy] = useState(false);

  /* «المنصة» تُختار ولا تُكتب (naf-terms §١٣ «أبعاد تفصيل المؤشّر»): كان الحقل
     نصّاً حرّاً تسميته مفتاحه، فيُكتب «إنستغرام» مرةً و`instagram` أخرى فيصيران
     صفّين في التفصيل. والخيار الفارغ هو الإجمالي — القيمة بلا بُعد. */
  const byPlatform = def.dim_key === 'platform';
  const isSpend = def.key === 'ad_spend';
  const labels = usePlatformLabels();
  const [enabled, setEnabled] = useState<string[]>([]);
  useEffect(() => {
    if (!byPlatform) return;
    // الصمت قرار: قائمةُ خياراتٍ لحقل — وبدونها يبقى «الإجمالي» قابلاً للتسجيل
    api.get('/settings').then((d) => setEnabled(d.settings?.enabled_platforms || [])).catch(() => {});
  }, [byPlatform]);
  const platformOptions = isSpend ? spendChannelOptions(enabled) : enabled;
  const optionLabel = (p: string) => (isSpend ? spendChannelLabel(p, labels) : platformLabel(p, labels));

  async function saveValue() {
    const n = Number(value);
    // الخانة الفارغة تُردّ صراحةً: `Number('')` صفرٌ صحيح، فحفظُها يكتب صفراً
    // مكان الغياب — وهو ما يمنعه احتساب المؤشرات صراحةً، فلا يُدخله التسجيل.
    if (value.trim() === '' || !Number.isFinite(n)) { setMsg('القيمة يجب أن تكون رقماً.'); return; }
    setBusy(true);
    try {
      await api.post('/metrics/values', {
        metric_key: def.key, period, start, value: n,
        dim_value: dimValue || undefined, note: note || undefined,
      });
      notice.show('تم تسجيل القيمة', 'success');
      onSaved();
    } catch (e: any) { notice.show(e.message, 'error'); } finally { setBusy(false); }
  }

  async function saveTarget() {
    setBusy(true);
    try {
      await api.put(`/metrics/definitions/${def.key}/target`, {
        target_value: target === '' ? null : Number(target),
        target_direction: def.target_direction,
        benchmark_value: benchmark === '' ? null : Number(benchmark),
        benchmark_note: def.benchmark_note,
        decision: decision.trim() === '' ? null : decision.trim(),
      });
      notice.show('تم تسجيل المستهدف', 'success');
      onSaved();
    } catch (e: any) { notice.show(e.message, 'error'); } finally { setBusy(false); }
  }

  /** يُسقط وسم الاستحقاق حتى تمرّ دورية المؤشر — المراجعة فعلٌ يُسجَّل. */
  async function markReviewed() {
    setBusy(true);
    try {
      await api.post(`/metrics/definitions/${def.key}/reviewed`);
      notice.show('تم تسجيل المراجعة', 'success');
      onSaved();
    } catch (e: any) { notice.show(e.message, 'error'); } finally { setBusy(false); }
  }

  return (
    <Modal title={def.name_ar} onClose={onClose}>
      <p className="muted" style={{ fontSize: 'var(--text-xs)', marginTop: 0 }}>
        الفترة المسجَّل فيها: <bdi>{start}</bdi> · {CADENCE_LABELS[period] ?? period}
      </p>

      <div className="row" style={{ alignItems: 'flex-end', gap: 'var(--space-3)' }}>
        <Field className="mb-4" style={{ margin: 0 }}>
          <Label htmlFor="mv-value">القيمة</Label>
          <Input id="mv-value" inputMode="decimal" value={value} onChange={(e) => setValue(e.target.value)} />
        </Field>
        {def.dim_key && (
          <Field className="mb-4" style={{ margin: 0 }}>
            <Label htmlFor="mv-dim">{DIMENSION_LABELS[def.dim_key] ?? def.dim_key}</Label>
            {byPlatform ? (
              <Select id="mv-dim" value={dimValue} onChange={(e) => setDimValue(e.target.value)}>
                <option value="">الإجمالي</option>
                {platformOptions.map((p) => <option key={p} value={p}>{optionLabel(p)}</option>)}
              </Select>
            ) : (
              <Input id="mv-dim" value={dimValue} onChange={(e) => setDimValue(e.target.value)} />
            )}
          </Field>
        )}
        <Field className="mb-4" style={{ margin: 0, flex: 1, minWidth: 'calc(var(--spacing) * 40)' }}>
          <Label htmlFor="mv-note">ملاحظة</Label>
          <Input id="mv-note" value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>
        <Button disabled={busy} onClick={saveValue}><Save size={20} /> حفظ</Button>
      </div>

      {/* المرجعية ثلاث: مقارنةٌ زمنية تُحسب، ومستهدفٌ نلتزم به، ومعيارٌ
          عليه القطاع. والقرار رابعٌ يسأل السؤال قبل أن يُجمع الرقم. */}
      <div className="row" style={{ alignItems: 'flex-end', gap: 'var(--space-3)', marginTop: 'var(--space-3)' }}>
        <Field className="mb-4" style={{ margin: 0, maxWidth: 'calc(var(--spacing) * 35)' }}>
          <Label htmlFor="mv-target">{REFERENCE_LABELS.target}</Label>
          <Input id="mv-target" inputMode="decimal" value={target} onChange={(e) => setTarget(e.target.value)} />
        </Field>
        <Field className="mb-4" style={{ margin: 0, maxWidth: 'calc(var(--spacing) * 40)' }}>
          <Label htmlFor="mv-benchmark">{REFERENCE_LABELS.benchmark}</Label>
          <Input id="mv-benchmark" inputMode="decimal" value={benchmark} onChange={(e) => setBenchmark(e.target.value)} />
        </Field>
        <Field className="mb-4" style={{ margin: 0, flex: 1, minWidth: 'calc(var(--spacing) * 50)' }}>
          <Label htmlFor="mv-decision">{REFERENCE_LABELS.decision}</Label>
          <Input id="mv-decision" value={decision} onChange={(e) => setDecision(e.target.value)} />
        </Field>
        <Button variant="outline" disabled={busy} onClick={saveTarget}><Save size={20} /> حفظ المرجعية</Button>
      </div>

      <div className="row" style={{ gap: 'var(--space-3)', marginTop: 'var(--space-3)' }}>
        <span className="muted" style={{ fontSize: 'var(--text-xs)' }}>
          {REFERENCE_LABELS.reviewed_at}:{' '}
          {def.reviewed_at ? <bdi>{formatRiyadh(def.reviewed_at)}</bdi> : 'لم يُراجع بعد'}
        </span>
        <Button variant="outline" disabled={busy} onClick={markReviewed}>
          <CalendarCheck size={20} /> تسجيل المراجعة
        </Button>
        <div className="spacer" />
        {notice.view}
        {msg && <FieldMessage tone="success">{msg}</FieldMessage>}
      </div>
    </Modal>
  );
}
