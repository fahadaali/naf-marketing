// طلبات المنصة إلى المركز — docs/naf-rail.md وdocs/naf-appearance.md.
//
// يُحرس هنا ما لا يظهر في الواجهة: أن الطلب من الخادم بترويسة Basic من
// معرّف المنصة وسرّها، وأن القارئ هو من تحقّق منه الحارس لا ما يرسله
// المتصفّح، وأن المنصة لا تكتب غير `theme`، وأن فشل المركز لا يُعوَّض بقائمة.

import { describe, it, expect, vi, afterEach } from 'vitest';
import { Hono } from 'hono';
import { hubRoutes } from '../src/routes/hub';

const ENV = {
  AUTH_ISSUER: 'https://hub.example/',
  PLATFORM_ID: 'naf-marketing',
  AUTH_CLIENT_SECRET: 's3cret',
} as any;

function app(sub: string | undefined = 'user-1') {
  const a = new Hono<any>();
  a.use('*', async (c, next) => {
    if (sub) c.set('sub', sub);
    await next();
  });
  a.route('/api/hub', hubRoutes);
  return a;
}

afterEach(() => vi.unstubAllGlobals());

describe('طلبات المركز', () => {
  it('الشريط: GET /api/rail?sub= بترويسة Basic(platformId:secret)', async () => {
    const fetchMock = vi.fn(async () => Response.json({ platforms: [{ id: 'naf-marketing', name: 'التسويق', href: 'https://hub.example/go/naf-marketing' }] }));
    vi.stubGlobal('fetch', fetchMock);
    const res = await app().request('/api/hub/rail', {}, ENV);
    expect(res.status).toBe(200);
    expect((await res.json()).platforms).toHaveLength(1);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://hub.example/api/rail?sub=user-1');
    expect((init.headers as Record<string, string>).Authorization).toBe(`Basic ${btoa('naf-marketing:s3cret')}`);
  });

  it('الشريط عند فشل المركز قائمةٌ فارغة — لا قائمة مخترعة', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{"error":"access_denied"}', { status: 403 })));
    const res = await app().request('/api/hub/rail', {}, ENV);
    expect(await res.json()).toEqual({ platforms: [] });
  });

  it('بلا مركز مضبوط لا طلب يخرج', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const res = await app().request('/api/hub/rail', {}, {} as any);
    expect(await res.json()).toEqual({ platforms: [] });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('كتابة المظهر: الوضع وحده، والقارئ من الحارس لا من الجسم', async () => {
    const fetchMock = vi.fn(async () => Response.json({ ok: true }));
    vi.stubGlobal('fetch', fetchMock);
    const res = await app('user-1').request(
      '/api/hub/appearance',
      { method: 'PUT', body: JSON.stringify({ sub: 'someone-else', theme: 'dark', glass: 'light' }) },
      ENV,
    );
    expect(res.status).toBe(200);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://hub.example/api/appearance');
    expect(init.method).toBe('PUT');
    expect(JSON.parse(String(init.body))).toEqual({ sub: 'user-1', theme: 'dark' });
  });

  it('وضعٌ غير معروف يُردّ قبل أن يبلغ المركز', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const res = await app().request('/api/hub/appearance', { method: 'PUT', body: '{"theme":"sepia"}' }, ENV);
    expect(res.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('قراءة المظهر: GET /api/appearance?sub=', async () => {
    const record = { theme: 'light', glass: 'medium', backdrop: 'mint', motion: true };
    // المركز يردّ السجلّ داخل غلاف { appearance } — docs/naf-appearance.md.
    const fetchMock = vi.fn(async () => Response.json({ appearance: record }));
    vi.stubGlobal('fetch', fetchMock);
    const res = await app().request('/api/hub/appearance', {}, ENV);
    expect(await res.json()).toEqual({ appearance: record });
    expect((fetchMock.mock.calls[0] as unknown as [string])[0]).toBe('https://hub.example/api/appearance?sub=user-1');
  });
});
