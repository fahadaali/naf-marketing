// «تعديل الصلاحيات» وحدها تفتح شاشة الإعدادات ولا ترى فيها إلا قسم الصلاحيات
// (قرار المالك: كل صلاحية تعمل وحدها كما يوحي اسمها). والخادم يتحقّق بنفسه:
// واجهة الصلاحيات تقبلها وحدها، وما عداها من واجهات الشاشة يرفضها.

import { describe, it, expect, beforeEach } from 'vitest';
import { Hono } from 'hono';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { canOpenSettings, settingsTabs, usersTabSections, SETTINGS_PERMISSIONS } from '../web/src/settingsAccess';
import { permissionRoutes } from '../src/routes/permissions';
import { userRoutes } from '../src/routes/users';
import { settingsRoutes } from '../src/routes/settings';
import { rssRoutes } from '../src/routes/rss';

const { DatabaseSync } = createRequire(import.meta.url)('node:sqlite') as {
  DatabaseSync: new (path: string) => any;
};
const ROOT = join(import.meta.dirname, '..');

const only = (...granted: string[]) => (p: string) => granted.includes(p);

describe('شاشة الإعدادات — ما يراه كلٌّ بصلاحيته', () => {
  it('«تعديل الصلاحيات» وحدها تفتح الشاشة بتبويبٍ واحد فيه قسم الصلاحيات وحده', () => {
    const can = only('permissions.manage');
    expect(canOpenSettings(can)).toBe(true);
    expect(settingsTabs(can).map((t) => t.id)).toEqual(['users']);
    expect(usersTabSections(can)).toEqual({ users: false, permissions: true });
  });

  it('«إدارة المستخدمين» وحدها: قسم المستخدمين وحده، ولا تبويبات الإعدادات', () => {
    const can = only('users.manage');
    expect(settingsTabs(can).map((t) => t.id)).toEqual(['users']);
    expect(usersTabSections(can)).toEqual({ users: true, permissions: false });
  });

  it('بلا أيٍّ من الثلاث لا تُفتح الشاشة', () => {
    expect(canOpenSettings(only('posts.view', 'analytics.view'))).toBe(false);
  });

  it('المسار وخانة الشريط وبند «النظام» يقرؤون من موضعٍ واحد', () => {
    const app = readFileSync(join(ROOT, 'web/src/App.tsx'), 'utf8');
    const layout = readFileSync(join(ROOT, 'web/src/components/Layout.tsx'), 'utf8');
    expect(app).toContain('permission={[...SETTINGS_PERMISSIONS]}');
    expect(layout).toContain('canOpenSettings(can)');
    expect([...SETTINGS_PERMISSIONS]).toContain('permissions.manage');
  });
});

/* ===== الخادم ===== */

function d1(db: any) {
  const norm = (a: unknown) => (a === undefined ? null : typeof a === 'boolean' ? (a ? 1 : 0) : a as any);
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
    async batch(statements: any[]) { for (const s of statements) await s.run(); return []; },
  };
}

let db: any;

beforeEach(() => {
  db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = OFF');
  const dir = join(ROOT, 'migrations');
  for (const f of readdirSync(dir).filter((f) => /^0\d+.*\.sql$/.test(f)).sort()) {
    db.exec(readFileSync(join(dir, f), 'utf8'));
  }
  db.prepare('INSERT INTO users (id,name,email,password_hash,role_name,is_active) VALUES (?,?,?,?,?,1)')
    .run('usr_p', 'مسؤول الصلاحيات', 'p@naf.sa', 'h', 'writer');
  // دورٌ يملك «تعديل الصلاحيات» وحدها من صلاحيات الشاشة الثلاث
  db.prepare("UPDATE roles_permissions SET allowed = CASE permission_key WHEN 'permissions.manage' THEN 1 ELSE 0 END WHERE role_name = 'writer' AND permission_key IN ('permissions.manage','users.manage','settings.manage')").run();
});

async function call(method: string, path: string, body?: unknown) {
  const app = new Hono();
  app.use('*', async (c, next) => { c.set('sub' as never, 'usr_p' as never); await next(); });
  app.route('/permissions', permissionRoutes);
  app.route('/users', userRoutes);
  app.route('/settings', settingsRoutes);
  app.route('/rss', rssRoutes);
  const res = await app.request(
    `http://localhost${path}`,
    { method, headers: body ? { 'content-type': 'application/json' } : undefined, body: body ? JSON.stringify(body) : undefined },
    { DB: d1(db), APP_NAME: 'ناف' } as any,
    { waitUntil: (p: Promise<unknown>) => p, passThroughOnException: () => {} } as any,
  );
  return res.status;
}

describe('الخادم — «تعديل الصلاحيات» وحدها', () => {
  it('تقرأ مصفوفة الصلاحيات وتعدّلها', async () => {
    expect(await call('GET', '/permissions')).toBe(200);
    expect(await call('PATCH', '/permissions', { role_name: 'marketing_manager', permission_key: 'audit.view', allowed: true })).toBe(200);
  });

  it('ولا تبلغ واجهات بقية التبويبات', async () => {
    expect(await call('GET', '/users')).toBe(403);
    expect(await call('PATCH', '/users/usr_p', { role_name: 'general_manager' })).toBe(403);
    expect(await call('PUT', '/settings', { enabled_platforms: ['x'] })).toBe(403);
    expect(await call('POST', '/rss/feeds', { url: 'https://example.com/feed', title: 'x' })).toBe(403);
  });
});
