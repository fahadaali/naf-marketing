import { useEffect, useState } from 'react';
import { api, formatRiyadh } from '../api';
import { Button } from '../naf/ui/button';
import { Field, Label } from '../naf/ui/field';
import { Input } from '../naf/ui/input';
import { Select } from '../naf/ui/select';
import { PageHeader } from '../naf/ui/page-header';
import { Card } from '../naf/ui/card';

const ACTION_LABELS: Record<string, string> = {
  login: 'تسجيل دخول',
  login_failed: 'محاولة دخول فاشلة',
  logout: 'تسجيل خروج',
  setup: 'تهيئة أول حساب',
  user_create: 'إنشاء مستخدم',
  user_update: 'تعديل مستخدم',
  permission_change: 'تعديل صلاحية',
  settings_update: 'تعديل إعدادات',
  post_delete: 'حذف محتوى',
  post_unpublish: 'حذف منشور من منصته',
  basecamp_resync: 'إعادة مزامنة بيسكامب',
  report_run: 'توليد تقرير',
  campaign_create: 'إنشاء حملة',
  campaign_update: 'تعديل حملة',
  campaign_status: 'تغيير حالة حملة',
  campaign_archive: 'أرشفة حملة',
  campaign_duplicate: 'إنشاء نسخة من حملة',
  campaign_posts_link: 'ربط محتوى بحملة',
  campaign_posts_unlink: 'فصل محتوى عن حملة',
};

// سجل التدقيق: من فعل ماذا ومتى — للمدير العام فقط
export default function Audit() {
  const [entries, setEntries] = useState<any[]>([]);
  const [actions, setActions] = useState<string[]>([]);
  const [action, setAction] = useState('');
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(false);

  function load() {
    setLoading(true);
    const params = new URLSearchParams();
    if (action) params.set('action', action);
    if (q) params.set('q', q);
    api.get('/audit?' + params.toString())
      .then((d) => { setEntries(d.entries || []); setActions(d.actions || []); })
      .finally(() => setLoading(false));
  }
  useEffect(load, [action]);

  return (
    <div>
      <PageHeader title="سجل التدقيق" description="من فعل ماذا ومتى — الإجراءات الإدارية والحساسة على المنصة" className="mb-6" />

      <Card className="p-6" style={{ marginBottom: 'var(--space-4)' }}>
        <div className="row" style={{ gap: 'var(--space-4)', alignItems: 'flex-end' }}>
          <Field className="mb-4" style={{ margin: 0, minWidth: 'calc(var(--spacing) * 50)' }}>
            <Label>نوع الإجراء</Label>
            <Select value={action} onChange={(e) => setAction(e.target.value)}>
              <option value="">كل الإجراءات</option>
              {actions.map((a) => <option key={a} value={a}>{ACTION_LABELS[a] || a}</option>)}
            </Select>
          </Field>
          <Field className="mb-4" style={{ margin: 0, minWidth: 'calc(var(--spacing) * 50)' }}>
            <Label>اسم الفاعل</Label>
            <form onSubmit={(e) => { e.preventDefault(); load(); }}>
              <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="بحث باسم المستخدم…" />
            </form>
          </Field>
          <Button variant="outline" onClick={load}>بحث</Button>
        </div>
      </Card>

      <Card className="p-6">
        {loading && <p className="muted">جارٍ التحميل…</p>}
        {!loading && (
          <div className="table-scroll">
            <table className="table">
              <thead><tr><th>الفاعل</th><th>الإجراء</th><th>الكيان</th><th>التفاصيل</th><th>الوقت</th></tr></thead>
              <tbody>
                {entries.map((e) => (
                  <tr key={e.id}>
                    <td>{e.actor_name || '—'}</td>
                    <td>{ACTION_LABELS[e.action] || e.action}</td>
                    <td className="muted">{e.entity_type ? `${e.entity_type}${e.entity_id ? ` #${String(e.entity_id).slice(0, 8)}` : ''}` : '—'}</td>
                    <td className="muted">{e.details || '—'}</td>
                    <td className="muted">{formatRiyadh(e.created_at)}</td>
                  </tr>
                ))}
                {entries.length === 0 && <tr><td colSpan={5} className="muted">لا نشاط مسجّل في هذه المدة. وسّع النطاق الزمني.</td></tr>}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
