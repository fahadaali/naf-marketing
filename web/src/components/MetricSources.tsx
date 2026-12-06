import { isolate, formatNumber } from '../lib/format';
import { useEffect, useState } from 'react';
import { CircleAlert, CircleQuestionMark, Link2, Link2Off, RefreshCw, Save, Upload } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { api, formatRiyadh } from '../api';
import { useAuth } from '../auth';
import { INTEGRATION_LABELS, SYNC_STATUS_LABELS } from '../metrics';
import { Button } from '../naf/ui/button';
import type { BadgeVariant } from '../api';
import { Badge } from '../naf/ui/badge';
import { Field, FieldMessage, Label } from '../naf/ui/field';
import { Input } from '../naf/ui/input';
import { Card } from '../naf/ui/card';
import { useNotice } from '../naf/ui/notice';

/* مصادر المؤشرات — ثمانيةٌ تُعرض كلُّها ولو لم تُربط.

   من لا يرى المصدر يظنّ المؤشر مستحيلاً. فالمصدر المعطّل يظهر «غير مربوط»،
   ورسالةُ عطله تحمل سببَ المزوّد ووقتَ آخر سحبٍ نجح — فمن يقرأها يعرف عمر
   الرقم المعروض تحته. ورقمٌ قديمٌ يُعرض بلا هذا السطر أسوأ من رقمٍ غائب.

   ولا مفتاح سرّي في هذه الشاشة إطلاقاً: الأسرار عبر `wrangler secret`،
   وما هنا معرّفُ حسابٍ وعنوانُ مصدر. والشاشة تعرض جاهزية السرّ لا قيمته. */

type Integration = {
  key: string;
  is_enabled: boolean;
  config: Record<string, unknown>;
  fields: { key: string; label: string; placeholder?: string }[];
  secret_name: string | null;
  secret_ready: boolean;
  last_sync_at: string | null;
  last_sync_status: string;
  last_error: string | null;
  last_ok_at: string | null;
};

const STATUS_ICON: Record<string, LucideIcon> = {
  ok: Link2,
  never_synced: CircleQuestionMark,
  sync_failed: CircleAlert,
};

const STATUS_BADGE: Record<string, BadgeVariant> = {
  ok: 'success',
  never_synced: 'default',
  sync_failed: 'destructive',
};

/** شارة حالة السحب — تُعرض هنا وفي «مصادر الأرقام» بالمفردات والأيقونات نفسها. */
export function SyncStateChip({ enabled, status }: { enabled: boolean; status: string }) {
  if (!enabled) {
    return <Badge><Link2Off size={16} /> غير مربوط</Badge>;
  }
  const Icon = STATUS_ICON[status] ?? CircleQuestionMark;
  return (
    <Badge variant={STATUS_BADGE[status] ?? 'default'}>
      <Icon size={16} />
      {SYNC_STATUS_LABELS[status] ?? status}
    </Badge>
  );
}

function StateChip({ i }: { i: Integration }) {
  return <SyncStateChip enabled={i.is_enabled} status={i.last_sync_status} />;
}

export default function MetricSources() {
  const { can } = useAuth();
  const canLink = can('integrations.manage');
  const canSync = can('metrics.manage');

  const [rows, setRows] = useState<Integration[]>([]);
  const [drafts, setDrafts] = useState<Record<string, Record<string, string>>>({});
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState('');
  const notice = useNotice(); // نجاح الفعل وخطؤه رسالةٌ عابرة — naf-notice، naf-terms §٤
  const [contract, setContract] = useState('');

  function load() {
    api.get('/integrations').then((d) => {
      setRows(d.integrations || []);
      setContract(d.contract || '');
      const next: Record<string, Record<string, string>> = {};
      for (const i of d.integrations || []) {
        next[i.key] = {};
        for (const f of i.fields) next[i.key][f.key] = String(i.config?.[f.key] ?? '');
      }
      setDrafts(next);
    }).catch((e) => setMsg(e.message));
  }
  useEffect(load, []);

  async function save(key: string, patch: { is_enabled?: boolean; config?: Record<string, string> }) {
    setBusy(key); setMsg('');
    try {
      await api.put(`/integrations/${key}`, patch);
      notice.show('تم الحفظ', 'success');
      load();
    } catch (e: any) { notice.show(e.message, 'error'); } finally { setBusy(''); }
  }

  async function sync(key: string) {
    setBusy(key); setMsg('جارٍ السحب…');
    try {
      await api.post(`/integrations/${key}/sync`);
      setMsg(''); notice.show('تم السحب', 'success');
      load();
    } catch (e: any) { setMsg(''); notice.show(e.message, 'error'); load(); } finally { setBusy(''); }
  }

  /** رفع ملفّ تصدير منصة إدارة العملاء — المسار الذي يعمل بلا مفتاح خدمة. */
  async function importCrm(file: File) {
    setBusy('crm'); setMsg('جارٍ القراءة…');
    try {
      const payload = JSON.parse(await file.text());
      const d = await api.post('/integrations/crm/import', payload);
      setMsg(''); notice.show(`تم الاستيراد — العملاء المحتملون: ${isolate(formatNumber(d.leads))} · العملاء: ${isolate(formatNumber(d.clients))} · القضايا: ${isolate(formatNumber(d.cases))}`, 'success');
      load();
    } catch (e: any) {
      setMsg(''); notice.show(e?.message || 'الملف ليس JSON صالحاً. ارفع ملف التصدير كما نزّلته.', 'error');
    } finally { setBusy(''); }
  }

  return (
    <Card className="p-6" style={{ marginTop: 'var(--space-4)' }}>
      <div className="row">
        <h3 style={{ margin: 0 }}>مصادر المؤشرات</h3>
        <div className="spacer" />
        {notice.view}
        {msg && <FieldMessage tone="success">{msg}</FieldMessage>}
      </div>
      <p className="muted" style={{ fontSize: 'var(--text-xs)' }}>
        من هنا تصل أرقام الطبقات التي لا تملكها المنصة. والمفاتيح السرّية عبر أسرار كلاودفلير — لا تُكتب هنا.
      </p>

      {rows.map((i) => (
        <Card className="p-6" key={i.key} style={{ marginTop: 'var(--space-3)' }}>
          <div className="row">
            <strong>{INTEGRATION_LABELS[i.key] ?? i.key}</strong>
            <StateChip i={i} />
            <div className="spacer" />
            {canLink && (
              <label className="muted" style={{ fontSize: 'var(--text-xs)', display: 'inline-flex', gap: 'var(--space-2)', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={i.is_enabled}
                  disabled={busy === i.key}
                  onChange={(e) => save(i.key, { is_enabled: e.target.checked })}
                />
                مربوط
              </label>
            )}
            {canSync && i.is_enabled && (
              <Button variant="outline" disabled={busy === i.key} onClick={() => sync(i.key)}>
                <RefreshCw size={20} /> سحب الآن
              </Button>
            )}
          </div>

          {i.secret_name && (
            <p className="muted" style={{ fontSize: 'var(--text-xs)', margin: 'var(--space-2) 0 0' }}>
              السرّ <bdi>{i.secret_name}</bdi> — {i.secret_ready ? 'مضبوط' : 'غير مضبوط'}
            </p>
          )}

          {/* عمر الرقم: آخر سحبٍ نجح، وسببُ العطل إن وقع */}
          {i.is_enabled && (
            <p className="muted" style={{ fontSize: 'var(--text-xs)', margin: 'var(--space-1) 0 0' }}>
              {i.last_ok_at
                ? <>آخر سحبٍ ناجح <bdi>{formatRiyadh(i.last_ok_at)}</bdi></>
                : 'لم يُسحب بعد'}
              {i.last_sync_status === 'sync_failed' && i.last_error && <> — {i.last_error}</>}
            </p>
          )}

          {canLink && i.fields.length > 0 && (
            <div className="row" style={{ alignItems: 'flex-end', gap: 'var(--space-3)', marginTop: 'var(--space-3)' }}>
              {i.fields.map((f) => (
                <Field className="mb-4" key={f.key} style={{ margin: 0, minWidth: 'calc(var(--spacing) * 45)' }}>
                  <Label htmlFor={`${i.key}-${f.key}`}>{f.label}</Label>
                  <Input
                    id={`${i.key}-${f.key}`}
                    placeholder={f.placeholder}
                    value={drafts[i.key]?.[f.key] ?? ''}
                    onChange={(e) => setDrafts({ ...drafts, [i.key]: { ...drafts[i.key], [f.key]: e.target.value } })}
                  />
                </Field>
              ))}
              <Button disabled={busy === i.key} onClick={() => save(i.key, { config: drafts[i.key] })}>
                <Save size={20} /> حفظ
              </Button>
            </div>
          )}

          {i.key === 'crm' && canSync && (
            <div style={{ marginTop: 'var(--space-3)' }}>
              <p className="muted" style={{ fontSize: 'var(--text-xs)', margin: '0 0 var(--space-2)' }}>
                أو ارفع ملف التصدير من منصة إدارة العملاء — يعمل دون مفتاح خدمة.
              </p>
              <Button asChild variant="outline"><label style={{ cursor: 'pointer' }}>
                <Upload size={20} /> رفع ملف التصدير
                <input
                  type="file"
                  accept="application/json,.json"
                  className="sr-only"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) importCrm(file);
                    e.target.value = '';
                  }}
                />
              </label></Button>
            </div>
          )}
        </Card>
      ))}

      {contract && (
        <p className="muted" style={{ fontSize: 'var(--text-xs)', marginTop: 'var(--space-3)' }}>
          المصادر التي لا واجهة موحّدة لها تُنادى بعقدٍ واحد، وردّها: <bdi>{contract}</bdi>
        </p>
      )}
    </Card>
  );
}
