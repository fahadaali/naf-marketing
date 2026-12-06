import { Hono } from 'hono';
import type { Env, Variables } from '../types';
import { requireAuth, requirePermission } from '../middleware';
import { generateText } from '../services/claude';
import {
  isConfigured,
  listFiles,
  getFileText,
  authorizeUrl,
  exchangeCode,
} from '../services/basecamp';
import { buildReportWorkbook, uploadWeeklyReport, uploadMonthlyReport, sheetsToCsv, type ReportPeriod } from '../services/report';
import { resyncAll, syncCardComments, syncCardCommentsForPost, findOrphanCards, trashOrphanCards, pullCardForPost } from '../services/basecampSync';
import { logAudit } from '../services/audit';

// أيقونة CircleCheck من Lucide حرفياً — الصفحة HTML خام من الخادم لا React،
// فلا سبيل لاستيراد المكوّن. المسارات منسوخة من lucide-static بلا تعديل.
const CHECK_ICON =
  '<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" ' +
  'fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" ' +
  'stroke-linejoin="round" aria-hidden="true">' +
  '<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/></svg>';

export const basecampRoutes = new Hono<{ Bindings: Env; Variables: Variables }>();

// مخطط OAuth (عام قبل المصادقة كي يعمل تدفّق المتصفح) — للحصول على refresh token أول مرة.
basecampRoutes.get('/oauth/start', async (c) => {
  if (!c.env.BASECAMP_CLIENT_ID) return c.text('اضبط BASECAMP_CLIENT_ID أولاً عبر Secrets.', 400);
  const redirectUri = new URL('/api/basecamp/oauth/callback', c.req.url).toString();
  return c.redirect(authorizeUrl(c.env, redirectUri));
});

basecampRoutes.get('/oauth/callback', async (c) => {
  const code = c.req.query('code');
  if (!code) return c.text('لا يوجد رمز تفويض.', 400);
  const redirectUri = new URL('/api/basecamp/oauth/callback', c.req.url).toString();
  try {
    const data = await exchangeCode(c.env, code, redirectUri);
    const accounts = (data.accounts || [])
      .map((a: any) => `<li>#${a.id} — ${a.name} (${a.product})</li>`)
      .join('');
    // صفحة تعرض refresh token ومعرّفات الحسابات لنسخها إلى Secrets/الإعدادات (تُعرض مرة واحدة).
    return c.html(`<!doctype html><html dir="rtl" lang="ar"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>تم ربط بيسكامب</title>
<link rel="icon" type="image/svg+xml" href="/brand/naf-mark.svg">
<link rel="stylesheet" href="/naf-public.css">
<style>
  /* الرموز كلها من /naf-public.css المولَّد من naf-theme.css في السجلّ. */
  body { font-family: var(--font-sans); background: var(--background); color: var(--foreground);
         max-width: var(--page-narrow); margin: var(--space-10) auto; padding: 0 var(--space-5); line-height:1.8; }
  h2 { display:flex; align-items:center; gap: var(--space-2); }
  h2 svg { color: var(--success); flex-shrink:0; }
  code { background: var(--muted); color: var(--foreground); padding: 2px var(--space-2);
         border-radius: var(--radius-control); word-break:break-all; }
  .box { background: var(--card); border:1px solid var(--border);
         border-radius: var(--radius-card); padding: var(--space-4); margin: var(--space-4) 0; }
</style></head>
<body><h2>${CHECK_ICON}تم ربط بيسكامب</h2>
<p>انسخ القيم التالية إلى Cloudflare Secrets والإعدادات، ثم أغلق هذه الصفحة:</p>
<div class="box"><b>BASECAMP_REFRESH_TOKEN</b> (سرّ):<br><code>${data.refresh_token || '(غير متوفر)'}</code></div>
<div class="box"><b>الحسابات المتاحة</b> (استخدم معرّف الحساب في الإعدادات):<ul>${accounts || '<li>لا يوجد</li>'}</ul></div>
<p class="box">اضبط السرّ: <code>wrangler secret put BASECAMP_REFRESH_TOKEN</code><br>
ثم ضع معرّف الحساب والمشروع في الإعدادات، قسم التكاملات.</p>
</body></html>`);
  } catch (e: any) {
    return c.text(`فشل: ${e.message}`, 502);
  }
});

// ما دون ذلك يتطلّب مصادقة
basecampRoutes.use('/status', requireAuth);
basecampRoutes.use('/files', requireAuth);
basecampRoutes.use('/generate', requireAuth);
basecampRoutes.use('/report/*', requireAuth);
basecampRoutes.use('/resync', requireAuth);
basecampRoutes.use('/sync-comments', requireAuth);
basecampRoutes.use('/orphans', requireAuth);
basecampRoutes.use('/orphans/*', requireAuth);

basecampRoutes.get('/status', async (c) => {
  const configured = await isConfigured(c.env);
  const project = await c.env.DB.prepare("SELECT value FROM settings WHERE key = 'basecamp_project_id'").first<{ value: string }>();
  const mgmt = await c.env.DB.prepare("SELECT value FROM settings WHERE key = 'basecamp_mgmt_project_id'").first<{ value: string }>();
  return c.json({ configured, project_set: !!project?.value, mgmt_set: !!mgmt?.value });
});

// تنزيل التقرير (أسبوعي/شهري) بصيغة Excel أو CSV (لمعاينته) — للمدير العام
// ?period=week|month&format=xlsx|csv
basecampRoutes.get('/report/download', requirePermission('settings.manage'), async (c) => {
  const period: ReportPeriod = c.req.query('period') === 'month' ? 'month' : 'week';
  const format = c.req.query('format') === 'csv' ? 'csv' : 'xlsx';
  const { bytes, filename, sheets } = await buildReportWorkbook(c.env, period);

  if (format === 'csv') {
    const csv = sheetsToCsv(sheets);
    return new Response(csv, {
      headers: {
        'content-type': 'text/csv; charset=utf-8',
        'content-disposition': `attachment; filename*=UTF-8''${encodeURIComponent(filename.replace(/\.xlsx$/, '.csv'))}`,
      },
    });
  }
  return new Response(bytes, {
    headers: {
      'content-type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'content-disposition': `attachment; filename*=UTF-8''${encodeURIComponent(filename)}`,
    },
  });
});

// توليد ورفع التقرير فوراً إلى بيسكامب (أسبوعي أو شهري) — للمدير العام
basecampRoutes.post('/report/run', requirePermission('settings.manage'), async (c) => {
  const period: ReportPeriod = c.req.query('period') === 'month' ? 'month' : 'week';
  try {
    const r = period === 'month' ? await uploadMonthlyReport(c.env) : await uploadWeeklyReport(c.env);
    const actor = c.get('user');
    c.executionCtx.waitUntil(logAudit(c.env, { id: actor.id, name: actor.name }, 'report_run', 'report', undefined, period));
    return c.json(r);
  } catch (e: any) {
    return c.json({ error: String(e?.message || e) }, 502);
  }
});

// إعادة مزامنة كل المحتوى مع بطاقات بيسكامب — للمدير العام (تنظّف الربط القديم وتعيد الإنشاء كبطاقات)
basecampRoutes.post('/resync', requirePermission('settings.manage'), async (c) => {
  if (!(await isConfigured(c.env))) return c.json({ error: 'لم يُضبط تكامل بيسكامب بعد' }, 400);
  const cnt = (await c.env.DB.prepare("SELECT COUNT(*) c FROM content_posts WHERE status != 'archived'").first<{ c: number }>())?.c || 0;
  c.executionCtx.waitUntil(resyncAll(c.env));
  const actor = c.get('user');
  c.executionCtx.waitUntil(logAudit(c.env, { id: actor.id, name: actor.name }, 'basecamp_resync', 'basecamp', undefined, `${cnt} منشور`));
  return c.json({ ok: true, queued: cnt });
});

// البطاقات اليتيمة في جدول البطاقات — تقريرٌ للمدير العام، قراءةٌ فقط لا يحذف شيئاً
basecampRoutes.get('/orphans', requirePermission('settings.manage'), async (c) => {
  if (!(await isConfigured(c.env))) return c.json({ error: 'لم يُضبط تكامل بيسكامب بعد' }, 400);
  try {
    const cards = await findOrphanCards(c.env);
    return c.json({ count: cards.length, cards });
  } catch (e: any) {
    return c.json({ error: String(e?.message || e) }, 502);
  }
});

// نقل بطاقاتٍ يتيمة مكرّرة إلى سلّة بيسكامب — بمعرّفاتٍ من التقرير أعلاه، ويُسجَّل في سجلّ التدقيق
basecampRoutes.post('/orphans/trash', requirePermission('settings.manage'), async (c) => {
  if (!(await isConfigured(c.env))) return c.json({ error: 'لم يُضبط تكامل بيسكامب بعد' }, 400);
  const { ids } = await c.req.json<{ ids?: unknown }>().catch(() => ({ ids: undefined }));
  if (!Array.isArray(ids) || !ids.length) return c.json({ error: 'اختر البطاقات من تقرير البطاقات اليتيمة' }, 400);
  try {
    const res = await trashOrphanCards(c.env, ids.slice(0, 200).map(String));
    const actor = c.get('user');
    if (res.trashed.length) {
      c.executionCtx.waitUntil(logAudit(c.env, { id: actor.id, name: actor.name }, 'basecamp_orphans_trash', 'basecamp', undefined, res.trashed.join(',')));
    }
    return c.json({ ok: true, ...res });
  } catch (e: any) {
    return c.json({ error: String(e?.message || e) }, 502);
  }
});

// مزامنة يدوية فورية لتعليقات بيسكامب — لمنشور محدّد (post_id) أو للكل عند غيابه
basecampRoutes.post('/sync-comments', async (c) => {
  if (!(await isConfigured(c.env))) return c.json({ error: 'لم يُضبط تكامل بيسكامب بعد' }, 400);
  const body = await c.req.json<{ post_id?: string }>().catch(() => ({} as { post_id?: string }));
  try {
    if (body.post_id) {
      // زرّ التحديث في المحرر: العمود والنصّ مع التعليقات
      const pulled = await pullCardForPost(c.env, body.post_id).catch(() => ({ moved: false, edited: false }));
      const count = await syncCardCommentsForPost(c.env, body.post_id);
      return c.json({ ok: true, count, ...pulled });
    }
    await syncCardComments(c.env);
    return c.json({ ok: true });
  } catch (e: any) {
    return c.json({ error: String(e?.message || e) }, 502);
  }
});

basecampRoutes.get('/files', requirePermission('ai.generate'), async (c) => {
  if (!(await isConfigured(c.env))) return c.json({ error: 'لم يُضبط تكامل بيسكامب بعد' }, 400);
  try {
    const files = await listFiles(c.env);
    return c.json({ files });
  } catch (e: any) {
    return c.json({ error: String(e?.message || e) }, 502);
  }
});

// توليد محتوى من ملف مختار في «مركز المعرفة»
basecampRoutes.post('/generate', requirePermission('ai.generate'), async (c) => {
  if (!(await isConfigured(c.env))) return c.json({ error: 'لم يُضبط تكامل بيسكامب بعد' }, 400);
  const { type, id, tone, length, platform } = await c.req.json<any>();
  if (!type || !id) return c.json({ error: 'اختر ملفاً' }, 400);
  try {
    const file = await getFileText(c.env, type, Number(id));
    if (!file.text) return c.json({ error: 'الملف لا يحتوي نصاً قابلاً للقراءة' }, 400);
    const text = await generateText(c.env, {
      mode: 'rewrite',
      topic: file.title,
      sourceText: `${file.title}\n\n${file.text}`,
      tone,
      length,
      platform,
      language: 'العربية',
    });
    return c.json({ text, title: file.title });
  } catch (e: any) {
    return c.json({ error: String(e?.message || e) }, 502);
  }
});
