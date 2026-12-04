import { isolate, formatDate, formatNumber } from '../lib/format';

// إزاحة الرياض الثابتة (+3 بلا توقيت صيفي) — كما في api.ts
const RIYADH_OFFSET = 3 * 60 * 60 * 1000;
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Plus,
  Trash2,
  Search,
  LayoutGrid,
  Table2,
  GanttChart,
  Grid3x3,
  Import,
  FileOutput,
  FolderInput,
  ArrowUpDown,
  ChevronDown,
  CheckSquare,
} from 'lucide-react';
import { api, STATUS_LABELS, STATUS_BADGE, SOURCE_LABELS, FORMAT_LABELS, IDEA_NO_TEXT, formatRiyadh, displayStatus } from '../api';
import StatusBadge from '../components/StatusBadge';
import { PlatformIcon, PlatformIcons, platformLabel, platformsOf, sortPlatforms, usePlatformLabels } from '../platforms';
import PlanItemModal from '../components/PlanItemModal';
import { KANBAN_COLS } from '../contentFlow';
import { dayDate, exportDay, pivotWeeks } from '../planning';
import PlanImportModal, { exportPlanFile, importSummary } from '../components/PlanImport';
import PostKanban, { moveAction, opensScheduling } from '../components/PostKanban';
import PostPlatformsModal from '../components/PostPlatformsModal';
import { SCHEDULING_STATUSES } from '../postPlatforms';
import { useAuth } from '../auth';
import Modal from '../components/Modal';
import ConfirmModal, { FieldModal } from '../components/ConfirmModal';
import { DateRangePicker } from '../components/DatePicker';
import { Popover } from '../components/Popover';
import { saveText } from '../lib/download';
import { Button } from '../naf/ui/button';
import { Badge } from '../naf/ui/badge';
import { Checkbox } from '../naf/ui/checkbox';
import { Field, FieldMessage, Label } from '../naf/ui/field';
import { Input } from '../naf/ui/input';
import { Select } from '../naf/ui/select';
import { PageHeader } from '../naf/ui/page-header';
import { Card } from '../naf/ui/card';
import { Table, TableHeader, TableBody, TableFooter, TableHead, TableRow, TableCell } from '../naf/ui/table';
import { tabListClassName, tabLinkClassName } from '../naf/ui/tabs';

// تاريخ العنصر بصيغة YYYY-MM-DD بتوقيت الرياض (للفلترة الزمنية)
function riyadhYMD(iso: string): string {
  try {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Riyadh', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(iso));
  } catch {
    return '';
  }
}

// لون شريط مخطّط جانت — رمز كامل لا مكوّنات hsl.
const BADGE_COLOR: Record<string, string> = {
  default: 'var(--muted-foreground)', info: 'var(--info)', warning: 'var(--warning)',
  success: 'var(--success)', destructive: 'var(--destructive)',
};
const statusColor = (st: string) => BADGE_COLOR[STATUS_BADGE[st]] || 'var(--muted-foreground)';

/** قيمة «بلا …» في مرشّحَي المسؤول والسلسلة — لا تتصادم مع معرّفٍ ولا اسم. */
const NONE = '__none';

function stripHtml(s: string) {
  return (s || '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
}


export default function ContentManagement() {
  const { can, user } = useAuth();
  const navigate = useNavigate();
  const [posts, setPosts] = useState<any[]>([]);
  const [campaigns, setCampaigns] = useState<any[]>([]);
  const [view, setView] = useState<'table' | 'kanban' | 'gantt' | 'workload'>(
    () => (localStorage.getItem('naf-content-view') as any) || 'table',
  );
  useEffect(() => {
    localStorage.setItem('naf-content-view', view);
  }, [view]);
  const [search, setSearch] = useState('');
  const [fStatus, setFStatus] = useState('');
  const [fSource, setFSource] = useState('');
  const [fFormat, setFFormat] = useState('');
  const [fAssignee, setFAssignee] = useState('');
  const [fPillar, setFPillar] = useState('');
  // أساس التصفية بتاريخ: آخر تحديث (كما كان) أو يوم النشر المستهدف
  const [fBasis, setFBasis] = useState<'updated' | 'planned'>('updated');
  const [fCampaign, setFCampaign] = useState('');
  const [fAuthor, setFAuthor] = useState('');
  const [fFrom, setFFrom] = useState('');
  const [fTo, setFTo] = useState('');
  const [sortKey, setSortKey] = useState('updated_at');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  // نافذة «منصات التواصل» لمحتوى معتمد أو مجدول أو منشور
  const [platformsFor, setPlatformsFor] = useState<string | null>(null);
  const [showImport, setShowImport] = useState(false);
  const [showAssign, setShowAssign] = useState(false);
  const [showAddIdea, setShowAddIdea] = useState(false);
  const platLabels = usePlatformLabels();

  function load() {
    api.get('/posts').then((d) => setPosts(d.posts));
    // الصمت قرار: قائمةُ حملاتٍ لمرشّحٍ اختياري — غيابُها يُسقط خياراً لا شاشة
    api.get('/campaigns').then((d) => setCampaigns(d.campaigns)).catch(() => {});
  }
  useEffect(load, []);

  const authors = useMemo(() => Array.from(new Set(posts.map((p) => p.author_name).filter(Boolean))), [posts]);
  // خيارات المرشّحَين ممّا يحمله المحتوى نفسه — مسؤولٌ أو سلسلةٌ بلا محتوى لا يُصفّى به شيء
  const assignees = useMemo(() => {
    const m = new Map<string, string>();
    for (const p of posts) if (p.assignee_id) m.set(p.assignee_id, p.assignee_name || p.assignee_id);
    return [...m].sort((a, b) => a[1].localeCompare(b[1], 'ar'));
  }, [posts]);
  const pillars = useMemo(() => Array.from(new Set(posts.map((p) => p.pillar).filter(Boolean))).sort((a, b) => a.localeCompare(b, 'ar')), [posts]);

  const filtered = useMemo(() => {
    let r = posts.filter((p) => {
      /* بالحالة المعروضة: «مسودة» لا تضمّ الأفكار وإن كانت مسوداتٍ في القاعدة،
         و«مجدول» يضمّ ما فات موعده («متأخر») وما نُشر على بعض منصاته
         («منشور جزئياً») كما يضمّهما عمودُه في اللوحة. */
      if (fStatus) {
        const ds = displayStatus(p);
        if (ds !== fStatus && !(fStatus === 'scheduled' && ['late', 'partial'].includes(ds))) return false;
      }
      if (fSource && p.source !== fSource) return false;
      if (fFormat && (p.format || p.content_type) !== fFormat) return false;
      if (fCampaign && p.campaign_id !== fCampaign) return false;
      if (fAuthor && p.author_name !== fAuthor) return false;
      if (fAssignee && (fAssignee === NONE ? !!p.assignee_id : p.assignee_id !== fAssignee)) return false;
      if (fPillar && (fPillar === NONE ? !!p.pillar : p.pillar !== fPillar)) return false;
      if (fFrom || fTo) {
        // باليوم المستهدف: ما لا يومَ له خارج كل نطاق
        const d = fBasis === 'planned' ? p.planned_on || '' : riyadhYMD(p.updated_at);
        if (!d) return false;
        if (fFrom && d < fFrom) return false;
        if (fTo && d > fTo) return false;
      }
      if (search) {
        const q = search.toLowerCase();
        if (!(`${p.title} ${stripHtml(p.body)}`.toLowerCase().includes(q))) return false;
      }
      return true;
    });
    r = [...r].sort((a, b) => {
      // الفارغ آخراً في الاتجاهين: فكرةٌ بلا يومٍ لا تتصدّر ترتيب الأيام
      const av = a[sortKey] ?? '', bv = b[sortKey] ?? '';
      if (av === '' || bv === '') return av === bv ? 0 : av === '' ? 1 : -1;
      const c = String(av).localeCompare(String(bv));
      return sortDir === 'asc' ? c : -c;
    });
    return r;
  }, [posts, fStatus, fSource, fFormat, fCampaign, fAuthor, fAssignee, fPillar, fBasis, fFrom, fTo, search, sortKey, sortDir]);

  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    for (const p of posts) { const s = displayStatus(p); c[s] = (c[s] || 0) + 1; }
    return c;
  }, [posts]);

  function toggleSort(k: string) {
    if (sortKey === k) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else { setSortKey(k); setSortDir('desc'); }
  }
  function canDelete(p: any) {
    return can('content.approve_final') || (['draft', 'rejected'].includes(p.status) && p.author_id === user?.id);
  }
  function toggleSel(id: string) {
    setSel((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });
  }
  function selectAllFiltered() {
    setSel((s) => (s.size === filtered.length ? new Set() : new Set(filtered.map((p) => p.id))));
  }
  const selectedPosts = () => posts.filter((p) => sel.has(p.id));

  /* نوافذ المنصة بدل مربّعات المتصفح — العلّة مشروحة في `ConfirmModal`.
     وأشدُّها سبب الرفض: كان يُطلب بـ`prompt`، وهو **إلزامي** يردّه
     الخادم بـ٤٠٠ إن جاء فارغاً، ومربّعٌ بلا تحقّقٍ ولا رسالة خطأ لا
     يصلح لحقلٍ إلزامي. */
  const [confirmDelete, setConfirmDelete] = useState<{ ids: string[] } | null>(null);
  const [rejecting, setRejecting] = useState<{ post: any; toCol: string } | null>(null);
  const [rejectErr, setRejectErr] = useState('');

  function askBulkDelete() {
    const targets = selectedPosts().filter(canDelete);
    if (!targets.length) return setErr('لا يمكنك حذف العناصر المحددة');
    setConfirmDelete({ ids: targets.map((p) => p.id) });
  }

  async function bulkDelete(ids: string[]) {
    setConfirmDelete(null);
    let ok = 0;
    for (const id of ids) { try { await api.del(`/posts/${id}`); ok++; } catch {} }
    setSel(new Set()); setMsg(`تم حذف ${isolate(ok)} عنصراً`); load();
  }
  async function bulkAssign(campaignId: string) {
    let ok = 0;
    for (const p of selectedPosts()) { try { await api.patch(`/posts/${p.id}`, { campaign_id: campaignId || null }); ok++; } catch {} }
    setShowAssign(false); setSel(new Set()); setMsg(`تم تحديث حملة ${isolate(ok)} عنصراً`); load();
  }

  async function onMove(post: any, toCol: string) {
    setErr(''); setMsg('');
    const from = displayStatus(post);
    const action = moveAction(from, toCol);
    // المعتمد يُجدوَل من المحرّر — فالسحب إلى «مجدول» يفتح نافذته هناك
    if (!action && opensScheduling(from, toCol) && can('content.schedule')) {
      navigate(`/editor/${post.id}?schedule=1`);
      return;
    }
    if (!action) {
      // الفكرة تصير مسودةً بكتابة نصّها لا بسحب — والرسالة رسالةُ الخادم نفسها
      setErr(from === 'idea' && toCol === 'pending_marketing'
        ? IDEA_NO_TEXT
        : 'انتقال غير مسموح — تُدار الجدولة والنشر من المحرر، ولا يمكن تجاوز مراحل الاعتماد.');
      return;
    }
    // الرفض يحتاج سبباً إلزامياً — يُطلب في نافذة بحقلٍ وتحقّقٍ ورسالة
    if (action === 'reject') {
      setRejectErr('');
      setRejecting({ post, toCol });
      return;
    }
    await applyMove(post, toCol, action);
  }

  async function applyMove(post: any, toCol: string, action: string, note?: string) {
    // تحديث تفاؤلي ثم تأكيد من الخادم
    const target = action === 'reject' ? 'rejected' : toCol;
    setPosts((ps) => ps.map((p) => (p.id === post.id ? { ...p, status: target } : p)));
    try {
      await api.post(`/posts/${post.id}/action`, { action, note });
      setMsg('تم نقل المحتوى');
      load();
    } catch (e: any) {
      setErr(e.message);
      load(); // تراجع
    }
  }

  function doExport(fmt: 'xlsx' | 'csv' | 'json' | 'md') {
    const rows = (sel.size ? selectedPosts() : filtered);
    const stamp = new Date().toISOString().slice(0, 10);
    if (fmt === 'json') {
      saveText(JSON.stringify(rows, null, 2), `content-${stamp}.json`, 'application/json');
    } else if (fmt === 'xlsx' || fmt === 'csv') {
      /* أعمدة «قالب الاستيراد» السبعة وقيمها أسماءً لا معرّفات — فالملف نفسه يُعاد
         استيراده بعد تعديله في Excel. والنسخة الكاملة بحالاتها ونصوصها في JSON. */
      exportPlanFile(rows, fmt, `content-${stamp}`, platLabels);
    } else {
      let md = `# تصدير المحتوى — ${stamp}\n\n`;
      for (const p of rows) {
        const plan = [
          p.planned_on && `- يوم النشر المستهدف: ${exportDay(p.planned_on)}`,
          p.assignee_name && `- مسؤول التنفيذ: ${p.assignee_name}`,
          p.pillar && `- السلسلة: ${p.pillar}`,
          p.brief && `- ملخّص الفكرة: ${p.brief}`,
        ].filter(Boolean).map((l) => `${l}\n`).join('');
        md += `## ${p.title}\n\n- الحالة: ${STATUS_LABELS[displayStatus(p)]}\n- المصدر: ${SOURCE_LABELS[p.source] || p.source}\n- الحملة: ${p.campaign_name || '—'}\n- الكاتب: ${p.author_name || '—'}\n${plan}\n${stripHtml(p.body)}\n\n---\n\n`;
      }
      saveText(md, `content-${stamp}.md`, 'text/markdown;charset=utf-8');
    }
  }

  const allSelected = filtered.length > 0 && sel.size === filtered.length;

  return (
    <div>
      <PageHeader
        title="إدارة المحتوى"
        description="عرض وتتبّع ومعالجة كل المحتوى في مختلف مراحله"
        actions={
          <>
            {msg && <FieldMessage tone="success">{msg}</FieldMessage>}
            {err && <FieldMessage tone="error">{err}</FieldMessage>}
          </>
        }
        className="mb-2"
      />

      {/* شرائح الحالة (فلترة سريعة) */}
      <div className="row" style={{ margin: 'var(--space-4) 0' }}>
        <button type="button" className={`chip-stat ${fStatus === '' ? 'on' : ''}`}
                aria-pressed={fStatus === ''} onClick={() => setFStatus('')}>
          الكل <b><bdi>{posts.length}</bdi></b>
        </button>
        {['idea', 'draft', 'pending_marketing', 'pending_gm', 'approved', 'scheduled', 'late', 'published', 'rejected', 'archived']
          .filter((s) => counts[s])
          .map((s) => (
            <button type="button" key={s} className={`chip-stat ${fStatus === s ? 'on' : ''}`}
                    aria-pressed={fStatus === s} onClick={() => setFStatus(fStatus === s ? '' : s)}>
              <StatusBadge status={s} /> <b><bdi>{counts[s]}</bdi></b>
            </button>
          ))}
      </div>

      {/* شريط الأدوات */}
      <Card className="p-6" style={{ marginBottom: 'var(--space-4)', padding: 'var(--space-4)' }}>
        <div className="row">
          <div className="search-inline">
            <Search size={16} aria-hidden="true" />
            <Input placeholder="بحث في العنوان والمحتوى…" value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <Select wrapperClassName="w-38" value={fSource} onChange={(e) => setFSource(e.target.value)}>
            <option value="">كل المصادر</option>
            {Object.entries(SOURCE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </Select>
          <Select wrapperClassName="w-auto" value={fFormat} onChange={(e) => setFFormat(e.target.value)}>
            <option value="">كل الأشكال</option>
            {Object.entries(FORMAT_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </Select>
          <Select wrapperClassName="w-40" value={fCampaign} onChange={(e) => setFCampaign(e.target.value)}>
            <option value="">كل الحملات</option>
            {campaigns.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </Select>
          <Select wrapperClassName="w-38" value={fAuthor} onChange={(e) => setFAuthor(e.target.value)}>
            <option value="">كل الكُتّاب</option>
            {authors.map((a) => <option key={a} value={a}>{a}</option>)}
          </Select>
          <Select wrapperClassName="w-auto" value={fAssignee} onChange={(e) => setFAssignee(e.target.value)}>
            <option value="">كل المسؤولين</option>
            <option value={NONE}>بلا مسؤول</option>
            {assignees.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
          </Select>
          <Select wrapperClassName="w-auto" value={fPillar} onChange={(e) => setFPillar(e.target.value)}>
            <option value="">كل السلاسل</option>
            <option value={NONE}>بلا سلسلة</option>
            {pillars.map((p) => <option key={p} value={p}>{p}</option>)}
          </Select>
          {/* الخيار المختار يقول نفسه، والتسمية لقارئ الشاشة — naf-terms «التصفية بتاريخ» */}
          <Select wrapperClassName="w-auto"
            aria-label="التصفية بتاريخ"
            value={fBasis}
            onChange={(e) => { setFBasis(e.target.value as 'updated' | 'planned'); setFFrom(''); setFTo(''); }}
          >
            <option value="updated">آخر تحديث</option>
            <option value="planned">يوم النشر المستهدف</option>
          </Select>
          <DateRangePicker
            key={fBasis}
            from={fFrom}
            to={fTo}
            onChange={(f, t) => { setFFrom(f); setFTo(t); }}
            placeholder="كل التواريخ"
            presets={fBasis === 'planned' ? 'future' : 'past'}
          />
        </div>

        <div className="row" style={{ marginTop: 'var(--space-3)' }}>
          <div className={tabListClassName()}>
            <button type="button" className={tabLinkClassName(view === 'table')} aria-pressed={view === 'table'} onClick={() => setView('table')}><Table2 size={20} /> جدول</button>
            <button type="button" className={tabLinkClassName(view === 'kanban')} aria-pressed={view === 'kanban'} onClick={() => setView('kanban')}><LayoutGrid size={20} /> كانبان</button>
            <button type="button" className={tabLinkClassName(view === 'gantt')} aria-pressed={view === 'gantt'} onClick={() => setView('gantt')}><GanttChart size={20} /> جانت</button>
            <button type="button" className={tabLinkClassName(view === 'workload')} aria-pressed={view === 'workload'} onClick={() => setView('workload')}><Grid3x3 size={20} /> حجم العمل</button>
          </div>
          <div className="spacer" />
          <span className="muted" style={{ fontSize: 'var(--text-xs)' }}><bdi>{filtered.length}</bdi> عنصر</span>
          {can('draft.edit') && <Button variant="outline" onClick={() => setShowImport(true)}><Import size={20} /> استيراد</Button>}
          <Popover
            render={({ toggle }) => (
              <Button variant="outline" onClick={toggle}><FileOutput size={20} /> تصدير <ChevronDown size={20} /></Button>
            )}
          >
            {({ close }) => (
              <div className="menu">
                <button onClick={() => { doExport('xlsx'); close(); }}>Excel</button>
                <button onClick={() => { doExport('csv'); close(); }}>CSV</button>
                <button onClick={() => { doExport('json'); close(); }}>JSON</button>
                <button onClick={() => { doExport('md'); close(); }}>Markdown</button>
              </div>
            )}
          </Popover>
          {can('draft.edit') && <Button variant="outline" onClick={() => { setMsg(''); setShowAddIdea(true); }}><Plus size={20} /> إضافة فكرة</Button>}
          {can('draft.edit') && <Button onClick={() => navigate('/editor')}><Plus size={20} /> محتوى جديد</Button>}
        </div>
      </Card>

      {/* شريط الإجراءات المجمّعة */}
      {sel.size > 0 && (
        <div className="bulkbar">
          <CheckSquare size={16} />
          <span>محدّد: {sel.size}</span>
          <div className="spacer" />
          {can('content.schedule') && <Button variant="outline" onClick={() => setShowAssign(true)}><FolderInput size={20} /> نقل إلى حملة</Button>}
          <Button variant="outline" onClick={() => doExport('xlsx')}><FileOutput size={20} /> تصدير المحدد</Button>
          <Button variant="destructive" onClick={askBulkDelete}><Trash2 size={20} /> حذف</Button>
          <Button variant="outline" onClick={() => setSel(new Set())}>إلغاء</Button>
        </div>
      )}

      {view === 'table' && (
        <TableView
          rows={filtered} sel={sel} toggleSel={toggleSel} allSelected={allSelected} selectAll={selectAllFiltered}
          sortKey={sortKey} sortDir={sortDir} toggleSort={toggleSort} navigate={navigate} canDelete={canDelete}
          onDelete={(id: string) => setConfirmDelete({ ids: [id] })}
          onPlatforms={can('content.schedule') ? (p: any) => setPlatformsFor(p.id) : undefined}
        />
      )}
      {view === 'kanban' && (
        <PostKanban
          rows={filtered}
          onOpen={(p) => navigate(`/editor/${p.id}`)}
          onMove={onMove}
          onPlatforms={can('content.schedule') ? (p) => setPlatformsFor(p.id) : undefined}
        />
      )}
      {view === 'gantt' && <GanttView rows={filtered} navigate={navigate} />}
      {view === 'workload' && (
        <WorkloadView rows={filtered} range={fBasis === 'planned' ? { from: fFrom || undefined, to: fTo || undefined } : {}} />
      )}

      {platformsFor && (
        <PostPlatformsModal postId={platformsFor} onClose={() => setPlatformsFor(null)} onChanged={load} />
      )}

      {showAddIdea && (
        <PlanItemModal
          onClose={() => setShowAddIdea(false)}
          onCreated={() => { setShowAddIdea(false); setMsg('تمت إضافة الفكرة'); load(); }}
        />
      )}

      {confirmDelete && (
        <ConfirmModal
          title={confirmDelete.ids.length > 1 ? 'حذف المحتوى المحدَّد' : 'حذف المحتوى'}
          message={
            confirmDelete.ids.length > 1
              ? <>سيُحذف <bdi>{isolate(confirmDelete.ids.length)}</bdi> عنصراً وكل ما ارتبط بها من نسخ وجداول. لا يمكن التراجع عن هذا.</>
              : 'سيُحذف المحتوى وكل ما ارتبط به من نسخ وجداول. لا يمكن التراجع عن هذا.'
          }
          actionLabel="حذف"
          danger
          onConfirm={() => bulkDelete(confirmDelete.ids)}
          onClose={() => setConfirmDelete(null)}
        />
      )}

      {rejecting && (
        <FieldModal
          title="رفض المحتوى"
          label="سبب الرفض"
          placeholder="ما الذي يلزم تعديله؟"
          actionLabel="رفض"
          hint="يصل السبب إلى كاتبه ويُسجَّل في سجلّ الاعتماد."
          error={rejectErr}
          onSubmit={(value) => {
            if (!value.trim()) { setRejectErr('سبب الرفض إلزامي'); return; }
            const { post, toCol } = rejecting;
            setRejecting(null);
            applyMove(post, toCol, 'reject', value.trim());
          }}
          onClose={() => { setRejecting(null); setRejectErr(''); }}
        />
      )}

      {showImport && (
        <PlanImportModal
          onClose={() => setShowImport(false)}
          onDone={(r) => {
            setShowImport(false);
            // ما لم يُطابَق وما تُرك يُقالان بعددهما — naf-terms «ملخّص الاستيراد»
            setMsg(importSummary(r));
            load();
          }}
        />
      )}
      {showAssign && (
        <Modal title="نقل العناصر المحددة إلى حملة" onClose={() => setShowAssign(false)}>
          <Field className="mb-4">
            <Label>الحملة</Label>
            <Select id="assign-camp" defaultValue="">
              <option value="">بدون حملة</option>
              {campaigns.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select>
          </Field>
          <Button onClick={() => bulkAssign((document.getElementById('assign-camp') as HTMLSelectElement).value)}>تطبيق</Button>
        </Modal>
      )}
    </div>
  );
}

/* ===== عرض الجدول ===== */
function TableView({ rows, sel, toggleSel, allSelected, selectAll, sortKey, sortDir, toggleSort, navigate, canDelete, onDelete, onPlatforms }: any) {
  const Sort = ({ k, label }: { k: string; label: string }) => (
    <th style={{ cursor: 'pointer' }} onClick={() => toggleSort(k)}>
      <span className="row" style={{ gap: 'var(--space-1)', display: 'inline-flex' }}>
        {label}
        <ArrowUpDown
          size={16}
          style={{ opacity: sortKey === k ? 1 : 0.35, transform: sortKey === k && sortDir === 'asc' ? 'rotate(180deg)' : 'none' }}
        />
      </span>
    </th>
  );
  return (
    <Card className="p-6" style={{ padding: 0, overflow: 'auto' }}>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead style={{ width: 'calc(var(--spacing) * 9)' }}><Checkbox checked={allSelected} onChange={selectAll} /></TableHead>
            <Sort k="title" label="العنوان" />
            <Sort k="status" label="الحالة" />
            <TableHead>المصدر</TableHead>
            <TableHead>الشكل</TableHead>
            <TableHead>الحملة</TableHead>
            <TableHead>الكاتب</TableHead>
            <Sort k="planned_on" label="يوم النشر المستهدف" />
            <TableHead>مسؤول التنفيذ</TableHead>
            <Sort k="updated_at" label="آخر تحديث" />
            <TableHead></TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((p: any) => (
            <TableRow key={p.id}>
              <TableCell onClick={(e) => e.stopPropagation()}><Checkbox checked={sel.has(p.id)} onChange={() => toggleSel(p.id)} /></TableCell>
              <TableCell style={{ fontWeight: 500 }}>
                {onPlatforms && SCHEDULING_STATUSES.includes(p.status) ? (
                  <button type="button" className="row-link platforms-above" title="منصات التواصل" aria-label="منصات التواصل" onClick={() => onPlatforms(p)}>
                    <PlatformIcons platforms={platformsOf(p)} />
                  </button>
                ) : (
                  <PlatformIcons platforms={platformsOf(p)} className="platforms-above" />
                )}
                <button type="button" className="row-link" onClick={() => navigate(`/editor/${p.id}`)}>{p.title}</button>
              </TableCell>
              <TableCell><StatusBadge status={displayStatus(p)} /></TableCell>
              <TableCell className="muted"><bdi>{SOURCE_LABELS[p.source] || p.source}</bdi></TableCell>
              {/* الشكل تصنيفٌ لا حالة: شارةٌ بلا لون ولا أيقونة — naf-icons «التصنيف ليس حالة» */}
              <TableCell><Badge variant="outline">{FORMAT_LABELS[p.format || p.content_type] || p.format || p.content_type}</Badge></TableCell>
              <TableCell className="muted">{p.campaign_name || '—'}</TableCell>
              <TableCell className="muted">{p.author_name}</TableCell>
              <TableCell className="muted">{p.planned_on ? <bdi>{formatDate(dayDate(p.planned_on))}</bdi> : '—'}</TableCell>
              <TableCell className="muted">{p.assignee_name || '—'}</TableCell>
              <TableCell className="muted">{formatRiyadh(p.updated_at)}</TableCell>
              <TableCell onClick={(e) => e.stopPropagation()}>
                {canDelete(p) && <Button variant="destructive" size="icon-md" title="حذف" onClick={() => onDelete(p.id)}><Trash2 size={20} /></Button>}
              </TableCell>
            </TableRow>
          ))}
          {rows.length === 0 && <TableRow><TableCell colSpan={11} className="muted" style={{ textAlign: 'center', padding: 'var(--space-6)' }}>لا نتائج مطابقة لبحثك. جرّب كلمات أخرى.</TableCell></TableRow>}
        </TableBody>
      </Table>
    </Card>
  );
}

/* ===== عرض جانت (خط زمني) ===== */
function GanttView({ rows, navigate }: any) {
  const items = rows
    .map((p: any) => {
      const start = new Date(p.created_at).getTime();
      const endRaw = p.pending_at ? new Date(p.pending_at).getTime() : new Date(p.updated_at).getTime();
      const end = Math.max(endRaw, start + 6 * 3600 * 1000);
      return { ...p, _s: start, _e: end };
    })
    .sort((a: any, b: any) => a._s - b._s);

  if (items.length === 0) return <Card className="p-6 muted" style={{ textAlign: 'center' }}>لا محتوى مجدول لعرضه على المخطّط الزمني. جدوِل أول محتوى.</Card>;

  const min = Math.min(...items.map((i: any) => i._s));
  const max = Math.max(...items.map((i: any) => i._e), Date.now());
  const range = Math.max(max - min, 24 * 3600 * 1000);
  const pct = (t: number) => ((t - min) / range) * 100;

  // علامات زمنية (~8)
  const ticks: { left: number; label: string }[] = [];
  const days = range / (24 * 3600 * 1000);
  const step = Math.max(1, Math.ceil(days / 8));
  for (let d = 0; d <= days; d += step) {
    const t = min + d * 24 * 3600 * 1000;
    ticks.push({ left: pct(t), label: formatDate(new Date(t + RIYADH_OFFSET)) });
  }
  const todayLeft = pct(Date.now());

  return (
    <div className="gantt">
      <div className="gantt-head">
        <div className="gantt-label" style={{ background: 'color-mix(in oklab, var(--muted) 50%, transparent)' }}>المحتوى</div>
        <div className="gantt-track" style={{ height: 'calc(var(--spacing) * 7)' }}>
          {ticks.map((t, i) => <div key={i} className="gantt-tick" style={{ insetInlineStart: `${t.left}%` }}>{t.label}</div>)}
        </div>
      </div>
      {items.map((p: any) => {
        const left = pct(p._s);
        const width = Math.max(pct(p._e) - left, 1.5);
        const st = displayStatus(p);
        return (
          <div className="gantt-row" key={p.id}>
            <div className="gantt-label" title={p.title}>
              <StatusBadge status={st} size={16} iconOnly />
              <PlatformIcons platforms={platformsOf(p)} />
              {p.title}
            </div>
            <div className="gantt-track">
              {todayLeft >= 0 && todayLeft <= 100 && <div className="gantt-today" style={{ insetInlineStart: `${todayLeft}%` }} />}
              <button
                type="button"
                className="gantt-bar"
                style={{ insetInlineStart: `${left}%`, width: `${width}%`, background: statusColor(st) }}
                title={`${p.title} — ${STATUS_LABELS[st]}`}
                onClick={() => navigate(`/editor/${p.id}`)}
              >
                {STATUS_LABELS[st]}
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}

/* ===== عرض «حجم العمل» =====
   المحتوى المخطَّط أسبوعاً بأسبوع، موزّعاً بحسب ما يختاره القارئ. يعدّ ولا يحكم:
   الاسم «حجم العمل» لا «عبء العمل» (naf-terms «أسماء العروض»). والصفوف التي في
   الجدول نفسها بمرشّحاتها، فما يُعدّ هنا هو ما يُرى هناك. */
type Breakdown = 'assignee' | 'platform' | 'format' | 'pillar' | 'status';
const BREAKDOWN_LABELS: Record<Breakdown, string> = {
  assignee: 'مسؤول التنفيذ',
  platform: 'منصات التواصل',
  format: 'الشكل',
  pillar: 'السلسلة',
  status: 'الحالة',
};
const NONE_LABELS: Partial<Record<Breakdown, string>> = {
  assignee: 'بلا مسؤول',
  platform: 'بلا منصة',
  pillar: 'بلا سلسلة',
};
const STATUS_ORDER = KANBAN_COLS.flatMap((c) => c.statuses);

function WorkloadView({ rows, range }: { rows: any[]; range: { from?: string; to?: string } }) {
  const labels = usePlatformLabels();
  const [by, setBy] = useState<Breakdown>(() => {
    const v = localStorage.getItem('naf-workload-by');
    return v && v in BREAKDOWN_LABELS ? (v as Breakdown) : 'assignee';
  });
  useEffect(() => { localStorage.setItem('naf-workload-by', by); }, [by]);

  const names = useMemo(() => {
    const m = new Map<string, string>();
    for (const p of rows) if (p.assignee_id) m.set(p.assignee_id, p.assignee_name || p.assignee_id);
    return m;
  }, [rows]);

  const { weeks, keys, truncated } = useMemo(() => {
    const keysOf = (p: any): string[] => {
      if (by === 'assignee') return [p.assignee_id || ''];
      if (by === 'platform') return platformsOf(p);
      if (by === 'format') return [p.format || p.content_type || 'text'];
      if (by === 'pillar') return [p.pillar || ''];
      return [displayStatus(p)];
    };
    return pivotWeeks(rows, keysOf, range);
  }, [rows, by, range.from, range.to]);

  // ترتيب الأعمدة ثابتٌ بين أسبوعٍ وآخر، و«بلا …» آخرها
  const ordered = useMemo(() => {
    const present = keys.filter((k) => k !== '');
    let sorted: string[];
    if (by === 'platform') sorted = sortPlatforms(present);
    else if (by === 'format') sorted = Object.keys(FORMAT_LABELS).filter((k) => present.includes(k));
    else if (by === 'status') sorted = STATUS_ORDER.filter((k) => present.includes(k));
    else if (by === 'assignee') sorted = present.sort((a, b) => (names.get(a) || a).localeCompare(names.get(b) || b, 'ar'));
    else sorted = present.sort((a, b) => a.localeCompare(b, 'ar'));
    return keys.includes('') ? [...sorted, ''] : sorted;
  }, [keys, by, names]);

  const head = (k: string) => {
    if (k === '') return NONE_LABELS[by] || '—';
    if (by === 'assignee') return names.get(k) || k;
    if (by === 'platform') return <span className="row platform-row"><PlatformIcon platform={k} size={16} /> {platformLabel(k, labels)}</span>;
    if (by === 'format') return FORMAT_LABELS[k] || k;
    if (by === 'status') return STATUS_LABELS[k] || k;
    return k;
  };
  const day = (ymd: string) => <bdi>{formatDate(dayDate(ymd))}</bdi>;
  const columnTotal = (k: string) => weeks.reduce((n, w) => n + (w.counts[k] || 0), 0);
  const grandTotal = weeks.reduce((n, w) => n + w.total, 0);

  return (
    <Card className="p-6 workload">
      <div className="row workload-bar">
        <label htmlFor="workload-by">التوزيع حسب</label>
        <Select wrapperClassName="w-auto" id="workload-by" value={by} onChange={(e) => setBy(e.target.value as Breakdown)}>
          {(Object.keys(BREAKDOWN_LABELS) as Breakdown[]).map((k) => <option key={k} value={k}>{BREAKDOWN_LABELS[k]}</option>)}
        </Select>
        {by === 'platform' && <span className="muted workload-hint">العنصر متعدّد المنصات يُعدّ في كل منصة، ومرةً واحدة في الإجمالي.</span>}
      </div>
      {truncated && <p className="muted workload-hint">النطاق أوسع من أن يُعرض كاملاً. ضيّق النطاق الزمني.</p>}
      {grandTotal === 0 ? (
        <p className="muted workload-empty">لا محتوى مخطّط في هذه الفترة. وسّع النطاق الزمني أو أضف فكرة.</p>
      ) : (
        <div className="table-scroll">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>الفترة</TableHead>
                {ordered.map((k) => <TableHead key={k || 'none'}>{head(k)}</TableHead>)}
                <TableHead>الإجمالي</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {weeks.map((w) => (
                <TableRow key={w.start}>
                  <TableHead scope="row" className="workload-week">من {day(w.start)} إلى {day(w.end)}</TableHead>
                  {ordered.map((k) => (
                    <TableCell key={k || 'none'} className={w.counts[k] ? '' : 'muted'}><bdi>{formatNumber(w.counts[k] || 0)}</bdi></TableCell>
                  ))}
                  <TableCell><b><bdi>{formatNumber(w.total)}</bdi></b></TableCell>
                </TableRow>
              ))}
            </TableBody>
            <TableFooter>
              <TableRow>
                <TableHead scope="row">الإجمالي</TableHead>
                {ordered.map((k) => <TableCell key={k || 'none'}><b><bdi>{formatNumber(columnTotal(k))}</bdi></b></TableCell>)}
                <TableCell><b><bdi>{formatNumber(grandTotal)}</bdi></b></TableCell>
              </TableRow>
            </TableFooter>
          </Table>
        </div>
      )}
    </Card>
  );
}

