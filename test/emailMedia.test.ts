import { describe, it, expect } from 'vitest';
import { signEmailMedia, verifyMediaSig } from '../src/services/mediaSign';

// قاعدة بيانات وهمية تكفي جدول الإعدادات
function fakeEnv() {
  const settings = new Map<string, string>();
  const DB = {
    prepare(sql: string) {
      let args: unknown[] = [];
      const stmt = {
        bind(...a: unknown[]) { args = a; return stmt; },
        async first() {
          const v = settings.get(String(args[0]));
          return v === undefined ? null : { value: v };
        },
        async run() {
          if (/INSERT OR IGNORE/.test(sql) && !settings.has(String(args[0]))) settings.set(String(args[0]), String(args[1]));
          return {};
        },
      };
      return stmt;
    },
  };
  return { env: { DB } as any, settings };
}

describe('روابط صور البريد', () => {
  const base = 'https://app.example.com';

  it('تُحوَّل روابط المسار المحروس إلى المسار العام بتوقيع', async () => {
    const { env } = fakeEnv();
    const html = `<img src="${base}/api/media/media_abc123"><img src="${base}/api/media/media_abc123">`;
    const out = await signEmailMedia(env, html, base);
    expect(out).not.toContain('/api/media/');
    const m = out.match(/\/api\/public-media\/media_abc123\?s=([0-9a-f]{32})/);
    expect(m).not.toBeNull();
    expect(await verifyMediaSig(env, 'media_abc123', m![1])).toBe(true);
  });

  it('البصمة لا تصلح لوسيطٍ آخر، ولا يُقبل رابطٌ بلا بصمة', async () => {
    const { env } = fakeEnv();
    const out = await signEmailMedia(env, `<img src="${base}/api/media/media_a">`, base);
    const sig = out.match(/\?s=([0-9a-f]+)/)![1];
    expect(await verifyMediaSig(env, 'media_b', sig)).toBe(false);
    expect(await verifyMediaSig(env, 'media_a', undefined)).toBe(false);
    expect(await verifyMediaSig(env, 'media_a', 'x'.repeat(32))).toBe(false);
  });

  it('المفتاح يُحفظ تحت البادئة المحجوزة ويبقى ثابتاً', async () => {
    const { env, settings } = fakeEnv();
    const a = await signEmailMedia(env, `<img src="${base}/api/media/m1">`, base);
    const b = await signEmailMedia(env, `<img src="${base}/api/media/m1">`, base);
    expect(a).toBe(b);
    expect([...settings.keys()]).toEqual(['secret:email_media_signing']);
  });

  it('روابط خارجية لا تُمسّ', async () => {
    const { env } = fakeEnv();
    const html = '<img src="https://cdn.other.com/x.png">';
    expect(await signEmailMedia(env, html, base)).toBe(html);
  });
});

import { emailOrigin } from '../src/services/newsletter';

describe('نطاق روابط البريد', () => {
  it('APP_ORIGIN أولاً — الكرون يرسل بلا طلب', () => {
    expect(emailOrigin({ APP_ORIGIN: 'https://marketing.example.sa/' } as any)).toBe('https://marketing.example.sa');
    expect(emailOrigin({ APP_ORIGIN: 'https://marketing.example.sa' } as any, 'https://other.sa/x')).toBe('https://marketing.example.sa');
  });
  it('ثم أصل الطلب، ولا يسقط إلى نطاقٍ مخترع', () => {
    expect(emailOrigin({} as any, 'https://marketing.example.sa/api/x')).toBe('https://marketing.example.sa');
    expect(() => emailOrigin({} as any)).toThrow();
  });
});
