/* مسار المشتركين على قاعدة SQLite حقيقية — بأداة newsletterRoutes.test.ts نفسها. */

import { describe, it, expect, beforeEach } from 'vitest';
import { Hono } from 'hono';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { subscriberRoutes } from '../src/routes/subscribers';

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
  app.route('/subscribers', subscriberRoutes);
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

/* الإضافة اليدوية لا تحدّث صفّاً قائماً بصمت، ولا تُعيد من ألغى اشتراكه —
   naf-terms.md (سجلّ v2.47.0). */
describe('إضافة مشترك يدوياً', () => {
  it('بريدٌ جديد يُضاف نشطاً', async () => {
    const r = await call('POST', '/subscribers', { email: 'new@naf.sa', name: 'سارة' });
    expect(r.status).toBe(200);
    expect(db.prepare('SELECT status FROM subscribers WHERE email = ?').get('new@naf.sa').status).toBe('active');
  });

  it('بريدٌ قائم يُرفض بـ«هذا البريد مضاف مسبقاً» ولا يتغيّر اسمه', async () => {
    await call('POST', '/subscribers', { email: 'a@naf.sa', name: 'الأول' });
    const r = await call('POST', '/subscribers', { email: 'A@naf.sa', name: 'الثاني' });
    expect(r.status).toBe(409);
    expect(r.json.error).toBe('هذا البريد مضاف مسبقاً');
    expect(db.prepare('SELECT name FROM subscribers WHERE email = ?').get('a@naf.sa').name).toBe('الأول');
  });

  it('بريدٌ ألغى اشتراكه لا يعود بإضافةٍ يدوية', async () => {
    await call('POST', '/subscribers', { email: 'u@naf.sa' });
    db.prepare("UPDATE subscribers SET status = 'unsubscribed', unsubscribed_at = '2026-12-01T00:00:00Z' WHERE email = ?").run('u@naf.sa');
    const r = await call('POST', '/subscribers', { email: 'u@naf.sa' });
    expect(r.status).toBe(409);
    expect(r.json.error).toBe('ألغى هذا البريد اشتراكه، ولا يعود إلا باشتراكه بنفسه');
    const row = db.prepare('SELECT status, unsubscribed_at FROM subscribers WHERE email = ?').get('u@naf.sa');
    expect(row.status).toBe('unsubscribed');
    expect(row.unsubscribed_at).toBe('2026-12-01T00:00:00Z');
  });
});
