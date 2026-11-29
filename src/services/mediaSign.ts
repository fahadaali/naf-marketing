/**
 * ===== روابط صور البريد =====
 *
 * صور النشرة كانت تخرج في البريد على `/api/media/:id`، وهو مسارٌ محروس
 * بالجلسة. والمعاينة داخل المنصّة تعرضها لأن متصفّح العضو يحمل جلسته —
 * أما Gmail وOutlook فيجلبانها بلا جلسة، فيردّ الحارس ويسقط كل صورة.
 *
 * والمسار العام `/api/public-media/:id` لا يخدم إلا ما أُرسل أو نُشر،
 * ورسالة الاختبار تُرسَل والنشرة مسودّة. فالحلّ رابطٌ موقَّع: بصمة
 * HMAC على معرّف الوسيط، لا يصنعها إلا الخادم. من وصله البريد يرى صوره،
 * ومن خمّن معرّفاً بلا بصمة لا يرى شيئاً.
 *
 * والمفتاح يُولَّد مرّةً ويُحفظ في الإعدادات تحت البادئة المحجوزة
 * `secret:` — فلا يخرج من مسار القراءة، ولا يحتاج أحدٌ ضبط سرٍّ جديد.
 * ولا يُدوَّر: تدويره يُسقط صور كل بريدٍ أُرسل قبله.
 */
import type { Env } from '../types';

const KEY_NAME = 'secret:email_media_signing';

function hex(bytes: ArrayBuffer | Uint8Array): string {
  return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function signingKey(env: Env): Promise<string> {
  const row = await env.DB.prepare('SELECT value FROM settings WHERE key = ?')
    .bind(KEY_NAME).first<{ value: string }>();
  if (row?.value) return row.value;
  // INSERT OR IGNORE ثم قراءة: لو تسابق طلبان فاز الأول وقرأ الثاني قيمته
  await env.DB.prepare('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)')
    .bind(KEY_NAME, hex(crypto.getRandomValues(new Uint8Array(32)))).run();
  const again = await env.DB.prepare('SELECT value FROM settings WHERE key = ?')
    .bind(KEY_NAME).first<{ value: string }>();
  return again!.value;
}

async function hmac(secret: string, msg: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'],
  );
  return hex(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`media:${msg}`))).slice(0, 32);
}

export async function signMediaId(env: Env, id: string): Promise<string> {
  return hmac(await signingKey(env), id);
}

/** مقارنة ثابتة الزمن — لا تكشف البصمة حرفاً حرفاً بزمن الرد. */
export async function verifyMediaSig(env: Env, id: string, sig: string | undefined): Promise<boolean> {
  if (!sig) return false;
  const expected = await signMediaId(env, id);
  if (sig.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < sig.length; i++) diff |= sig.charCodeAt(i) ^ expected.charCodeAt(i);
  return diff === 0;
}

/**
 * يحوّل كل رابط `{base}/api/media/{id}` في HTML البريد إلى رابطٍ عام موقَّع.
 * يُنادى على HTML الرسالة بعد التصيير، فيلتقط الصور والغلاف والوسائط معاً.
 */
export async function signEmailMedia(env: Env, html: string, base: string): Promise<string> {
  const prefix = `${base}/api/media/`;
  const esc = prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const ids = new Set<string>();
  for (const m of html.matchAll(new RegExp(`${esc}([A-Za-z0-9_-]+)`, 'g'))) ids.add(m[1]);
  if (!ids.size) return html;
  const sigs = new Map<string, string>();
  for (const id of ids) sigs.set(id, await signMediaId(env, id));
  return html.replace(
    new RegExp(`${esc}([A-Za-z0-9_-]+)`, 'g'),
    (_m, id: string) => `${base}/api/public-media/${id}?s=${sigs.get(id)}`,
  );
}
