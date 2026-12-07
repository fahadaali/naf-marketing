import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { formatNumber } from '../lib/format';
import { api, formatRiyadh, displayStatus } from '../api';
import StatusBadge from '../components/StatusBadge';
import { PlatformIcons, platformsOf } from '../platforms';
import MetricCard, { type MetricReading } from '../components/MetricCard';
import { useAuth } from '../auth';
import { CircleAlert } from 'lucide-react';
import { Alert } from '../naf/ui/alert';
import { Button } from '../naf/ui/button';
import { PageHeader } from '../naf/ui/page-header';
import { Card } from '../naf/ui/card';
import { Table, TableHeader, TableBody, TableHead, TableRow, TableCell } from '../naf/ui/table';

/* لوحة التحكم — اللوحة المختصرة أوّلاً ثم خطّ الإنتاج ثم أحدث المحتوى.

   كانت تفتح على ستّ بطاقات تعدّ المسودات في مراحلها، ثم أربعة أرقام: الوصول
   والظهور والتفاعل ومعدله. وستّها الأولى تصف كفاءة عمل، وأربعتُها الثانية
   تصف اتساع وصول — ولا واحد منها يقول إن كان الشهر أنتج عملاء.

   فصدرُ الشاشة الآن العشرةُ التي يقول الدليل إنها تُراجَع أسبوعياً، وخطُّ
   الإنتاج تحتها: هو عملُ اليوم لمن يفتح اللوحة، لا مقياسُ نتيجته.

   ثم صارت العشرةُ بتوزيعها ومرجعياتها وقراراتها، وسبعُ بطاقاتٍ للإنتاج،
   شاشةَ تحليلاتٍ ثانية. فالرئيسية تحمل أوّل أربعةٍ مربوطة بترتيبها المعتمد
   — الاسم والرقم واتجاهه — وخطَّ الإنتاج سطراً واحداً. والتفصيل كلّه، وما لم
   يُربط مصدره، في التحليلات. */

/* ثم صارت أربعتُها أرقامَ المحتوى نفسها — الوصول والظهور والتفاعل ومعدله —
   كما تُقرأ في تبويب «التفاعل والمحتوى»، بطلب المالك. فكانت أوّلَ أربعةٍ
   مربوطة من اللوحة المختصرة، وفيها ما يُدخَل باليد وما يأتي من منصة إدارة
   الشركة، فلا تطابق ما يراه من يفتح التحليلات على المحتوى. */
const HOME_METRICS = ['reach', 'impressions', 'engagement', 'engagement_rate_reach'] as const;

const STATUS_ORDER = ['idea', 'draft', 'pending_marketing', 'pending_gm', 'scheduled', 'published', 'rejected'];

/** مرحلة المنشور في خطّ الإنتاج: حالته المعروضة، و«متأخر» و«منشور جزئياً» داخل «مجدول». */
const stageOf = (p: any) => {
  const s = displayStatus(p);
  return s === 'late' || s === 'partial' ? 'scheduled' : s;
};

export default function Dashboard() {
  const { user, can } = useAuth();
  const [posts, setPosts] = useState<any[]>([]);
  const [board, setBoard] = useState<MetricReading[]>([]);
  const [loadingBoard, setLoadingBoard] = useState(true);
  /* الفشل يُقال ولا يُبتلع: مسارُ الإنتاج يُرسم بأصفارٍ في كل مرحلة حين
     لا تصل القائمة — وهو شكلُ «لا محتوى بعد» نفسه بالضبط. */
  const [postsErr, setPostsErr] = useState('');
  // واللوحة كذلك: «لا قيمة مسجّلة» دعوةٌ إلى الربط، وقولُها على انقطاعٍ
  // يرسل القارئ إلى شاشة التكاملات يبحث عن عطلٍ ليس فيها.
  const [boardErr, setBoardErr] = useState('');
  // سلاسل خطّ الاتجاه — نداءٌ واحد بعد وصول اللوحة، ويسقط صامتاً:
  // الخطّ زيادةٌ على الرقم لا شرطٌ لقراءته.
  const [series, setSeries] = useState<Record<string, { period_start: string; value: number }[]>>({});

  function loadPosts() {
    setPostsErr('');
    api.get('/posts').then((d) => setPosts(d.posts)).catch((e: any) => setPostsErr(e.message));
  }

  function loadBoard() {
    setBoardErr('');
    setLoadingBoard(true);
    // الأربعة في طبقتين: الوصول والظهور في «الوصول»، والتفاعل ومعدله في «التفاعل»
    Promise.all(['reach', 'engagement'].map((layer) => api.get(`/metrics/layer?period=weekly&layer=${layer}`)))
      .then((parts) => {
        const all: MetricReading[] = parts.flatMap((d) => d.metrics || []);
        const rows = HOME_METRICS
          .map((key) => all.find((m) => m.key === key))
          .filter((m): m is MetricReading => !!m && m.connected);
        setBoard(rows);
        if (!rows.length) return;
        const keys = rows.map((r) => r.key).join(',');
        // الصمت قرار: خطّ الاتجاه زيادةٌ على الرقم لا شرطٌ لقراءته
        api.get(`/metrics/series?period=weekly&keys=${encodeURIComponent(keys)}`)
          .then((sd) => setSeries(sd.series || {}))
          .catch(() => {});
      })
      .catch((e: any) => setBoardErr(e.message))
      .finally(() => setLoadingBoard(false));
  }

  useEffect(() => {
    loadPosts();
    if (can('analytics.view')) loadBoard();
    else setLoadingBoard(false);
  }, []);

  const pipeline = STATUS_ORDER.map((s) => ({
    status: s,
    count: posts.filter((p) => stageOf(p) === s).length,
  }));

  return (
    <div>
      <PageHeader title={<>مرحباً، {user?.name}</>} description="نظرة عامة على المؤشرات القيادية وخط إنتاج المحتوى" className="mb-6" />

      {can('analytics.view') && (
        <section style={{ marginBottom: 'var(--space-6)' }}>
          <div className="row" style={{ marginBottom: 'var(--space-3)' }}>
            <h3 style={{ margin: 0 }}>التفاعل والمحتوى</h3>
            <span className="muted" style={{ fontSize: 'var(--text-xs)' }}>هذا الأسبوع</span>
            <div className="spacer" />
            <Button asChild variant="outline"><Link to="/analytics">التحليلات</Link></Button>
          </div>

          {loadingBoard ? (
            <p className="muted">جارٍ التحميل…</p>
          ) : boardErr ? (
            <Alert variant="destructive">
              <CircleAlert size={20} aria-hidden="true" />
              <div>
                <div>{boardErr}</div>
                <Button variant="outline" style={{ marginTop: 'var(--space-2)' }} onClick={loadBoard}>إعادة المحاولة</Button>
              </div>
            </Alert>
          ) : board.length === 0 ? (
            <Card className="p-6">
              <p className="muted" style={{ margin: 0 }}>
                لا قيمة مسجّلة لهذه الفترة. اربط مصادر المؤشرات أو سجّل أول قيمة من شاشة التحليلات.
              </p>
            </Card>
          ) : (
            <div className="layout-grid cols-4">
              {board.map((m) => (
                <MetricCard key={m.key} m={m} series={series[m.key]?.map((p) => p.value)} compact />
              ))}
            </div>
          )}
        </section>
      )}

      <section style={{ marginBottom: 'var(--space-6)' }}>
        <h3 style={{ marginTop: 0, marginBottom: 'var(--space-3)' }}>خط إنتاج المحتوى</h3>
        {postsErr ? (
          /* لا أصفارٌ حين لا تصل القائمة: صفرٌ في كل مرحلة رقمٌ يُقرأ
             حقيقةً، وهو هنا غيابُ خبرٍ لا خبرُ غياب. */
          <Alert variant="destructive">
            <CircleAlert size={20} aria-hidden="true" />
            <div>
              <div>{postsErr}</div>
              <Button variant="outline" style={{ marginTop: 'var(--space-2)' }} onClick={loadPosts}>إعادة المحاولة</Button>
            </div>
          </Alert>
        ) : (
          /* سطرٌ واحد لا سبعُ بطاقات: المراحل تُقرأ متجاورةً كما تجري */
          <Card className="p-6">
            <div className="row pipeline-strip">
              {pipeline.map((p) => (
                <span className="row pipeline-stage" key={p.status}>
                  <StatusBadge status={p.status} />
                  <strong><bdi>{formatNumber(p.count)}</bdi></strong>
                </span>
              ))}
            </div>
          </Card>
        )}
      </section>

      <Card className="p-6">
        <div className="row" style={{ marginBottom: 'var(--space-3)' }}>
          <h3 style={{ margin: 0 }}>أحدث المحتوى</h3>
          <div className="spacer" />
          <Button asChild variant="outline"><Link to="/posts">الكل</Link></Button>
        </div>
        <div className="table-scroll">
          <Table>
            <TableHeader>
              <TableRow><TableHead>العنوان</TableHead><TableHead>الحالة</TableHead><TableHead>الكاتب</TableHead><TableHead>آخر تحديث</TableHead></TableRow>
            </TableHeader>
            <TableBody>
              {posts.slice(0, 8).map((p) => (
                <TableRow key={p.id}>
                  <TableCell>
                    <PlatformIcons platforms={platformsOf(p)} className="platforms-above" />
                    <Link to={`/editor/${p.id}`}>{p.title}</Link>
                  </TableCell>
                  <TableCell><StatusBadge status={displayStatus(p)} /></TableCell>
                  <TableCell>{p.author_name}</TableCell>
                  <TableCell className="muted"><bdi>{formatRiyadh(p.updated_at)}</bdi></TableCell>
                </TableRow>
              ))}
              {posts.length === 0 && (
                <TableRow><TableCell colSpan={4} className="muted" style={{ textAlign: 'center' }}>لم تُنشئ أي محتوى بعد. ابدأ بأول محتوى.</TableCell></TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </Card>
    </div>
  );
}
