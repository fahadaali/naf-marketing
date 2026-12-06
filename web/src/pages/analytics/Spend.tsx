import { useEffect, useState } from 'react';
import { Save } from 'lucide-react';
import { api } from '../../api';
import { formatNumber } from '../../lib/format';
import { Money } from '../../components/Money';
import { SOURCE_LABELS, spendChannelOptions } from '../../metrics';
import { PlatformIcon, spendChannelLabel, usePlatformLabels } from '../../platforms';
import { Button } from '../../naf/ui/button';
import { Field, FieldMessage, Label } from '../../naf/ui/field';
import { Input } from '../../naf/ui/input';
import { Select } from '../../naf/ui/select';
import { Card } from '../../naf/ui/card';
import { Table, TableHeader, TableBody, TableHead, TableRow, TableCell } from '../../naf/ui/table';
import { useNotice } from '../../naf/ui/notice';

/* الإنفاق الإعلاني — تقف عليه الطبقة الخامسة كلها.

   بلا إنفاق مسجَّل لا تكلفة نقرة ولا تكلفة عميل ولا عائد على الإنفاق. ويصل
   من تكامل إعلاني مربوط أو يُدخَل هنا، وعمود «المصدر» يقول أيّهما. */

type SpendRow = {
  id: string; platform: string; campaign_id: string; amount: number;
  impressions: number; clicks: number; conversions: number;
  source: string; entered_by_name: string | null;
};

export default function Spend({ canManage, period, start, onSaved }: {
  canManage: boolean; period: string; start: string; onSaved: () => void;
}) {
  const [rows, setRows] = useState<SpendRow[]>([]);
  const [platforms, setPlatforms] = useState<string[]>([]);
  const [form, setForm] = useState({ platform: '', amount: '', impressions: '', clicks: '' });
  const [msg, setMsg] = useState('');
  const notice = useNotice(); // نجاح الفعل وخطؤه رسالةٌ عابرة — naf-notice، naf-terms §٤
  const [busy, setBusy] = useState(false);
  const labels = usePlatformLabels();

  function load() {
    api.get(`/metrics/spend?period=${period}&start=${start}`)
      .then((d) => setRows(d.spend || []))
      .catch((e) => setMsg(e.message));
  }
  useEffect(load, [period, start]);
  useEffect(() => {
    const apply = (enabled: string[]) => {
      const list = spendChannelOptions(enabled);
      setPlatforms(list);
      setForm((f) => (f.platform ? f : { ...f, platform: list[0] ?? '' }));
    };
    // الصمت قرار: قائمةُ منصاتٍ لحقل اختيار — والقراءة الأساسية أعلاه تُبلّغ.
    // وبلا الإعدادات تبقى القناتان «إعلانات Google» و«أخرى»
    api.get('/settings').then((d) => apply(d.settings?.enabled_platforms || [])).catch(() => apply([]));
  }, []);

  const total = rows.reduce((s, r) => s + (r.amount || 0), 0);

  async function save() {
    const amount = Number(form.amount);
    if (!form.platform) { setMsg('اختر المنصة.'); return; }
    if (!Number.isFinite(amount) || amount < 0) { setMsg('المبلغ يجب أن يكون رقماً موجباً.'); return; }
    setBusy(true);
    try {
      await api.post('/metrics/spend', {
        period, start, platform: form.platform, amount,
        impressions: Number(form.impressions) || 0,
        clicks: Number(form.clicks) || 0,
      });
      notice.show('تم الحفظ', 'success');
      setForm({ ...form, amount: '', impressions: '', clicks: '' });
      load();
      onSaved();
    } catch (e: any) { notice.show(e.message, 'error'); } finally { setBusy(false); }
  }

  return (
    <Card className="p-6" style={{ marginTop: 'var(--space-4)' }}>
      <div className="row">
        <h4 style={{ margin: 0 }}>الإنفاق الإعلاني</h4>
        <div className="spacer" />
        {rows.length > 0 && (
          <span className="muted" style={{ fontSize: 'var(--text-xs)' }}>
            الإجمالي <Money value={total} />
          </span>
        )}
      </div>

      <div className="table-scroll" style={{ marginTop: 'var(--space-3)' }}>
        <Table>
          <TableHeader>
            <TableRow><TableHead>المنصة</TableHead><TableHead>المبلغ</TableHead><TableHead>الظهور</TableHead><TableHead>النقرات</TableHead><TableHead>المصدر</TableHead></TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r) => (
              <TableRow key={r.id}>
                <TableCell>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 'var(--space-2)' }}>
                    <PlatformIcon platform={r.platform} size={16} /> {spendChannelLabel(r.platform, labels)}
                  </span>
                </TableCell>
                <TableCell><Money value={r.amount} /></TableCell>
                <TableCell><bdi>{formatNumber(r.impressions)}</bdi></TableCell>
                <TableCell><bdi>{formatNumber(r.clicks)}</bdi></TableCell>
                <TableCell className="muted">
                  {SOURCE_LABELS[r.source as keyof typeof SOURCE_LABELS] ?? r.source}
                  {r.entered_by_name ? ` — ${r.entered_by_name}` : ''}
                </TableCell>
              </TableRow>
            ))}
            {rows.length === 0 && (
              <TableRow><TableCell colSpan={5} className="muted">لا إنفاق مسجّل لهذه الفترة. سجّله أو اربط مصدره.</TableCell></TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      {canManage && (
        <div className="row" style={{ alignItems: 'flex-end', gap: 'var(--space-3)', marginTop: 'var(--space-3)' }}>
          <Field className="mb-4" style={{ margin: 0, minWidth: 'calc(var(--spacing) * 38)' }}>
            <Label htmlFor="sp-platform">المنصة</Label>
            <Select id="sp-platform" value={form.platform} onChange={(e) => setForm({ ...form, platform: e.target.value })}>
              {platforms.map((p) => <option key={p} value={p}>{spendChannelLabel(p, labels)}</option>)}
            </Select>
          </Field>
          <Field className="mb-4" style={{ margin: 0, maxWidth: 'calc(var(--spacing) * 35)' }}>
            <Label htmlFor="sp-amount">المبلغ</Label>
            <Input id="sp-amount" inputMode="decimal" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
          </Field>
          <Field className="mb-4" style={{ margin: 0, maxWidth: 'calc(var(--spacing) * 35)' }}>
            <Label htmlFor="sp-impressions">الظهور</Label>
            <Input id="sp-impressions" inputMode="numeric" value={form.impressions} onChange={(e) => setForm({ ...form, impressions: e.target.value })} />
          </Field>
          <Field className="mb-4" style={{ margin: 0, maxWidth: 'calc(var(--spacing) * 35)' }}>
            <Label htmlFor="sp-clicks">النقرات</Label>
            <Input id="sp-clicks" inputMode="numeric" value={form.clicks} onChange={(e) => setForm({ ...form, clicks: e.target.value })} />
          </Field>
          <Button disabled={busy} onClick={save}><Save size={20} /> حفظ</Button>
          <div className="spacer" />
          {notice.view}
          {msg && <FieldMessage tone="success">{msg}</FieldMessage>}
        </div>
      )}
    </Card>
  );
}
