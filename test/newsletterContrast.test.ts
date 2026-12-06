/* تباين ألوان النشرة — مسارٌ على قاعدة SQLite حقيقية، بأداة newsletterRoutes.test.ts نفسها. */

import { describe, it, expect, beforeEach } from 'vitest';
import { Hono } from 'hono';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { newsletterRoutes } from '../src/routes/newsletters';
import { queueNewsletter } from '../src/services/newsletterSend';
import { parseTheme as serverParseTheme, isCustomTheme } from '../src/services/blockStyle';
import { parseTheme as webParseTheme } from '../web/src/lib/newsletterTheme';
import { EMAIL } from '../src/services/emailTheme';
import { themePairs, fails } from '../src/services/newsletterContrast';
import { themeContrastIssues } from '../web/src/lib/newsletterContrast';

const { DatabaseSync } = createRequire(import.meta.url)('node:sqlite') as {
  DatabaseSync: new (path: string) => any;
};

const MIGRATIONS = join(import.meta.dirname, '..', 'migrations');

/** بديل D1 فوق node:sqlite — نفس واجهة `prepare/bind/first/all/run`. */
function d1(db: any) {
  const norm = (a: unknown) =>
    (a === undefined ? null : typeof a === 'boolean' ? (a ? 1 : 0) : a as any);
  return {
    prepare(sql: string) {
      let args: unknown[] = [];
      const stmt = {
        bind(...a: unknown[]) { args = a.map(norm); return stmt; },
        async first<T>() { return (db.prepare(sql).get(...args) ?? null) as T; },
        async all<T>() { return { results: db.prepare(sql).all(...args) as T[], success: true }; },
        async run() { db.prepare(sql).run(...args); return { success: true }; },
      };
      return stmt;
    },
  };
}

function buildDb() {
  const db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = OFF');
  for (const f of readdirSync(MIGRATIONS).filter((f) => /^0\d+.*\.sql$/.test(f)).sort()) {
    db.exec(readFileSync(join(MIGRATIONS, f), 'utf8'));
  }
  db.prepare('INSERT INTO users (id,name,email,password_hash,role_name) VALUES (?,?,?,?,?)')
    .run('usr_t', 'فهد', 'f@naf.sa', 'h', 'marketing_manager');
  return db;
}

let db: any;
let app: Hono<any>;

beforeEach(() => {
  db = buildDb();
  app = new Hono();
  app.use('*', async (c, next) => { c.set('sub', 'usr_t'); await next(); });
  app.route('/newsletters', newsletterRoutes);
});

const env = () => ({ DB: d1(db), APP_NAME: 'ناف' } as any);

async function call(method: string, path: string, body?: unknown) {
  const res = await app.request(
    `http://localhost${path}`,
    {
      method,
      headers: body ? { 'content-type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    },
    env(),
  );
  const text = await res.text();
  let json: any = null;
  try { json = JSON.parse(text); } catch { /* ردٌّ غير JSON — تصدير مثلاً */ }
  return { status: res.status, json, text, res };
}

/* تباين ألوان النشرة — CLAUDE.md §1 الحالة الثانية، naf-terms.md «سمة النشرة».
   الحفظ يرفض الزوج الذي تغيّر أحد لونيه وقلّ تباينه عن 4.5:1، والإرسال
   يرفض أيّ زوجٍ فاشل، والقيم الافتراضية القديمة تُعدّ غير مختارة. */

const FSI = '\u2068';
const PDI = '\u2069';

async function fresh(): Promise<string> {
  return (await call('POST', '/newsletters/from-template', { title: 'تباين' })).json.id;
}

describe('تباين ألوان النشرة عند الحفظ', () => {
  it('لون المتن الباهت على سطح البطاقة يُرفض برسالة السجلّ وحقله', async () => {
    const id = await fresh();
    const r = await call('PATCH', `/newsletters/${id}`, { theme_json: JSON.stringify({ text: '#CCCCCC' }) });
    expect(r.status).toBe(400);
    expect(r.json.error).toBe('تباين لون المتن مع سطح البطاقة أقلّ من الحدّ المقبول. اختر لوناً أفتح أو أغمق.');
    expect(r.json.field).toBe('text');
  });

  it('خلفية صفحة متوسطة يُقرأ عليها الرابط ولا يُقرأ نصّ التذييل الثابت', async () => {
    const id = await fresh();
    const r = await call('PATCH', `/newsletters/${id}`, {
      theme_json: JSON.stringify({ pageBackground: '#B0B0B0' }),
    });
    expect(r.status).toBe(400);
    expect(r.json.error).toBe('تباين نص التذييل مع خلفية الصفحة أقلّ من الحدّ المقبول. اختر لوناً أفتح.');
    expect(r.json.field).toBe('pageBackground');
  });

  it('لون كتلة ضعيف يُرفض باسم الكتلة ورقمها معزولاً', async () => {
    const id = await fresh();
    const r = await call('PATCH', `/newsletters/${id}`, {
      blocks_json: JSON.stringify([
        { type: 'heading', text: 'ع', level: 2 },
        { type: 'text', text: 'ن', style: { color: '#BBBBBB' } },
      ]),
    });
    expect(r.status).toBe(400);
    expect(r.json.error).toBe(`الكتلة ${FSI}2${PDI}: تباين لون النصّ مع سطح البطاقة أقلّ من الحدّ المقبول. اختر لوناً أفتح أو أغمق.`);
    expect(r.json.block).toBe(2);
  });

  it('لون كلمة على خلفية كتلتها، والمتن على التظليل', async () => {
    const id = await fresh();
    const word = await call('PATCH', `/newsletters/${id}`, {
      blocks_json: JSON.stringify([{ type: 'text', text: 'نصّ {c:#F0F0F0|باهت}' }]),
    });
    expect(word.status).toBe(400);
    expect(word.json.error).toContain('تباين لون النصّ مع سطح البطاقة');
    const mark = await call('PATCH', `/newsletters/${id}`, {
      blocks_json: JSON.stringify([{ type: 'text', text: 'نصّ {h:#1B1E24|مظلّل}' }]),
    });
    expect(mark.status).toBe(400);
    expect(mark.json.error).toContain('تباين لون المتن مع التظليل');
  });

  it('زرّ بلون نصٍّ يُقرأ على لون الزر يُقبل', async () => {
    const id = await fresh();
    const r = await call('PATCH', `/newsletters/${id}`, {
      theme_json: JSON.stringify({ buttonBackground: '#0B5D3B', buttonText: '#FFFFFF' }),
      blocks_json: JSON.stringify([{ type: 'button', text: 'اقرأ', url: 'https://naf.sa' }]),
    });
    expect(r.status).toBe(200);
  });

  it('النشرة القديمة تُعفى حتى يتغيّر لون، والإرسال يفحص الكلّ', async () => {
    const id = await fresh();
    // نشرةٌ قديمة خُزّنت قبل الفحص بزوجٍ فاشل
    db.prepare('UPDATE newsletters SET theme_json = ? WHERE id = ?')
      .run(JSON.stringify({ text: '#CCCCCC' }), id);
    // تعديل العنوان والنصّ لا يُرفض
    const title = await call('PATCH', `/newsletters/${id}`, { title: 'عنوانٌ جديد' });
    expect(title.status).toBe(200);
    const same = await call('PATCH', `/newsletters/${id}`, {
      theme_json: JSON.stringify({ text: '#CCCCCC' }),
      blocks_json: JSON.stringify([{ type: 'text', text: 'نصٌّ معدَّل' }]),
    });
    expect(same.status).toBe(200);
    // والإرسال يُرفض بالرسالة نفسها قبل أن يُنشأ صفّ في الطابور
    await expect(queueNewsletter(env(), id)).rejects.toThrow(
      'تباين لون المتن مع سطح البطاقة أقلّ من الحدّ المقبول. اختر لوناً أفتح أو أغمق.',
    );
  });
});

describe('القيم الافتراضية القديمة غير مختارة', () => {
  const legacy = JSON.stringify({
    pageBackground: '#E8EBED', cardBackground: '#FFFFFF', text: '#333333', heading: '#333333',
    link: '#937133', buttonBackground: '#937133', buttonText: '#FFFFFF', border: '#D9D9D9',
    width: 'normal', radius: 'md', size: 'md',
  });

  it('تأخذ القيم المكتوبة الحالية في الخادم والمعاينة، ولا تُعدّ سمةً مخصّصة', () => {
    for (const parse of [serverParseTheme, webParseTheme]) {
      const t = parse(legacy);
      expect(t.link).toBe(EMAIL.primary);
      expect(t.text).toBe(EMAIL.foreground);
      expect(t.pageBackground).toBe(EMAIL.background);
    }
    expect(isCustomTheme(serverParseTheme(legacy))).toBe(false);
  });

  it('ما سواها اختيارٌ حقيقي ويبقى', () => {
    for (const parse of [serverParseTheme, webParseTheme]) {
      expect(parse(JSON.stringify({ link: '#0B5D3B' })).link).toBe('#0B5D3B');
    }
  });
});

describe('صفحة الأرشيف فاتحة دائماً', () => {
  it('الوضع الداكن في ورقة الصفحات العامة لا يبلغ جذراً عليه .naf-light', () => {
    const css = readFileSync(join(import.meta.dirname, '..', 'web', 'public', 'naf-public.css'), 'utf8');
    expect(css).toContain(':root:not(.naf-light){');
    expect(css).not.toMatch(/prefers-color-scheme: dark\)\s*\{\s*:root\{/);
  });
});

describe('مرآة الواجهة تطابق الخادم في أزواج السمة', () => {
  it('الحقل والرسالة نفساهما لكل سمة', () => {
    const themes = [
      {}, { text: '#CCCCCC' }, { pageBackground: '#B0B0B0' }, { pageBackground: '#111111' },
      { buttonBackground: '#EEEEEE' }, { cardBackground: '#101010', text: '#F5F5F5' }, { link: '#9FC6FF' },
    ];
    for (const raw of themes) {
      const server = themePairs(serverParseTheme(JSON.stringify(raw))).filter(fails)
        .map((p) => ({ field: p.field, message: p.message }));
      const web = themeContrastIssues(webParseTheme(JSON.stringify(raw)));
      expect(web).toEqual(server);
    }
  });
});
