import { formatNumber, isolate } from '../lib/format';
import { useEffect, useState } from 'react';
import { Plus, Upload, Trash2, UserMinus, RotateCcw, Search } from 'lucide-react';
import { api, formatRiyadh } from '../api';
import { SubscriptionBadge } from '../components/StateBadge';
import Modal from '../components/Modal';
import { confirmDialog } from '../naf/ui/dialogs';
import { useNotice } from '../naf/ui/notice';
import { Button } from '../naf/ui/button';
import { Field, FieldMessage, Label } from '../naf/ui/field';
import { Input } from '../naf/ui/input';
import { Textarea } from '../naf/ui/textarea';
import { PageHeader } from '../naf/ui/page-header';
import { Card } from '../naf/ui/card';
import { Table, TableHeader, TableBody, TableHead, TableRow, TableCell } from '../naf/ui/table';
import { StatCard } from '../naf/ui/stat-card';
import { SegmentedControl } from '../naf/ui/segmented-control';

const SOURCE_AR: Record<string, string> = {
  article_page: 'صفحة مقالة', manual: 'إضافة يدوية', import: 'استيراد',
};

// إدارة مشتركي النشرة البريدية — مع سجل الموافقة (مطلب نظامي)
export default function Subscribers() {
  const [rows, setRows] = useState<any[]>([]);
  const [counts, setCounts] = useState<any>({ total: 0, active: 0, unsubscribed: 0, bounced: 0 });
  const [status, setStatus] = useState('');
  const [q, setQ] = useState('');
  const [msg, setMsg] = useState('');
  // نجاح الفعل وخطؤه رسالةٌ عابرة (naf-notice، naf-terms §٤)؛ وخطأ التحميل يبقى في موضعه.
  const notice = useNotice();
  const [importing, setImporting] = useState(false);
  const [importText, setImportText] = useState('');
  /* نوافذ المنصة بدل مربّعات المتصفح — العلّة مشروحة في `ConfirmModal`:
     `prompt` بلا تحقّقٍ ولا رسالة خطأ، و`confirm` بخطّ النظام وأزراره
     بلغة المتصفح، وكلاهما لا يتبع الاتجاه ولا الوضعين. */
  const [adding, setAdding] = useState(false);
  const [addForm, setAddForm] = useState({ email: '', name: '' });
  const [addErr, setAddErr] = useState('');

  function load() {
    const p = new URLSearchParams();
    if (status) p.set('status', status);
    if (q) p.set('q', q);
    api.get(`/subscribers?${p}`).then((d) => { setRows(d.subscribers || []); setCounts(d.counts || {}); })
      .catch((e) => setMsg(e.message));
  }
  useEffect(load, [status]);

  function openAdd() { setAddForm({ email: '', name: '' }); setAddErr(''); setAdding(true); }

  async function addOne() {
    const email = addForm.email.trim();
    // التحقّق هنا لا في المتصفّح: فقاعة `required` المدمجة تظهر بلغة
    // المتصفّح لا بلغة المستخدم، وهي علّة `prompt` نفسها.
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
      setAddErr('البريد الإلكتروني غير صالح');
      return;
    }
    try {
      await api.post('/subscribers', { email, name: addForm.name.trim() });
      setAdding(false);
      load();
    } catch (e: any) { setAddErr(e.message); }
  }

  async function doImport() {
    if (!importText.trim()) return;
    try {
      const d = await api.post('/subscribers/import', { text: importText });
      notice.show(`أُضيف ${isolate(d.added)} · تُخطّي ${isolate(d.skipped)}`, 'success');
      setImportText(''); setImporting(false); load();
    } catch (e: any) { notice.show(e.message, 'error'); }
  }

  async function setStatusOf(id: string, s: string) {
    try { await api.patch(`/subscribers/${id}`, { status: s }); load(); }
    catch (e: any) { notice.show(e.message, 'error'); }
  }

  async function remove(id: string) {
    const ok = await confirmDialog({
      title: 'حذف المشترك',
      description: 'يُحذف المشترك وسجلّ موافقته وكل ما سُجّل من إرسالٍ إليه. لا يمكن التراجع عن هذا.',
      confirmLabel: 'حذف',
      destructive: true,
    });
    if (!ok) return;
    try { await api.del(`/subscribers/${id}`); load(); }
    catch (e: any) { notice.show(e.message, 'error'); }
  }

  return (
    <div>
      {notice.view}
      <PageHeader
        title="المشتركون"
        description="قائمة النشرة البريدية مع سجل الموافقة"
        actions={
          <>
            {msg && <FieldMessage tone="error">{msg}</FieldMessage>}
            <Button variant="outline" onClick={() => setImporting((v) => !v)}><Upload size={20} /> استيراد</Button>
            <Button onClick={openAdd}><Plus size={20} /> إضافة</Button>
          </>
        }
        className="mb-4"
      />

      <div className="layout-grid cols-4" style={{ marginBottom: 'var(--space-4)' }}>
        <StatCard label="الإجمالي" value={formatNumber(counts.total || 0)} />
        <StatCard label="نشط" value={formatNumber(counts.active || 0)} />
        <StatCard label="ألغى الاشتراك" value={formatNumber(counts.unsubscribed || 0)} />
        <StatCard label="مرتدّ" value={formatNumber(counts.bounced || 0)} />
      </div>

      {importing && (
        <Card className="p-6" style={{ marginBottom: 'var(--space-4)' }}>
          <h4 style={{ marginTop: 0 }}>استيراد مشتركين</h4>
          <p className="muted" style={{ fontSize: 'var(--text-xs)', marginTop: 0 }}>
            سطر لكل مشترك بصيغة: <code>email@example.com, الاسم</code> — المكرّر يُتخطّى تلقائياً.
          </p>
          <Textarea size="sm" rows={6} value={importText} onChange={(e) => setImportText(e.target.value)}
                    placeholder={'ahmed@example.com, أحمد\nsara@example.com, سارة'} />
          <div className="row" style={{ marginTop: 'var(--space-2)' }}>
            <Button onClick={doImport}>استيراد</Button>
            <Button variant="outline" onClick={() => setImporting(false)}>إلغاء</Button>
          </div>
        </Card>
      )}

      <Card className="p-6" style={{ marginBottom: 'var(--space-3)' }}>
        <div className="row" style={{ gap: 'var(--space-2)' }}>
          {/* ألفاظ «حالات الاشتراك البريدي» بأعيانها، وما تعرضه الشاشة منها: البطاقات
              فوقها تعدّ النشط والملغي والمرتدّ — naf-terms.md «أسماء المجموعات». */}
          <SegmentedControl
            aria-label="حالة الاشتراك"
            value={status}
            onValueChange={setStatus}
            options={[
              { value: '', label: 'كل الحالات' },
              { value: 'active', label: 'نشط' },
              { value: 'unsubscribed', label: 'ألغى الاشتراك' },
              { value: 'bounced', label: 'مرتدّ' },
            ]}
          />
          <div className="spacer" />
          <Input style={{ maxWidth: 'calc(var(--spacing) * 65)' }} placeholder="بحث بالبريد أو الاسم…"
                 value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && load()} />
          <Button variant="outline" size="icon-md" aria-label="بحث" onClick={load}><Search size={20} aria-hidden="true" /></Button>
        </div>
      </Card>

      <Card className="p-6">
        <div className="table-scroll">
          <Table>
            <TableHeader>
              <TableRow><TableHead>البريد</TableHead><TableHead>الاسم</TableHead><TableHead>الحالة</TableHead><TableHead>المصدر</TableHead><TableHead>تاريخ الموافقة</TableHead><TableHead></TableHead></TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((s) => (
                <TableRow key={s.id}>
                  <TableCell>{s.email}</TableCell>
                  <TableCell>{s.name || '—'}</TableCell>
                  <TableCell><SubscriptionBadge state={s.status} /></TableCell>
                  <TableCell className="muted">{SOURCE_AR[s.consent_source] || s.consent_source || '—'}</TableCell>
                  <TableCell className="muted">{s.consent_at ? formatRiyadh(s.consent_at) : '—'}</TableCell>
                  <TableCell>
                    {s.status === 'active'
                      ? <Button variant="outline" size="icon-md" title="إلغاء الاشتراك" onClick={() => setStatusOf(s.id, 'unsubscribed')}><UserMinus size={20} /></Button>
                      : <Button variant="outline" size="icon-md" title="إعادة التفعيل" onClick={() => setStatusOf(s.id, 'active')}><RotateCcw size={20} /></Button>}
                    <Button variant="outline" size="icon-md" title="حذف" onClick={() => remove(s.id)}><Trash2 size={20} /></Button>
                  </TableCell>
                </TableRow>
              ))}
              {rows.length === 0 && <TableRow><TableCell colSpan={6} className="muted">لا مشتركين بعد. أضف أول مشترك أو استورد قائمة.</TableCell></TableRow>}
            </TableBody>
          </Table>
        </div>
      </Card>

      {adding && (
        <Modal title="مشترك جديد" onClose={() => setAdding(false)}>
          <form
            noValidate
            onSubmit={(e) => { e.preventDefault(); addOne(); }}
          >
            <Field className="mb-4">
              <Label htmlFor="sub-email">البريد الإلكتروني</Label>
              <Input
                id="sub-email"
                type="email"
                autoFocus
                value={addForm.email}
                onChange={(e) => setAddForm({ ...addForm, email: e.target.value })}
                placeholder="name@example.com"
              />
            </Field>
            <Field className="mb-4">
              <Label htmlFor="sub-name">الاسم (اختياري)</Label>
              <Input
                id="sub-name"
                value={addForm.name}
                onChange={(e) => setAddForm({ ...addForm, name: e.target.value })}
              />
            </Field>
            {addErr && <FieldMessage tone="error" style={{ fontSize: 'var(--text-xs)' }}>{addErr}</FieldMessage>}
            <div className="row" style={{ gap: 'var(--space-2)' }}>
              <div className="spacer" />
              <Button variant="outline" type="button" onClick={() => setAdding(false)}>إلغاء</Button>
              <Button type="submit">إضافة</Button>
            </div>
          </form>
        </Modal>
      )}

    </div>
  );
}

