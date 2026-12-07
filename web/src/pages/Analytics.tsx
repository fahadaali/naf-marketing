import { useEffect, useState, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight, Eye, EyeOff, RefreshCw } from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../auth';
import { formatDate, formatNumber, isolate } from '../lib/format';
import MetricCard, { type MetricReading } from '../components/MetricCard';
import { CADENCE_LABELS, LAYERS, PERIOD_LABELS } from '../metrics';
import { DateRangePicker } from '../naf/ui/date-picker';
import { platformLabel } from '../platforms';
import Catalogue from './analytics/Catalogue';
import Spend from './analytics/Spend';
import {
  BestTimesCard, CampaignPerformance, DataSources, HeatmapLink, PipelineStatus, PlatformBreakdown,
  ReputationCard, StaleAlerts, TeamPerformance, TopPosts,
  type DashboardData,
} from './analytics/panels';
import { Button } from '../naf/ui/button';
import { Field, FieldMessage, Label } from '../naf/ui/field';
import { Select } from '../naf/ui/select';
import { PageHeader } from '../naf/ui/page-header';
import { Card } from '../naf/ui/card';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '../naf/ui/tabs';
import { SegmentedControl } from '../naf/ui/segmented-control';
import { useNotice } from '../naf/ui/notice';

/* ============================================================
   التحليلات — مبنيّةٌ على «دليل مؤشرات التسويق والتحليل».

   كانت شاشةً واحدة طويلة تعرض ما يعرفه مزوّد النشر عن المنشورات: الوصول
   والظهور والتفاعل وأفضل المنشورات. وهي الطبقتان الأوليان من عشر، وأخفُّهما
   أثراً في قرار الإيراد.

   وهي الآن اثنتا عشرة تبويبة بترتيب الدليل — من الأعلى ظهوراً إلى الأعمق
   أثراً — تصدّرها اللوحة المختصرة: عشرة أرقام تُراجَع أسبوعياً وما عداها
   شهرياً أو ربعياً. وألواحُ المنصة القديمة لم تسقط، بل نزل كلٌّ منها إلى
   طبقته: الأداء حسب المنصة في «الوصول»، وأفضل المنشورات والأوقات والسمعة
   في «التفاعل»، وخطُّ الإنتاج وأداء الفريق في «التشغيل».

   والتبويبات نصٌّ بلا أيقونة — القرار مكتوب في `naf-icons.md`.
   ============================================================ */

const PERIODS = ['weekly', 'monthly', 'quarterly', 'annual'] as const;
type PeriodKind = (typeof PERIODS)[number];

/** الطبقات التي تحمل ألواحاً من بيانات المنصة نفسها إضافةً إلى مؤشراتها. */
const PANEL_LAYERS = new Set(['reach', 'engagement', 'operations', 'cost']);

/** ألواحٌ تُبنى كلها من لقطات مزوّد النشر — فتتبع حاله. */
const PROVIDER_PANEL_LAYERS = new Set(['reach', 'engagement']);

/* ═══ غير مربوط ═══
   الشاشة تعرض ما يُقاس فعلاً، وما لم يُربط مصدره لا يسقط منها: يبقى تحت
   سطرٍ واحد مطويٍّ في آخر التبويب، يُفتح بنقرة. فالمؤشر الذي لا مصدر له
   يظلّ معروفاً ثغرةً، ولا يزاحم الأرقام المقيسة في صدر الشاشة.

   والنصوص الثلاثة مسجّلة: «غير مربوط» من حالات الربط، و«إظهار» و«إخفاء»
   من الأزرار — والزرّ يقول ما سيحدث لا ما هو قائم، وأيقونته تتبعه. */
function UnlinkedToggle({
  count, open, onToggle, children,
}: { count: number; open: boolean; onToggle: () => void; children: ReactNode }) {
  return (
    <section className="unlinked-toggle">
      <div className="row">
        <span className="muted">
          غير مربوط{count > 0 && <> · <bdi>{formatNumber(count)}</bdi></>}
        </span>
        <div className="spacer" />
        <Button variant="outline" type="button" aria-expanded={open} onClick={onToggle}>
          {open ? <EyeOff size={20} aria-hidden="true" /> : <Eye size={20} aria-hidden="true" />}
          {open ? 'إخفاء' : 'إظهار'}
        </Button>
      </div>
      {open && <div className="unlinked-body">{children}</div>}
    </section>
  );
}

export default function Analytics() {
  const { can } = useAuth();
  const canManage = can('metrics.manage');

  const [tab, setTab] = useState<string>('board');
  const [period, setPeriod] = useState<PeriodKind>('monthly');
  const [start, setStart] = useState<string>('');
  // بدايتا الفترتين المجاورتين كما يردّهما الخادم — ولا تالية بعد الجارية
  const [nav, setNav] = useState<{ previous: string | null; next: string | null }>({ previous: null, next: null });
  const [metrics, setMetrics] = useState<MetricReading[]>([]);
  // مفتاح المؤشر ← قيمُه عبر الفترات، أقدمُها أوّلاً
  const [series, setSeries] = useState<Record<string, { period_start: string; value: number }[]>>({});
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState('');
  const notice = useNotice(); // نجاح الفعل وخطؤه رسالةٌ عابرة — naf-notice، naf-terms §٤
  // يُعاد به تحميل «مصادر الأرقام» بعد «سحب الآن»
  const [sourcesKey, setSourcesKey] = useState(0);
  // «غير مربوط» مطويٌّ في كل تبويبٍ يُفتح — يُغلق مع تبديل التبويب
  const [showUnlinked, setShowUnlinked] = useState(false);

  // ألواح المنصة — فلاترها الخاصة باقية كما كانت
  const [dash, setDash] = useState<DashboardData | null>(null);
  const [platform, setPlatform] = useState('');
  const [campaign, setCampaign] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [platforms, setPlatforms] = useState<string[]>([]);
  const [campaigns, setCampaigns] = useState<any[]>([]);

  const isBoard = tab === 'board';
  const isCatalogue = tab === 'catalogue';

  const linked = metrics.filter((m) => m.connected);
  const unlinked = metrics.filter((m) => !m.connected);
  // ردٌّ متعذّر لا يُخفي شيئاً — تبقى الألواح حيث كانت، وهي تُخفي نفسها بلا بيانات
  const providerConnected = dash?.provider_connected !== false;
  const panelsUnlinked = PROVIDER_PANEL_LAYERS.has(tab) && !providerConnected;

  function loadMetrics() {
    setLoading(true);
    const q = new URLSearchParams({ period });
    if (start) q.set('start', start);
    if (!isBoard && !isCatalogue) q.set('layer', tab);
    // والدليل يقرأ اللوحة لا الطبقات: لا يعرض أرقاماً وإنما يلزمه حدّ الفترة،
    // واللوحة عشرة أرقام و«الطبقات كلها» مئةٌ وواحدٌ وثلاثون.
    const path = isBoard || isCatalogue ? '/metrics/board' : '/metrics/layer';
    api.get(`${path}?${q}`)
      .then((d) => {
        const rows = d.metrics || [];
        setMetrics(rows);
        // الخادم يردّ حدود الفترة الفعلية — أيُّ يومٍ أُرسل يُردّ إلى بدايتها
        if (d.period?.start) setStart(d.period.start);
        setNav({ previous: d.previous?.start ?? null, next: d.next?.start ?? null });
        loadSeries(rows.map((r: MetricReading) => r.key));
      })
      .catch((e) => setMsg(e.message))
      .finally(() => setLoading(false));
  }

  /* سلاسل خطّ الاتجاه — نداءٌ واحد لكل البطاقات لا واحدٌ لكلٍّ منها.
     ويسقط صامتاً: الخطّ زيادةٌ على الرقم لا شرطٌ لقراءته، فتعذّرُه لا
     يمنع اللوحة من الظهور. */
  function loadSeries(keys: string[]) {
    if (!keys.length) { setSeries({}); return; }
    api.get(`/metrics/series?period=${period}&keys=${encodeURIComponent(keys.join(','))}`)
      .then((d) => setSeries(d.series || {}))
      .catch(() => setSeries({}));
  }

  function loadDashboard() {
    const q = new URLSearchParams();
    if (platform) q.set('platform', platform);
    if (campaign) q.set('campaign_id', campaign);
    // حدود اليوم بتوقيت الرياض (UTC+3)
    if (from) q.set('from', new Date(`${from}T00:00:00+03:00`).toISOString());
    if (to) q.set('to', new Date(`${to}T23:59:59+03:00`).toISOString());
    // الصمت قرار: لوحات المنصات تُخفي نفسها بلا لقطات، وشريطُ الرسائل
    // أعلى الشاشة يحمل خبر «سحب الآن» — ورسالتان متزاحمتان لا تُقرآن
    api.get('/analytics/dashboard?' + q).then(setDash).catch(() => {});
  }

  useEffect(() => {
    // قائمتا المرشّحات: غيابُهما يُسقط خياراً لا شاشة
    api.get('/settings').then((d) => setPlatforms(d.settings?.enabled_platforms || [])).catch(() => {});
    api.get('/campaigns').then((d) => setCampaigns(d.campaigns || [])).catch(() => {});
  }, []);

  /* الدليل لا يعرض أرقاماً، لكنه يسجّلها — و«تسجيل» يرسل بداية الفترة مع
     القيمة. وتبديل الفترة يُسقط بدايتها لتُعاد من الخادم، فلو أُعفي الدليل
     من التحميل بقيت البداية فارغة وردّ الخادم «الفترة غير صالحة» على حفظٍ
     يبدو سليماً. فيُحمَّل مرّةً حين تنقصه البداية وحدها. */
  useEffect(() => { if (!isCatalogue || !start) loadMetrics(); }, [tab, period, start]);
  useEffect(() => { if (PANEL_LAYERS.has(tab)) loadDashboard(); }, [tab, platform, campaign, from, to]);

  /** يبدّل نوع الفترة ويُسقط بدايتها — فيعود الخادم بالفترة الجارية من النوع الجديد. */
  function pickPeriod(kind: PeriodKind) {
    setPeriod(kind);
    setStart('');
  }

  async function syncNow() {
    setMsg('جارٍ السحب…');
    try {
      /* لقطات المنشورات أوّلاً، في كل تبويب، ثم المصادر والاحتساب. كانت
         تُسحب بعد الاحتساب وفي تبويبات الألواح وحدها، فيُحتسب الوصول
         والتفاعل من لقطاتٍ قديمة وتتقدّم الجداول على البطاقات إلى الغد.
         والصمت قرار: عطلُ هذا السحب تقوله «مصادر الأرقام» بسببه. */
      await api.post('/analytics/refresh').catch(() => {});

      const d = await api.post(`/metrics/sync?period=${period}${start ? `&start=${start}` : ''}`);
      const failed = (d.sources || []).filter((s: any) => !s.ok);

      setMsg('');
      notice.show(
        failed.length
          ? `تم السحب. مصادر تعذّر السحب منها: ${isolate(failed.length)}. راجع التكاملات.`
          : 'تم السحب',
        failed.length ? 'error' : 'success',
      );
      loadMetrics();
      if (PANEL_LAYERS.has(tab)) loadDashboard();
      setSourcesKey((k) => k + 1);
    } catch (e: any) {
      setMsg('');
      notice.show(e.message, 'error');
    }
  }

  /* المفعّلة للنشر وما له منشوراتٌ في القاعدة — يوتيوب يُقرأ ولو لم يُفعَّل
     للنشر، ومقاطعه لا تُبلغ إلا باختياره. */
  const platformOptions = Array.from(new Set([...platforms, ...(dash?.platforms || [])]));

  /** ألواح لقطات المزوّد بفلاترها — بين المربوط، أو تحت «غير مربوط» ما دام المزوّد تجريبياً. */
  function providerPanels() {
    if (!PROVIDER_PANEL_LAYERS.has(tab)) return null;
    return (
      <>
        <Card className="p-6" style={{ margin: 'var(--space-4) 0' }}>
          <div className="row" style={{ gap: 'var(--space-4)', alignItems: 'flex-end' }}>
            <Field className="mb-4" style={{ margin: 0 }}>
              <Label>نطاق ألواح المنصة</Label>
              <DateRangePicker from={from} to={to} onChange={(f, t) => { setFrom(f); setTo(t); }} />
            </Field>
            <Field className="mb-4" style={{ margin: 0, minWidth: 'calc(var(--spacing) * 40)' }}>
              <Label htmlFor="an-platform">المنصة</Label>
              <Select id="an-platform" value={platform} onChange={(e) => setPlatform(e.target.value)}>
                <option value="">كل منصات التواصل</option>
                {platformOptions.map((p) => <option key={p} value={p}>{platformLabel(p)}</option>)}
              </Select>
            </Field>
            <Field className="mb-4" style={{ margin: 0, minWidth: 'calc(var(--spacing) * 40)' }}>
              <Label htmlFor="an-campaign">الحملة</Label>
              <Select id="an-campaign" value={campaign} onChange={(e) => setCampaign(e.target.value)}>
                <option value="">كل الحملات</option>
                {campaigns.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </Select>
            </Field>
          </div>
        </Card>

        {tab === 'reach' && (
          <div className="layout-grid cols-2">
            <PlatformBreakdown data={dash} />
            <CampaignPerformance data={dash} />
          </div>
        )}

        {tab === 'engagement' && (
          <>
            <BestTimesCard platform={platform} />
            <TopPosts data={dash} />
            <div style={{ marginTop: 'var(--space-4)' }}>
              <ReputationCard />
            </div>
          </>
        )}
      </>
    );
  }

  return (
    <div>
      <PageHeader
        title="التحليلات"
        description="عشر طبقات — من الوصول إلى الإيراد. والفئة تُقرأ مع الرقم."
        actions={
          <>
            {notice.view}
            {msg && <FieldMessage tone="success">{msg}</FieldMessage>}
            {canManage && (
              <Button variant="outline" onClick={syncNow}><RefreshCw size={20} /> سحب الآن</Button>
            )}
          </>
        }
        className="mb-4"
      />

      {/* الفترة — تحكم كل رقم في الشاشة، فتسبق التبويبات */}
      <Card className="p-6" style={{ marginBottom: 'var(--space-4)' }}>
        <div className="row" style={{ gap: 'var(--space-4)', alignItems: 'flex-end' }}>
          <Field className="mb-4" style={{ margin: 0 }}>
            <Label>الفترة</Label>
            <SegmentedControl
              aria-label="الفترة"
              value={period}
              onValueChange={pickPeriod}
              options={PERIODS.map((p) => ({ value: p, label: PERIOD_LABELS[p] }))}
            />
          </Field>
          <div className="spacer" />
          {/* الفترات الماضية محفوظةٌ بأرقامها — تُبلغ بالسابق، ويعود التالي حتى الجارية */}
          {start && (
            <div className="row" style={{ gap: 'var(--space-2)' }}>
              <Button variant="outline" type="button" disabled={!nav.previous} onClick={() => nav.previous && setStart(nav.previous)}>
                <ChevronRight size={20} className="chev-dir" aria-hidden="true" /> السابق
              </Button>
              <span className="muted" style={{ fontSize: 'var(--text-xs)' }}>
                تبدأ <bdi>{formatDate(`${start}T12:00:00`)}</bdi> · {CADENCE_LABELS[period]}
              </span>
              <Button variant="outline" type="button" disabled={!nav.next} onClick={() => nav.next && setStart(nav.next)}>
                التالي <ChevronLeft size={20} className="chev-dir" aria-hidden="true" />
              </Button>
            </div>
          )}
        </div>
      </Card>

      {/* من أين يأتي كل رقم — قبل التبويبات لأنها تخصّ كل رقمٍ فيها */}
      {!isCatalogue && <DataSources period={period} start={start} refreshKey={sourcesKey} />}


      {/* طبقات التحليلات اثنتا عشرة وجهةً يُنتقل بينها — Tabs من السجلّ
          (naf-terms.md «أسماء المجموعات»). واللوحة لوحة الطبقة الحالية. */}
      <Tabs value={tab} onValueChange={(v) => { setTab(v as typeof tab); setShowUnlinked(false); }}>
        <TabsList aria-label="طبقات التحليل">
          {LAYERS.map((l) => (
            <TabsTrigger key={l.key} value={l.key}>{l.label}</TabsTrigger>
          ))}
        </TabsList>
        <TabsContent value={tab}>
          {isCatalogue ? (
            <Catalogue canManage={canManage} period={period} start={start} onChanged={loadMetrics} />
          ) : (
            <>
              {isBoard && (
                <p className="muted" style={{ fontSize: 'var(--text-xs)', marginTop: 0 }}>
                  عشرة أرقام تُراجَع أسبوعياً. وما عداها في تبويبات الطبقات، يُراجَع شهرياً أو ربعياً.
                </p>
              )}

              {loading ? (
                <p className="muted">جارٍ التحميل…</p>
              ) : linked.length === 0 ? (
                <Card className="p-6">
                  <p className="muted" style={{ margin: 0 }}>لا مؤشر في هذه الطبقة بعد. اربط مصدراً أو سجّل أول قيمة.</p>
                </Card>
              ) : (
                <div className="layout-grid cols-3">
                  {linked.map((m) => (
                    <MetricCard key={m.key} m={m} series={series[m.key]?.map((p) => p.value)} />
                  ))}
                </div>
              )}

              {/* ألواح المنصة — فلاترها الخاصة تظهر معها لا فوق الشاشة كلها */}
              {PANEL_LAYERS.has(tab) && (
                <>
                  {!panelsUnlinked && providerPanels()}

                  {tab === 'engagement' && (
                    <div style={{ marginTop: 'var(--space-4)' }}>
                      <HeatmapLink />
                    </div>
                  )}

                  {tab === 'cost' && (
                    <Spend canManage={canManage} period={period} start={start} onSaved={loadMetrics} />
                  )}

                  {tab === 'operations' && (
                    <div style={{ marginTop: 'var(--space-4)' }}>
                      <PipelineStatus data={dash} />
                      <StaleAlerts />
                      <TeamPerformance />
                    </div>
                  )}
                </>
              )}

              {!loading && (unlinked.length > 0 || panelsUnlinked) && (
                <UnlinkedToggle count={unlinked.length} open={showUnlinked} onToggle={() => setShowUnlinked((o) => !o)}>
                  {unlinked.length > 0 && (
                    <div className="layout-grid cols-3">
                      {unlinked.map((m) => (
                        <MetricCard key={m.key} m={m} series={series[m.key]?.map((p) => p.value)} />
                      ))}
                    </div>
                  )}
                  {panelsUnlinked && providerPanels()}
                </UnlinkedToggle>
              )}
            </>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
