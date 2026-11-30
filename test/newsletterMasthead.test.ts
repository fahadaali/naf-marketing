// اسم السلسلة في رأس النشرة: لكل نشرةٍ اسمها، وفارغُه «نشرات ناف القانونية».

import { describe, it, expect, beforeEach } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';

const { DatabaseSync } = createRequire(import.meta.url)('node:sqlite') as {
  DatabaseSync: new (path: string) => any;
};

import { buildTestEmail } from '../src/services/newsletterSend';

const MIGRATIONS = join(import.meta.dirname, '..', 'migrations');

function d1(db: any) {
  const stmt = (sql: string, binds: unknown[] = []): any => ({
    sql, binds,
    bind: (...args: unknown[]) => stmt(sql, args),
    all: async () => ({ results: db.prepare(sql).all(...binds) }),
    first: async () => db.prepare(sql).get(...binds) ?? null,
    run: async () => ({ meta: { changes: db.prepare(sql).run(...binds).changes } }),
  });
  return { prepare: (sql: string) => stmt(sql), batch: async () => [] };
}

let db: any;
let env: any;

beforeEach(() => {
  db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = OFF');
  for (const f of readdirSync(MIGRATIONS).filter((f) => /^0\d+.*\.sql$/.test(f)).sort()) {
    db.exec(readFileSync(join(MIGRATIONS, f), 'utf8'));
  }
  db.prepare("INSERT INTO users (id,name,email,password_hash,role_name,is_active) VALUES ('u','فهد','f@naf.sa','h','general_manager',1)").run();
  db.prepare("INSERT INTO newsletters (id, title, slug, subject, blocks_json, author_id) VALUES ('n1', 'العدد', 'issue', 'العدد', '[]', 'u')").run();
  env = { DB: d1(db), APP_NAME: 'منصة ناف للتسويق' };
});

const header = (html: string) => html.match(/border-bottom[^>]*>\s*<span[^>]*>([^<]*)<\/span>/)?.[1];

describe('اسم السلسلة', () => {
  it('فارغاً: الرأس الاسم الافتراضي لا اسم المنصة', async () => {
    const { html } = await buildTestEmail(env, 'n1', 'https://m.example.com/x');
    expect(header(html)).toBe('نشرات ناف القانونية');
  });

  it('مكتوباً: الرأس اسم السلسلة، والتذييل باقٍ على اسم المنصة', async () => {
    db.prepare("UPDATE newsletters SET masthead = 'ملخص ناف الشهري' WHERE id = 'n1'").run();
    const { html } = await buildTestEmail(env, 'n1', 'https://m.example.com/x');
    expect(header(html)).toBe('ملخص ناف الشهري');
    expect(html).toContain('لاشتراكك في نشرة منصة ناف للتسويق');
  });

  it('الرأس محاذاته يمين صريحة — عملاء البريد يُسقطون dir من html', async () => {
    const { html } = await buildTestEmail(env, 'n1', 'https://m.example.com/x');
    expect(html).toMatch(/<td dir="rtl" align="right" style="[^"]*text-align:right"/);
  });
});
