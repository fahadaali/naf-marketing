import { formatCount, COUNT_FORMS } from '../lib/format';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Plus, Trash2, CircleAlert, TriangleAlert } from 'lucide-react';
import { Alert } from '../naf/ui/alert';
import { ConnectionBadge } from '../components/StateBadge';
import { api, ROLE_LABELS, formatRiyadh } from '../api';
import { useAuth } from '../auth';
import { settingsTabs, usersTabSections } from '../settingsAccess';
import { KNOWN_PLATFORMS, PLATFORM_META, PlatformIcon, platformLabel, DEFAULT_PLATFORM_PROMPTS } from '../platforms';
import { DEFAULT_TONES, type Tone } from '../tones';
import { PILLAR_MAX, pillarsFrom } from '../planning';
import MetricSources from '../components/MetricSources';
import { Button } from '../naf/ui/button';
import { Badge } from '../naf/ui/badge';
import { Checkbox } from '../naf/ui/checkbox';
import { Field, FieldMessage, Label } from '../naf/ui/field';
import { Input } from '../naf/ui/input';
import { Select } from '../naf/ui/select';
import { Textarea } from '../naf/ui/textarea';
import { PageHeader } from '../naf/ui/page-header';
import { Card } from '../naf/ui/card';
import { Table, TableHeader, TableBody, TableHead, TableRow, TableCell } from '../naf/ui/table';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '../naf/ui/tabs';
import { useNotice } from '../naf/ui/notice';

export default function Settings() {
  const { can } = useAuth();
  const tabs = settingsTabs(can);
  const sections = usersTabSections(can);

  /* `?tab=` يفتح تبويباً بعينه — إشعارُ انفصال حسابٍ في Ayrshare يفتح بطاقة
     المزوّد. وتبويبٌ لا يملكه القارئ يُفتح بدله أوّلُ ما يملك. */
  const [sp] = useSearchParams();
  // `?tab=permissions` القديم يفتح التبويب الذي صار يضمّ الصلاحيات
  const asked = sp.get('tab') === 'permissions' ? 'users' : sp.get('tab');
  const [tab, setTab] = useState(tabs.find((t) => t.id === asked)?.id || tabs[0]?.id || 'users');
  // والإشعار يُفتح والشاشة مفتوحة: يتغيّر الرابط ولا تُنشأ الشاشة من جديد
  useEffect(() => {
    if (asked && tabs.some((t) => t.id === asked)) setTab(asked);
  }, [asked]);

  return (
    <div>
      <Tabs value={tab} onValueChange={setTab}>
        <PageHeader title="الإعدادات">
          <TabsList aria-label="أقسام الإعدادات">
            {tabs.map((t) => (
              <TabsTrigger key={t.id} value={t.id}>{t.label}</TabsTrigger>
            ))}
          </TabsList>
        </PageHeader>
        <TabsContent value="users">
          {tab === 'users' && (
            <div className="flex flex-col gap-4">
              {sections.users && <Users />}
              {sections.permissions && <Permissions />}
            </div>
          )}
        </TabsContent>
        <TabsContent value="feeds">{tab === 'feeds' && <Feeds />}</TabsContent>
        <TabsContent value="platforms">{tab === 'platforms' && <Platforms />}</TabsContent>
        <TabsContent value="pillars">{tab === 'pillars' && <ContentPillars />}</TabsContent>
        <TabsContent value="ai">{tab === 'ai' && <><AITones /><div style={{ height: 'calc(var(--spacing) * 4)' }} /><PlatformPrompts /><div style={{ height: 'calc(var(--spacing) * 4)' }} /><AIMediaProviders /></>}</TabsContent>
        <TabsContent value="integrations">{tab === 'integrations' && <><Integrations /><MetricSources /></>}</TabsContent>
        <TabsContent value="notifications">{tab === 'notifications' && <NotificationSettings />}</TabsContent>
      </Tabs>
    </div>
  );
}

/* ===== المستخدمون =====

   لا إنشاء عضوٍ من هنا. كان زرّ «+ مستخدم» يفتح نموذجاً ينادي
   `POST /api/users`، والمسار محذوفٌ من الخادم منذ أُغلق الدخول المحلي
   (السبب في `src/routes/users.ts`). والطلب لا يطابق مساراً فيسقط إلى
   طبقة الأصول، فيصل الواجهةَ HTML بحالة ٢٠٠ — فيُقرأ نجاحاً، وتُغلق
   النافذة، ولا يُنشأ أحد، ولا رسالة. أي أن الزرّ كان يَعِد بما لا يقع.

   والعضوية تأتي من المركز: يظهر العضو هنا بعد أول دخولٍ له بالدور
   الافتراضي، ويُمنح دوره من هذا الجدول. */
function Users() {
  const [users, setUsers] = useState<any[]>([]);
  function load() { api.get('/users').then((d) => setUsers(d.users)); }
  useEffect(load, []);

  async function toggle(u: any) {
    await api.patch(`/users/${u.id}`, { is_active: !u.is_active });
    load();
  }
  async function changeRole(u: any, role: string) {
    await api.patch(`/users/${u.id}`, { role_name: role });
    load();
  }

  return (
    <Card className="p-6">
      <div className="row" style={{ marginBottom: 'var(--space-1)' }}>
        <h3 style={{ margin: 0 }}>المستخدمون</h3>
      </div>
      <p className="muted" style={{ fontSize: 'var(--text-xs)', marginTop: 0, marginBottom: 'var(--space-3)' }}>
        العضوية من الدخول الموحّد. يظهر العضو هنا بعد أول دخول له، ثم يُمنح دوره.
      </p>
      <div className="table-scroll">
        <Table>
          <TableHeader><TableRow><TableHead>الاسم</TableHead><TableHead>البريد</TableHead><TableHead>الدور</TableHead><TableHead>آخر ظهور</TableHead><TableHead>الحالة</TableHead><TableHead></TableHead></TableRow></TableHeader>
          <TableBody>
            {users.map((u) => (
              <TableRow key={u.id}>
                <TableCell>{u.name}</TableCell>
                <TableCell className="muted">{u.email}</TableCell>
                <TableCell>
                  <Select wrapperClassName="w-38" value={u.role_name} onChange={(e) => changeRole(u, e.target.value)}>
                    {Object.entries(ROLE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </Select>
                </TableCell>
                {/* آخر ظهور — يكتبه الدخول الموحّد مع كل طلب. و«—» لمن
                    لم يدخل بعد، لا صفراً ولا تاريخاً مخترَعاً. */}
                <TableCell className="muted" style={{ whiteSpace: 'nowrap' }}>{formatRiyadh(u.last_seen_at)}</TableCell>
                <TableCell><ConnectionBadge kind="enabled" on={!!u.is_active} /></TableCell>
                <TableCell><Button variant="outline" onClick={() => toggle(u)}>{u.is_active ? 'تعطيل' : 'تفعيل'}</Button></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </Card>
  );
}

/* ===== مصفوفة الصلاحيات ===== */
function Permissions() {
  const [rows, setRows] = useState<any[]>([]);
  const [labels, setLabels] = useState<Record<string, string>>({});
  const roles = ['writer', 'marketing_manager', 'general_manager'];

  function load() {
    api.get('/permissions').then((d) => { setRows(d.permissions); setLabels(d.labels); });
  }
  useEffect(load, []);

  const keys = Array.from(new Set(rows.map((r) => r.permission_key)));
  const val = (role: string, key: string) => rows.find((r) => r.role_name === role && r.permission_key === key)?.allowed === 1;

  async function toggle(role: string, key: string, current: boolean) {
    await api.patch('/permissions', { role_name: role, permission_key: key, allowed: !current });
    load();
  }

  return (
    <Card className="p-6">
      <h3 style={{ marginTop: 0 }}>مصفوفة الصلاحيات</h3>
      <p className="muted" style={{ fontSize: 'var(--text-xs)' }}>التعديل يسري فوراً على كل العمليات (يُتحقق منه على الخادم).</p>
      <div className="table-scroll">
        <Table>
          <TableHeader><TableRow><TableHead>الصلاحية</TableHead>{roles.map((r) => <TableHead key={r} style={{ textAlign: 'center' }}>{ROLE_LABELS[r]}</TableHead>)}</TableRow></TableHeader>
          <TableBody>
            {keys.map((key) => (
              <TableRow key={key}>
                <TableCell>{labels[key] || key}</TableCell>
                {roles.map((role) => {
                  const v = val(role, key);
                  return (
                    <TableCell key={role} style={{ textAlign: 'center' }}>
                      <Checkbox checked={v} onChange={() => toggle(role, key, v)} />
                    </TableCell>
                  );
                })}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </Card>
  );
}

/* ===== خلاصات RSS ===== */
function Feeds() {
  const [feeds, setFeeds] = useState<any[]>([]);
  const [url, setUrl] = useState('');
  const [title, setTitle] = useState('');
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');
  const notice = useNotice(); // نجاح الفعل وخطؤه رسالةٌ عابرة — naf-notice، naf-terms §٤
  function load() { api.get('/rss/feeds').then((d) => setFeeds(d.feeds)); }
  useEffect(load, []);

  async function add() {
    setErr(''); setMsg('');
    try {
      const d = await api.post('/rss/feeds', { url, title });
      setUrl(''); setTitle('');
      if (d.result?.error) {
        notice.show(`أُضيفت الخلاصة لكن تعذّر جلبها: ${d.result.error}`, 'error');
      } else {
        notice.show(`أُضيفت الخلاصة وجُلب منها ${formatCount(d.result?.added ?? 0, COUNT_FORMS.news)}.`, 'success');
      }
      load();
    } catch (e: any) { notice.show(e.message, 'error'); }
  }
  async function del(id: string) { await api.del(`/rss/feeds/${id}`); load(); }

  return (
    <Card className="p-6">
      <h3 style={{ marginTop: 0 }}>خلاصات RSS</h3>
      <div className="row" style={{ marginBottom: 'var(--space-3)' }}>
        <Input style={{ flex: 2 }} placeholder="رابط الخلاصة https://..." value={url} onChange={(e) => setUrl(e.target.value)} />
        <Input style={{ flex: 1 }} placeholder="عنوان (اختياري)" value={title} onChange={(e) => setTitle(e.target.value)} />
        <Button onClick={add}><Plus size={20} /> إضافة</Button>
      </div>
      {notice.view}
      {err && <FieldMessage tone="error">{err}</FieldMessage>}
      {msg && <FieldMessage tone="success">{msg}</FieldMessage>}
      <div className="table-scroll">
        <Table>
          <TableHeader><TableRow><TableHead>العنوان</TableHead><TableHead>الرابط</TableHead><TableHead>أُضيفت</TableHead><TableHead></TableHead></TableRow></TableHeader>
          <TableBody>
            {feeds.map((f) => (
              <TableRow key={f.id}>
                <TableCell>{f.title}</TableCell>
                <TableCell className="muted" style={{ fontSize: 'var(--text-xs)' }}>{f.url}</TableCell>
                <TableCell className="muted">{formatRiyadh(f.created_at)}</TableCell>
                <TableCell><Button variant="destructive" size="icon-md" onClick={() => del(f.id)} title="حذف"><Trash2 size={20} /></Button></TableCell>
              </TableRow>
            ))}
            {feeds.length === 0 && <TableRow><TableCell colSpan={4} className="muted">لا خلاصات بعد. أضِف أول خلاصة RSS.</TableCell></TableRow>}
          </TableBody>
        </Table>
      </div>
    </Card>
  );
}

/* ===== المنصات والمزوّد ===== */
function Platforms() {
  const [enabled, setEnabled] = useState<string[]>([]);
  const [labels, setLabels] = useState<Record<string, string>>({});
  const [provider, setProvider] = useState('mock');
  const [msg, setMsg] = useState('');
  const [customKey, setCustomKey] = useState('');
  const [customLabel, setCustomLabel] = useState('');
  const [err, setErr] = useState('');
  const notice = useNotice(); // نجاح الفعل وخطؤه رسالةٌ عابرة — naf-notice، naf-terms §٤
  useEffect(() => {
    api.get('/settings').then((d) => {
      setEnabled(d.settings?.enabled_platforms || []);
      setLabels(d.settings?.platform_labels || {});
      setProvider(d.settings?.provider_name || 'mock');
    });
  }, []);

  function toggle(key: string) {
    setEnabled((s) => (s.includes(key) ? s.filter((x) => x !== key) : [...s, key]));
  }

  function addCustom() {
    setErr('');
    const key = customKey.trim().toLowerCase().replace(/[^a-z0-9_]/g, '');
    if (!key) return setErr('أدخل معرّفاً لاتينياً للمنصة (مثل: \u2068medium\u2069)');
    if (enabled.includes(key) || KNOWN_PLATFORMS.includes(key)) return setErr('المنصة موجودة مسبقاً');
    setEnabled((s) => [...s, key]);
    if (customLabel.trim()) setLabels((l) => ({ ...l, [key]: customLabel.trim() }));
    setCustomKey('');
    setCustomLabel('');
  }

  function removeCustom(key: string) {
    setEnabled((s) => s.filter((x) => x !== key));
    setLabels((l) => {
      const n = { ...l };
      delete n[key];
      return n;
    });
  }

  async function save() {
    setMsg('');
    // مزوّد النشر Ayrshare وحده — لا يُختار من هنا، فلا يُرسل
    await api.put('/settings', { enabled_platforms: enabled, platform_labels: labels });
    notice.show('تم الحفظ', 'success');
  }

  const customEnabled = enabled.filter((k) => !KNOWN_PLATFORMS.includes(k));

  return (
    <Card className="p-6">
      <h3 style={{ marginTop: 0 }}>المنصات والمزوّد</h3>

      <Field className="mb-4">
        <Label>المنصات المعروفة (فعّل/عطّل)</Label>
        <div className="layout-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(calc(var(--spacing) * 40), 1fr))', gap: 'var(--space-3)' }}>
          {KNOWN_PLATFORMS.map((p) => {
            const on = enabled.includes(p);
            return (
              <Card asChild key={p}>
                <button
                  type="button"
                  onClick={() => toggle(p)}
                  style={{
                    display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 'var(--space-3)', padding: 'var(--space-3) var(--space-3)', cursor: 'pointer',
                    borderColor: on ? 'var(--primary)' : 'var(--border)',
                    background: on ? 'var(--primary-soft)' : 'var(--card)',
                  }}
                >
                  <PlatformIcon platform={p} size={20} />
                  <span style={{ fontWeight: 600, fontSize: 'var(--text-xs)' }}>{PLATFORM_META[p].label}</span>
                  <div className="spacer" />
                  <ConnectionBadge kind="enabled" on={on} />
                </button>
              </Card>
            );
          })}
        </div>
      </Field>

      {customEnabled.length > 0 && (
        <Field className="mb-4">
          <Label>منصات مخصّصة</Label>
          <div className="row">
            {customEnabled.map((k) => (
              <span key={k} className="inline-flex items-center gap-1">
                <Badge><PlatformIcon platform={k} size={16} /> {platformLabel(k, labels)}</Badge>
                <Button variant="ghost" size="icon-sm" title="حذف" aria-label={`حذف ${platformLabel(k, labels)}`} onClick={() => removeCustom(k)}>
                  <Trash2 size={16} aria-hidden="true" />
                </Button>
              </span>
            ))}
          </div>
        </Field>
      )}

      <Field className="mb-4">
        <Label>إضافة منصة مخصّصة</Label>
        <div className="row">
          <Input style={{ flex: 1 }} placeholder={'المعرّف (لاتيني، مثل: \u2068medium\u2069)'} value={customKey} onChange={(e) => setCustomKey(e.target.value)} />
          <Input style={{ flex: 1 }} placeholder="الاسم بالعربية" value={customLabel} onChange={(e) => setCustomLabel(e.target.value)} />
          <Button variant="outline" onClick={addCustom}><Plus size={20} /> إضافة</Button>
        </div>
        {err && <FieldMessage tone="error" style={{ marginTop: 'var(--space-2)' }}>{err}</FieldMessage>}
      </Field>

      <Field className="mb-4">
        <Label>مزوّد النشر الموحّد</Label>
        {/* Ayrshare وحده؛ والتجريبي للتطوير المحلي، لا يُختار من هنا */}
        <p style={{ margin: 0, fontWeight: 600 }}>{provider === 'ayrshare' ? 'Ayrshare' : 'Mock (تجريبي)'}</p>
        <p className="muted" style={{ fontSize: 'var(--text-xs)' }}>مفتاح المزوّد يُضبط عبر Cloudflare Secrets (PROVIDER_API_KEY) ولا يُدار من هنا.</p>
      </Field>

      {provider === 'ayrshare' && <IntegrationHealth />}
      {provider === 'ayrshare' && <ProviderWebhook />}
      {provider === 'ayrshare' && <AutoResponse />}

      {notice.view}
      {msg && <FieldMessage tone="success">{msg}</FieldMessage>}
      <Button onClick={save}>حفظ الإعدادات</Button>
    </Card>
  );
}

/* ===== تسجيل الويب هوك (استقبال فوري للتعليقات/الرسائل/التقييمات) =====
   تحت `/webhooks/ayrshare/manage`. */
function ProviderWebhook() {
  const [hooks, setHooks] = useState<any[]>([]);
  const [msg, setMsg] = useState('');
  const notice = useNotice(); // نجاح الفعل وخطؤه رسالةٌ عابرة — naf-notice، naf-terms §٤
  const [busy, setBusy] = useState(false);

  function refresh() {
    // الصمت قرار: قائمةُ خطّافاتٍ مسجَّلة لدى المزوّد — تعذّرُها لا يمنع
    // التسجيل، وزرُّه يُبلّغ بخطئه إن فشل
    api.get('/webhooks/ayrshare/manage/list').then((d) => setHooks(d.webhooks || [])).catch(() => {});
  }
  useEffect(refresh, []);

  async function register() {
    setBusy(true);
    setMsg('جارٍ التسجيل…');
    try {
      const d = await api.post('/webhooks/ayrshare/manage/register');
      setMsg(''); notice.show(`تم التسجيل: ${d.url}`, 'success');
      refresh();
    } catch (e: any) {
      setMsg(''); notice.show(e.message, 'error');
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    setBusy(true);
    try {
      await api.del(`/webhooks/ayrshare/manage/${id}`);
      refresh();
    } catch (e: any) {
      notice.show(e.message, 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="p-6" style={{ background: 'color-mix(in oklab, var(--muted) 40%, transparent)', marginBottom: 'var(--space-3)' }}>
      <div className="row" style={{ marginBottom: 'var(--space-2)' }}>
        <strong style={{ fontSize: 'var(--text-sm)' }}>الاستقبال الفوري (Webhook)</strong>
        <div className="spacer" />
        <Button variant="outline" onClick={register} disabled={busy}>تسجيل نقطة الاستقبال</Button>
      </div>
      <p className="muted" style={{ fontSize: 'var(--text-xs)', marginTop: 0 }}>
        يسجّل نقطة استقبال لدى Ayrshare لجلب التعليقات والرسائل والتقييمات فور وصولها (بدل الانتظار للدورة الآلية).
        {' ولتنبيه الفريق إن أُلغي ربط حسابٍ أو عُطّل حساب النشر — والتسجيل من جديد يضيف ما استجدّ من الأحداث.'}
      </p>
      {notice.view}
      {msg && <p className="muted" style={{ fontSize: 'var(--text-xs)' }}>{msg}</p>}
      {hooks.map((h) => (
        <div key={h.id} className="row" style={{ gap: 'var(--space-3)', marginBottom: 'var(--space-2)', alignItems: 'center' }}>
          <span className="muted" style={{ fontSize: 'var(--text-xs)', flex: 1, wordBreak: 'break-all' }}>{h.url || h.id}</span>
          <Button variant="outline" onClick={() => remove(h.id)} disabled={busy}>حذف</Button>
        </div>
      ))}
    </Card>
  );
}

/* ===== الرد التلقائي على الرسائل الخاصة (Ayrshare) =====

   رسالةٌ تُرسل لكل من يراسل حسابات الشركة، ولا تتكرّر له قبل مدّتها. ويُقال
   أثرها في الفاتورة: كل محادثةٍ يُرسل فيها تُحتسب محادثةً نشطة. */
const AUTO_WAIT_OPTIONS: [number, string][] = [
  [3600, 'ساعة'],
  [21_600, 'ست ساعات'],
  [86_400, 'يوم'],
  [259_200, 'ثلاثة أيام'],
];

function AutoResponse() {
  const [active, setActive] = useState(false);
  const [message, setMessage] = useState('');
  const [wait, setWait] = useState(86_400);
  const [loaded, setLoaded] = useState(false);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');
  const notice = useNotice(); // نجاح الفعل وخطؤه رسالةٌ عابرة — naf-notice، naf-terms §٤
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.get('/ayrshare/autoresponse')
      .then((d) => {
        setActive(!!d.active);
        setMessage(d.message || '');
        setWait(AUTO_WAIT_OPTIONS.some(([s]) => s === d.waitSeconds) ? d.waitSeconds : 86_400);
        setLoaded(true);
      })
      .catch((e) => setErr(e.message));
  }, []);

  async function save() {
    setBusy(true);
    setErr(''); setMsg('');
    try {
      await api.post('/ayrshare/autoresponse', { active, message, waitSeconds: wait });
      notice.show('تم الحفظ', 'success');
    } catch (e: any) {
      notice.show(e.message, 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="p-6" style={{ background: 'color-mix(in oklab, var(--muted) 40%, transparent)', marginBottom: 'var(--space-3)' }}>
      <strong style={{ fontSize: 'var(--text-sm)' }}>الرد التلقائي على الرسائل الخاصة</strong>
      <p className="muted" style={{ fontSize: 'var(--text-xs)' }}>
        يُرسل لكل من يراسل حسابات الشركة على فيسبوك وإنستغرام وإكس، ولا يتكرّر للمُراسِل نفسه قبل المدة المختارة.
        وكل محادثةٍ يُرسل فيها تُحتسب محادثةً نشطة في فاتورة Ayrshare.
      </p>
      {notice.view}
      {err && <FieldMessage tone="error">{err}</FieldMessage>}
      {loaded && (
        <>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 'var(--space-2)', fontSize: 'var(--text-sm)', cursor: 'pointer' }}>
            <Checkbox checked={active} onChange={(e) => setActive(e.target.checked)} />
            تفعيل الرد التلقائي
          </label>
          <Field className="mb-4" style={{ marginTop: 'var(--space-2)' }}>
            <Label htmlFor="auto-msg">نص الرد</Label>
            <Textarea size="sm" id="auto-msg" rows={3} maxLength={1000} value={message}
              placeholder="شكراً لتواصلك مع ناف. يردّ عليك فريقنا في أقرب وقت."
              onChange={(e) => setMessage(e.target.value)} />
          </Field>
          <Field className="mb-4">
            <Label htmlFor="auto-wait">لا يتكرّر للمُراسِل نفسه قبل</Label>
            <Select wrapperClassName="max-w-60" id="auto-wait" value={wait}
              onChange={(e) => setWait(Number(e.target.value))}>
              {AUTO_WAIT_OPTIONS.map(([sec, label]) => <option key={sec} value={sec}>{label}</option>)}
            </Select>
          </Field>
          {msg && <FieldMessage tone="success">{msg}</FieldMessage>}
          <Button onClick={save} disabled={busy}>{busy ? 'جارٍ الحفظ…' : 'حفظ'}</Button>
        </>
      )}
    </Card>
  );
}

/* ===== نبرات الذكاء الاصطناعي (البرومبت لكل نبرة) ===== */
/* ===== السلاسل (المفتاح `content_pillars` باقٍ) =====
   قائمةٌ يحرّرها المدير العام، وتظهر خياراتٍ في خطة المحتوى. بياناتٌ لا مصطلحات:
   الاسم يُخزَّن نصّاً على المحتوى نفسه، فلا تعديلَ لاسمٍ هنا — تغييرُه لا يصل
   إلى ما وُسم به من قبل، فتبقى السلسلة القديمة على محتواها باسمها. */
function ContentPillars() {
  const [pillars, setPillars] = useState<string[]>([]);
  const [draft, setDraft] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const notice = useNotice(); // نجاح الفعل وخطؤه رسالةٌ عابرة — naf-notice، naf-terms §٤

  useEffect(() => {
    api.get('/settings').then((d) => setPillars(pillarsFrom(d.settings))).catch((e: any) => setErr(e.message));
  }, []);

  function add() {
    setErr(''); setMsg('');
    const name = draft.trim().slice(0, PILLAR_MAX);
    if (!name) return setErr('هذا الحقل مطلوب');
    if (pillars.includes(name)) return setErr('السلسلة موجودة مسبقاً');
    setPillars((ps) => [...ps, name]);
    setDraft('');
  }

  async function save() {
    setErr(''); setMsg('');
    try {
      await api.put('/settings', { content_pillars: pillars });
      notice.show('تم حفظ السلاسل', 'success');
    } catch (e: any) {
      notice.show(e.message, 'error');
    }
  }

  return (
    <Card className="p-6">
      <h3 style={{ marginTop: 0 }}>السلاسل</h3>
      {pillars.length === 0 ? (
        <p className="muted">لا سلاسل بعد. أضف أول سلسلة.</p>
      ) : (
        <ul className="pillar-list">
          {pillars.map((p) => (
            <li key={p}>
              <span>{p}</span>
              <div className="spacer" />
              <Button variant="destructive" size="icon-md"
                type="button"
                title="حذف"
                aria-label={`حذف ${p}`}
                onClick={() => { setMsg(''); setPillars((ps) => ps.filter((x) => x !== p)); }}
              >
                <Trash2 size={20} />
              </Button>
            </li>
          ))}
        </ul>
      )}

      <Field className="mb-4">
        <Label htmlFor="pillar-new">السلسلة</Label>
        <div className="row">
          <Input
            id="pillar-new" className="pillar-input"
            value={draft}
            maxLength={PILLAR_MAX}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } }}
          />
          <Button variant="outline" type="button" onClick={add}><Plus size={20} /> إضافة سلسلة</Button>
        </div>
      </Field>

      {notice.view}
      {err && <FieldMessage tone="error">{err}</FieldMessage>}
      {msg && <FieldMessage tone="success">{msg}</FieldMessage>}
      <Button type="button" onClick={save}>حفظ</Button>
    </Card>
  );
}

function AITones() {
  const [tones, setTones] = useState<Tone[]>([]);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const notice = useNotice(); // نجاح الفعل وخطؤه رسالةٌ عابرة — naf-notice، naf-terms §٤
  const [newKey, setNewKey] = useState('');
  const [newLabel, setNewLabel] = useState('');

  useEffect(() => {
    api.get('/settings').then((d) => {
      const t = d.settings?.ai_tones;
      setTones(Array.isArray(t) && t.length ? t : DEFAULT_TONES);
    });
  }, []);

  function update(i: number, field: keyof Tone, value: string) {
    setTones((ts) => ts.map((t, idx) => (idx === i ? { ...t, [field]: value } : t)));
  }
  function remove(i: number) {
    setTones((ts) => ts.filter((_, idx) => idx !== i));
  }
  function add() {
    setErr('');
    const key = newKey.trim().toLowerCase().replace(/[^a-z0-9_]/g, '');
    if (!key) return setErr('أدخل معرّفاً لاتينياً للنبرة (مثل: \u2068humorous\u2069)');
    if (tones.some((t) => t.key === key)) return setErr('النبرة موجودة مسبقاً');
    setTones((ts) => [...ts, { key, label: newLabel.trim() || key, prompt: '' }]);
    setNewKey(''); setNewLabel('');
  }
  async function save() {
    setMsg(''); setErr('');
    if (!tones.length) return setErr('أبقِ نبرة واحدة على الأقل');
    if (tones.some((t) => !t.prompt.trim())) return setErr('اكتب برومبت لكل نبرة');
    await api.put('/settings', { ai_tones: tones });
    notice.show('تم حفظ النبرات', 'success');
  }

  return (
    <Card className="p-6">
      <h3 style={{ marginTop: 0 }}>نبرات الذكاء الاصطناعي</h3>
      <p className="muted" style={{ fontSize: 'var(--text-xs)' }}>
        لكل نبرة برومبت يُرسَل لوكيل الذكاء الاصطناعي عند التوليد. عدّل النص أو أضف/احذف نبرات حسب حاجتك.
      </p>

      {tones.map((t, i) => (
        <Card className="p-6" key={i} style={{ marginBottom: 'var(--space-3)', background: 'color-mix(in oklab, var(--muted) 35%, transparent)' }}>
          <div className="row" style={{ marginBottom: 'var(--space-2)' }}>
            <Field className="mb-4" style={{ margin: 0, width: 'calc(var(--spacing) * 55)' }}>
              <Label>الاسم المعروض</Label>
              <Input value={t.label} onChange={(e) => update(i, 'label', e.target.value)} />
            </Field>
            <Field className="mb-4" style={{ margin: 0, width: 'calc(var(--spacing) * 40)' }}>
              <Label>المعرّف</Label>
              <Input value={t.key} disabled />
            </Field>
            <div className="spacer" />
            <Button variant="destructive" size="icon-md" onClick={() => remove(i)} title="حذف النبرة"><Trash2 size={20} /></Button>
          </div>
          <Field className="mb-4" style={{ margin: 0 }}>
            <Label>البرومبت (توجيه النبرة للذكاء الاصطناعي)</Label>
            <Textarea size="md" value={t.prompt} onChange={(e) => update(i, 'prompt', e.target.value)} />
          </Field>
        </Card>
      ))}

      <Field className="mb-4">
        <Label>إضافة نبرة جديدة</Label>
        <div className="row">
          <Input style={{ flex: 1 }} placeholder="المعرّف (لاتيني)" value={newKey} onChange={(e) => setNewKey(e.target.value)} />
          <Input style={{ flex: 1 }} placeholder="الاسم بالعربية" value={newLabel} onChange={(e) => setNewLabel(e.target.value)} />
          <Button variant="outline" onClick={add}><Plus size={20} /> إضافة</Button>
        </div>
      </Field>

      {notice.view}
      {err && <FieldMessage tone="error">{err}</FieldMessage>}
      {msg && <FieldMessage tone="success">{msg}</FieldMessage>}
      <Button onClick={save}>حفظ النبرات</Button>
    </Card>
  );
}

/* ===== توجيهات المنصات للتوليد ===== */
function PlatformPrompts() {
  const [enabled, setEnabled] = useState<string[]>([]);
  const [labels, setLabels] = useState<Record<string, string>>({});
  const [prompts, setPrompts] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState('');
  const notice = useNotice(); // نجاح الفعل وخطؤه رسالةٌ عابرة — naf-notice، naf-terms §٤

  useEffect(() => {
    api.get('/settings').then((d) => {
      const en: string[] = d.settings?.enabled_platforms || [];
      const saved: Record<string, string> = d.settings?.platform_prompts || {};
      setEnabled(en);
      setLabels(d.settings?.platform_labels || {});
      const init: Record<string, string> = {};
      for (const k of en) init[k] = saved[k] ?? DEFAULT_PLATFORM_PROMPTS[k] ?? '';
      setPrompts(init);
    });
  }, []);

  async function save() {
    setMsg('');
    await api.put('/settings', { platform_prompts: prompts });
    notice.show('تم حفظ توجيهات المنصات', 'success');
  }

  return (
    <Card className="p-6">
      <h3 style={{ marginTop: 0 }}>توجيهات المنصات للتوليد</h3>
      <p className="muted" style={{ fontSize: 'var(--text-xs)' }}>
        توجيه خاص لكل منصة يُرسَل لوكيل الذكاء الاصطناعي مع النبرة عند التوليد (مثل حد الأحرف للإكس أو الوسوم لإنستغرام).
      </p>
      {enabled.length === 0 && <p className="muted">فعّل منصات من تبويب «المنصات والمزوّد» أولاً.</p>}
      {enabled.map((k) => (
        <Field className="mb-4" key={k}>
          <Label style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
            <PlatformIcon platform={k} size={16} /> {platformLabel(k, labels)}
          </Label>
          <Textarea size="sm"
            value={prompts[k] || ''}
            onChange={(e) => setPrompts((p) => ({ ...p, [k]: e.target.value }))}
          />
        </Field>
      ))}
      {notice.view}
      {msg && <FieldMessage tone="success">{msg}</FieldMessage>}
      {enabled.length > 0 && <Button onClick={save}>حفظ توجيهات المنصات</Button>}
    </Card>
  );
}

/* ===== توليد الوسائط بالذكاء الاصطناعي (صور/فيديو) ===== */
function AIMediaProviders() {
  const [imageProvider, setImageProvider] = useState('mock');
  const [videoProvider, setVideoProvider] = useState('mock');
  const [msg, setMsg] = useState('');
  const notice = useNotice(); // نجاح الفعل وخطؤه رسالةٌ عابرة — naf-notice، naf-terms §٤

  useEffect(() => {
    api.get('/settings').then((d) => {
      setImageProvider(d.settings?.image_provider || 'mock');
      setVideoProvider(d.settings?.video_provider || 'mock');
    });
  }, []);

  async function save() {
    setMsg('');
    await api.put('/settings', { image_provider: imageProvider, video_provider: videoProvider });
    notice.show('تم الحفظ', 'success');
  }

  return (
    <Card className="p-6">
      <h3 style={{ marginTop: 0 }}>توليد الصور والفيديو بالذكاء الاصطناعي</h3>
      <p className="muted" style={{ fontSize: 'var(--text-xs)' }}>
        اختر مزوّد التوليد؛ مفاتيحه تُضبط عبر Cloudflare Secrets (<code>IMAGE_PROVIDER_API_KEY</code>، <code>VIDEO_PROVIDER_API_KEY</code>) ولا تُدار من هنا.
      </p>
      <div className="layout-grid cols-2">
        <Field className="mb-4">
          <Label>مزوّد الصور</Label>
          <Select value={imageProvider} onChange={(e) => setImageProvider(e.target.value)}>
            <option value="mock">Mock (تجريبي — صورة تدرّج لوني)</option>
            <option value="openai">OpenAI (Images API)</option>
          </Select>
        </Field>
        <Field className="mb-4">
          <Label>مزوّد الفيديو</Label>
          <Select value={videoProvider} onChange={(e) => setVideoProvider(e.target.value)}>
            <option value="mock">Mock (تجريبي — للتحقق من الربط فقط)</option>
            <option value="runway">Runway ML</option>
          </Select>
        </Field>
      </div>
      <p className="muted" style={{ fontSize: 'var(--text-xs)' }}>
        مزوّد الفيديو التجريبي (Mock) يُثبت أن الربط جاهز لكنه لا يُنتج فيديو حقيقياً — اختر Runway (أو مزوّداً آخر لاحقاً) وأضف مفتاحه لتفعيل التوليد الفعلي.
      </p>
      {notice.view}
      {msg && <FieldMessage tone="success">{msg}</FieldMessage>}
      <Button onClick={save}>حفظ إعدادات التوليد</Button>
    </Card>
  );
}

/* ===== إعدادات الإشعارات البريدية ===== */
function NotificationSettings() {
  const [provider, setProvider] = useState('mock');
  const [from, setFrom] = useState('');
  const [staleDays, setStaleDays] = useState('3');
  const [welcomeOn, setWelcomeOn] = useState(false);
  const [welcomeSubject, setWelcomeSubject] = useState('');
  const [welcomeBody, setWelcomeBody] = useState('');
  const [siteUrl, setSiteUrl] = useState('');
  const [articlePath, setArticlePath] = useState('');
  const [msg, setMsg] = useState('');
  const notice = useNotice(); // نجاح الفعل وخطؤه رسالةٌ عابرة — naf-notice، naf-terms §٤
  // جاهزية البريد من الخادم — المفتاح سرٌّ في كلاودفلير لا يُقرأ هنا،
  // فالخادم يقول أمضبوطٌ هو أم لا. وبدون هذا السطر كان الاختيار يُحفظ
  // ويبدو ناجحاً بينما لا يغادر بريدٌ واحد.
  const [email, setEmail] = useState<{ configured: boolean; reason: string } | null>(null);
  function loadEmailStatus() {
    api.get('/newsletters/meta/email-status').then(setEmail).catch(() => setEmail(null));
  }
  useEffect(loadEmailStatus, []);

  useEffect(() => {
    api.get('/settings').then((d) => {
      setProvider(d.settings?.email_provider || 'mock');
      setFrom(d.settings?.email_from || '');
      setStaleDays(d.settings?.stale_alert_days || '3');
      setWelcomeOn(d.settings?.welcome_enabled === '1');
      setWelcomeSubject(d.settings?.welcome_subject || '');
      setWelcomeBody(d.settings?.welcome_body || '');
      setSiteUrl(d.settings?.public_site_url || '');
      setArticlePath(d.settings?.public_article_path || '/articles');
    });
  }, []);

  async function save() {
    setMsg('');
    await api.put('/settings', {
      email_provider: provider, email_from: from, stale_alert_days: staleDays,
      welcome_enabled: welcomeOn ? '1' : '0', welcome_subject: welcomeSubject, welcome_body: welcomeBody,
      public_site_url: siteUrl.trim().replace(/\/$/, ''), public_article_path: articlePath.trim() || '/articles',
    });
    notice.show('تم الحفظ', 'success');
    // الاختيار تغيّر، فتتغيّر معه الجاهزية — «Resend» بلا مفتاحه غير مضبوط
    loadEmailStatus();
  }

  return (
    <Card className="p-6">
      <h3 style={{ marginTop: 0 }}>الإشعارات</h3>
      <p className="muted" style={{ fontSize: 'var(--text-xs)' }}>
        الإشعارات داخل التطبيق (جرس الإشعارات) مفعّلة دائماً — تصل تلقائياً عند وصول محتوى لدورك في الاعتماد،
        عند رفض محتواك، أو عند فشل نشر مجدول. الإشعار البريدي اختياري ويحتاج مزوّداً.
      </p>
      <div className="layout-grid cols-2">
        <Field className="mb-4">
          <Label>مزوّد البريد</Label>
          <Select value={provider} onChange={(e) => setProvider(e.target.value)}>
            <option value="mock">بلا بريد (داخل التطبيق فقط)</option>
            <option value="resend">Resend</option>
          </Select>
        </Field>
        <Field className="mb-4">
          <Label>عنوان المرسل (From)</Label>
          <Input value={from} onChange={(e) => setFrom(e.target.value)} placeholder="notifications@naflaw.sa" />
        </Field>
      </div>
      <div className="row" style={{ gap: 'var(--space-2)', marginBottom: 'var(--space-1)' }}>
        <span className="muted" style={{ fontSize: 'var(--text-xs)' }}>حالة المزوّد</span>
        {email && <ConnectionBadge kind="configured" on={email.configured} />}
      </div>
      {email && !email.configured && (
        <Alert variant="warning" style={{ marginBottom: 'var(--space-3)' }}>
          <TriangleAlert size={20} aria-hidden="true" />
          <div>{email.reason}</div>
        </Alert>
      )}
      <p className="muted" style={{ fontSize: 'var(--text-xs)' }}>
        مفتاح Resend يُضبط عبر Cloudflare Secrets (<code>EMAIL_PROVIDER_API_KEY</code>) ولا يُدار من هنا.
      </p>

      <Card className="p-6" style={{ background: 'color-mix(in oklab, var(--muted) 40%, transparent)', marginTop: 'var(--space-3)', marginBottom: 'var(--space-3)' }}>
        <strong style={{ fontSize: 'var(--text-sm)' }}>النشرة والمقالات</strong>
        <div className="layout-grid cols-2" style={{ marginTop: 'var(--space-2)' }}>
          <Field className="mb-4">
            <Label>نطاق الموقع العام</Label>
            <Input value={siteUrl} onChange={(e) => setSiteUrl(e.target.value)} placeholder="https://naf.sa" />
            <p className="muted" style={{ fontSize: 'var(--text-xs)', margin: 'var(--space-1) 0 0' }}>
              اتركه فارغاً لاستخدام نطاق التطبيق. اضبطه بعد ربط النطاق ليظهر في روابط المقالات والرسائل.
            </p>
          </Field>
          <Field className="mb-4">
            <Label>مسار المقالات</Label>
            <Input value={articlePath} onChange={(e) => setArticlePath(e.target.value)} placeholder="/articles" />
          </Field>
        </div>
        <label className="muted" style={{ fontSize: 'var(--text-xs)', display: 'inline-flex', gap: 'var(--space-2)', cursor: 'pointer', marginTop: 'var(--space-2)' }}>
          <input type="checkbox" checked={welcomeOn} onChange={(e) => setWelcomeOn(e.target.checked)} />
          إرسال رسالة ترحيب آلية عند الاشتراك
        </label>
        {welcomeOn && (
          <div style={{ marginTop: 'var(--space-2)' }}>
            <Field className="mb-4">
              <Label>عنوان رسالة الترحيب</Label>
              <Input value={welcomeSubject} onChange={(e) => setWelcomeSubject(e.target.value)} />
            </Field>
            <Field className="mb-4">
              <Label>نص الترحيب</Label>
              <Textarea size="sm" rows={3} value={welcomeBody} onChange={(e) => setWelcomeBody(e.target.value)} />
            </Field>
          </div>
        )}
      </Card>
      <Field className="mb-4" style={{ maxWidth: 'calc(var(--spacing) * 60)' }}>
        <Label>تنبيه المحتوى المتأخر بعد (أيام)</Label>
        <Input
          type="number"
          min={1}
          value={staleDays}
          onChange={(e) => setStaleDays(e.target.value)}
        />
      </Field>
      <p className="muted" style={{ fontSize: 'var(--text-xs)' }}>
        إن بقي محتوى في مرحلة المراجعة أو الاعتماد النهائي دون حركة لهذه المدة، يُرسل تنبيه تلقائي للمسؤولين عن تلك المرحلة.
      </p>
      {notice.view}
      {msg && <FieldMessage tone="success">{msg}</FieldMessage>}
      <Button onClick={save}>حفظ إعدادات الإشعارات</Button>
    </Card>
  );
}

/* ===== التكاملات (بيسكامب — مركز المعرفة) ===== */
function Integrations() {
  const [status, setStatus] = useState<any>(null);
  const [accountId, setAccountId] = useState('');
  const [projectId, setProjectId] = useState('');
  const [mgmtId, setMgmtId] = useState('');
  const [msg, setMsg] = useState('');
  const notice = useNotice(); // نجاح الفعل وخطؤه رسالةٌ عابرة — naf-notice، naf-terms §٤
  const [reportPeriod, setReportPeriod] = useState<'week' | 'month'>('week');
  const [reportFormat, setReportFormat] = useState<'xlsx' | 'csv'>('xlsx');

  function load() {
    api.get('/basecamp/status').then(setStatus).catch(() => setStatus({ configured: false }));
    api.get('/settings').then((d) => {
      setAccountId(d.settings?.basecamp_account_id || '');
      setProjectId(d.settings?.basecamp_project_id || '');
      setMgmtId(d.settings?.basecamp_mgmt_project_id || '');
    });
  }
  useEffect(load, []);

  async function save() {
    setMsg('');
    await api.put('/settings', { basecamp_account_id: accountId, basecamp_project_id: projectId, basecamp_mgmt_project_id: mgmtId });
    notice.show('تم الحفظ', 'success');
    load();
  }

  async function resync() {
    setMsg('جارٍ إعادة المزامنة…');
    try { const r = await api.post('/basecamp/resync'); setMsg(''); notice.show(`تمت جدولة المزامنة — ${formatCount(r.queued, COUNT_FORMS.item)}`, 'success'); }
    catch (e: any) { setMsg(''); notice.show(e.message, 'error'); }
  }
  async function runReport() {
    setMsg('جارٍ رفع التقرير…');
    try { const r = await api.post(`/basecamp/report/run?period=${reportPeriod}`); setMsg(''); notice.show(r.ok ? 'تم رفع التقرير إلى بيسكامب' : `تعذّر: ${r.reason}`, r.ok ? 'success' : 'error'); }
    catch (e: any) { setMsg(''); notice.show(e.message, 'error'); }
  }

  return (
    <Card className="p-6">
      <h3 style={{ marginTop: 0 }}>تكامل بيسكامب — «مركز المعرفة»</h3>
      <p className="muted" style={{ fontSize: 'var(--text-xs)' }}>
        اربط مشروع «مركز المعرفة» في بيسكامب لتوليد المحتوى من ملفاته. المفاتيح السرية (client id/secret/refresh token)
        تُضبط عبر Cloudflare Secrets؛ هنا تضبط معرّف الحساب والمشروع فقط.
      </p>

      <Card className="p-6" style={{ background: 'color-mix(in oklab, var(--muted) 40%, transparent)', marginBottom: 'var(--space-4)' }}>
        <div className="row">
          <span>حالة الاتصال بالمفاتيح السرية:</span>
          <ConnectionBadge kind="configured" on={!!status?.configured} />
        </div>
        {!status?.configured && (
          <p className="muted" style={{ fontSize: 'var(--text-xs)', marginBottom: 0 }}>
            اضبط الأسرار: BASECAMP_CLIENT_ID، BASECAMP_CLIENT_SECRET، BASECAMP_REFRESH_TOKEN عبر Wrangler/لوحة Cloudflare.
            يمكنك الحصول على refresh token عبر فتح <code>/api/basecamp/oauth/start</code> بعد ضبط client id/secret.
          </p>
        )}
      </Card>

      <div className="layout-grid cols-2">
        <Field className="mb-4">
          <Label>معرّف حساب بيسكامب (Account ID)</Label>
          <Input value={accountId} onChange={(e) => setAccountId(e.target.value)} placeholder="مثال: 5912345" />
        </Field>
        <Field className="mb-4">
          <Label>معرّف مشروع «مركز المعرفة» (للقراءة/التوليد)</Label>
          <Input value={projectId} onChange={(e) => setProjectId(e.target.value)} placeholder="مثال: 34567890" />
        </Field>
      </div>

      <Field className="mb-4">
        <Label>معرّف مشروع «إدارة التسويق» (للمزامنة والتقارير)</Label>
        <Input value={mgmtId} onChange={(e) => setMgmtId(e.target.value)} placeholder="مثال: 34567899" />
        <p className="muted" style={{ fontSize: 'var(--text-xs)' }}>
          يجب تفعيل أداة <b>«جدول البطاقات» (Card Table)</b> في المشروع. يُزامَن كل محتوى كـ<b>بطاقة</b> تنتقل عبر
          الأعمدة حسب مرحلة الاعتماد، وتاريخ استحقاقها = تاريخ النشر، وتُسند لأعضاء المشروع.
          أسماء الأعمدة المتوقّعة (تُنشأ تلقائياً إن غابت): المسودات، بانتظار اعتماد قسم التسويق، بانتظار اعتماد المدير العام،
          معتمد، مجدول للنشر، منشور، مرفوض، مؤرشف.
          ويُرفع تقرير أداء أسبوعي (Excel) كل سبت 21:00 في مجلد «تقارير الأداء الأسبوعية (آلي)»،
          وتقرير شهري في اليوم الأول من كل شهر في مجلد «تقارير الأداء الشهرية (آلي)».
          تعليقات بطاقات بيسكامب تُستورد تلقائياً كملاحظات على المحتوى المقابل (يظهر ذلك في صفحة تعديل المحتوى).
        </p>
      </Field>

      {notice.view}
      {msg && <FieldMessage tone="success">{msg}</FieldMessage>}
      <div className="row" style={{ marginBottom: 'var(--space-3)' }}>
        <Button onClick={save}>حفظ إعدادات بيسكامب</Button>
        <Button variant="outline" onClick={resync} disabled={!status?.mgmt_set}>إعادة مزامنة المحتوى</Button>
      </div>
      <div className="row" style={{ gap: 'var(--space-3)', alignItems: 'flex-end' }}>
        <Field className="mb-4" style={{ margin: 0, minWidth: 'calc(var(--spacing) * 30)' }}>
          <Label>فترة التقرير</Label>
          <Select value={reportPeriod} onChange={(e) => setReportPeriod(e.target.value as any)}>
            <option value="week">أسبوعي</option>
            <option value="month">شهري</option>
          </Select>
        </Field>
        <Field className="mb-4" style={{ margin: 0, minWidth: 'calc(var(--spacing) * 30)' }}>
          <Label>صيغة التنزيل</Label>
          <Select value={reportFormat} onChange={(e) => setReportFormat(e.target.value as any)}>
            <option value="xlsx">Excel</option>
            <option value="csv">CSV</option>
          </Select>
        </Field>
        <Button variant="outline" onClick={runReport} disabled={!status?.mgmt_set}>رفع التقرير الآن إلى بيسكامب</Button>
        <Button asChild variant="outline"><a href={`/api/basecamp/report/download?period=${reportPeriod}&format=${reportFormat}`}>تنزيل التقرير (معاينة)</a></Button>
      </div>
    </Card>
  );
}

/* ===== صحّة التكامل — نظرة واحدة على حالة الربط والمزامنة =====
   من `/ayrshare/health`. */
function IntegrationHealth() {
  const [h, setH] = useState<any>(null);
  const [busy, setBusy] = useState(false);

  function load() {
    setBusy(true);
    api.get('/ayrshare/health').then(setH).catch(() => setH(null)).finally(() => setBusy(false));
  }
  useEffect(load, []);

  if (!h?.configured) return null;
  const L = h.local || {};
  const mapping: Record<string, string> = h.mapping || {};
  const mappedIds = new Set(Object.values(mapping).filter(Boolean));
  const fmt = (t: string | null) => (t ? formatRiyadh(t) : '—');

  return (
    <Card className="p-6" style={{ background: 'color-mix(in oklab, var(--muted) 40%, transparent)', marginBottom: 'var(--space-3)' }}>
      <div className="row" style={{ marginBottom: 'var(--space-2)' }}>
        <strong style={{ fontSize: 'var(--text-sm)' }}>صحّة التكامل</strong>
        <div className="spacer" />
        <Button variant="outline" onClick={load} disabled={busy}>{busy ? 'جارٍ…' : 'تحديث'}</Button>
      </div>

      {/* الحسابات وحالة ربطها بمنصات المنصة */}
      {h.accounts_error ? (
        <Alert variant="destructive" style={{ marginBottom: 'var(--space-3)' }}>
          <CircleAlert size={20} aria-hidden="true" />
          <div>تعذّر جلب الحسابات: <bdi>{h.accounts_error}</bdi></div>
        </Alert>
      ) : (
        <div style={{ marginBottom: 'var(--space-3)' }}>
          <div className="muted" style={{ fontSize: 'var(--text-xs)', marginBottom: 'var(--space-1)' }}>الحسابات المربوطة لدى المزوّد</div>
          {(h.accounts || []).map((a: any) => (
            <div key={a.id} className="row" style={{ fontSize: 'var(--text-xs)', gap: 'var(--space-2)', marginBottom: 'var(--space-1)' }}>
              <PlatformIcon platform={a.platform} size={16} />
              <span>{platformLabel(a.platform)}</span>
              <span className="muted">{a.name}</span>
              <div className="spacer" />
              <ConnectionBadge kind="linked" on={mappedIds.has(a.id)} />
            </div>
          ))}
          {(h.accounts || []).length === 0 && <p className="muted" style={{ fontSize: 'var(--text-xs)' }}>لا حسابات مربوطة بعد.</p>}
        </div>
      )}

      {/* الويب هوك */}
      <div className="muted" style={{ fontSize: 'var(--text-xs)', marginBottom: 'var(--space-2)' }}>
        الاستقبال الفوري:{' '}
        {(h.webhooks || []).length > 0
          ? <ConnectionBadge kind="enabled" on /> : <ConnectionBadge kind="enabled" on={false} />}
      </div>

      {/* حالة المزامنة المحلية */}
      <div style={{ fontSize: 'var(--text-xs)', display: 'grid', gap: 'var(--space-1)' }}>
        <div className="row"><span className="muted">آخر سحب تحليلات</span><div className="spacer" /><span>{fmt(L.analytics_last)} ({L.analytics_count})</span></div>
        <div className="row"><span className="muted">آخر عنصر في الصندوق</span><div className="spacer" /><span>{fmt(L.inbox_last)} ({L.inbox_count})</span></div>
        <div className="row">
          <span className="muted">مواعيد النشر</span>
          <div className="spacer" />
          <span>
            <bdi>{L.schedules_pending}</bdi> بانتظار
            {L.schedules_failed > 0 && <Badge variant="destructive" style={{ marginInlineStart: 'var(--space-2)' }}><bdi>{L.schedules_failed}</bdi> فاشل</Badge>}
          </span>
        </div>
      </div>
    </Card>
  );
}
