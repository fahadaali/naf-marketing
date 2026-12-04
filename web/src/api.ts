import type { BadgeProps } from './naf/ui/badge';
import { formatDate, formatTime } from './lib/format';

/** متغيّرات Badge من السجلّ — قيم خرائط الحالات تُكتب بها مباشرة. */
export type BadgeVariant = NonNullable<BadgeProps['variant']>;
// عميل API موحّد — كل النداءات تمر عبر Workers (لا مفاتيح في المتصفح).

/* ═══ الفرعان اللذان بدونهما تُعطَّل اللوحة صامتةً ═══

   الوسيط يفرّق بين تصفّحٍ ونداءٍ برمجي بطبيعة الطلب، فنداء `fetch` يأخذ
   ٤٠١ ومعه عنوان الباب، أو ٤٠٣ ومعه مسار الرفض — لا تحويلة يتبعها.

   وهذا يقع كثيراً لا نادراً: الرمز يعيش خمس عشرة دقيقة، ولوحةٌ مفتوحة
   أطول من ذلك تبلغ ٤٠١ في كل مرة. وبلا معالجتهما يقرأ المستخدم خطأ شبكة
   مبهماً عند انتهاء الرمز، و**شاشة خاوية بلا سبب** عند سحب وصوله. */

function withCurrentNext(login: string): string {
  // الوسيط يبني `next` من مسار الطلب، وهو مسار برمجي تحت `/api`. والمتصفّح
  // وحده يعرف موضعه الحقيقي، فبدونه تعود بعد الدخول إلى ردّ JSON خام.
  // ومسار الرفض يُستثنى وإلا دارت الحلقة: يدخل، فيُردّ إلى /denied، فيدخل.
  try {
    const url = new URL(login, window.location.origin);
    if (window.location.pathname === '/denied') url.searchParams.delete('next');
    else url.searchParams.set('next', window.location.pathname + window.location.search);
    return url.toString();
  } catch {
    return login;
  }
}

function handleUnauthorized(res: Response, data: any): boolean {
  if (res.status !== 401) return false;
  if (data && data.login) {
    window.location.href = withCurrentNext(data.login);
    return true;
  }
  return false;
}

function handleDenied(res: Response, data: any): boolean {
  if (res.status === 403 && data && data.denied) {
    window.location.href = data.denied;
    return true;
  }
  return false;
}

async function request<T = any>(path: string, options: RequestInit = {}): Promise<T> {
  const res = await fetch(`/api${path}`, {
    credentials: 'same-origin',
    headers: options.body && !(options.body instanceof FormData)
      ? { 'content-type': 'application/json', ...(options.headers || {}) }
      : options.headers,
    ...options,
  });
  const text = await res.text();
  // الردّ قد لا يكون JSON — صفحةُ خطأ من الحافة مثلاً. وسقوطُ التحليل هنا
  // يُقرأ خطأً في البيانات وهو خطأ في الطبقة التي تحتها.
  let data: any = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = {};
  }

  if (handleUnauthorized(res, data) || handleDenied(res, data)) {
    // التحويل جارٍ — لا تُكمل ولا تُظهر خطأً. وعدٌ لا يُحلّ أبداً يوقف
    // سلسلة النداء حيث هي، فلا تومض رسالة خطأ قبل أن تغادر الصفحة.
    return new Promise<T>(() => {});
  }

  if (!res.ok) throw new Error(data.error || `خطأ (${res.status})`);
  return data as T;
}

export const api = {
  get: <T = any>(p: string) => request<T>(p),
  post: <T = any>(p: string, body?: unknown) =>
    request<T>(p, { method: 'POST', body: body ? JSON.stringify(body) : undefined }),
  patch: <T = any>(p: string, body?: unknown) =>
    request<T>(p, { method: 'PATCH', body: body ? JSON.stringify(body) : undefined }),
  put: <T = any>(p: string, body?: unknown) =>
    request<T>(p, { method: 'PUT', body: body ? JSON.stringify(body) : undefined }),
  del: <T = any>(p: string) => request<T>(p, { method: 'DELETE' }),
  upload: <T = any>(p: string, form: FormData) => request<T>(p, { method: 'POST', body: form }),
};

// ===== ثوابت العرض =====
export const STATUS_LABELS: Record<string, string> = {
  idea: 'فكرة',
  draft: 'مسودة',
  pending_marketing: 'بانتظار المراجعة',
  pending_gm: 'بانتظار الاعتماد',
  approved: 'معتمد',
  scheduled: 'مجدول',
  late: 'متأخر',
  partial: 'منشور جزئياً',
  published: 'منشور',
  archived: 'مؤرشف',
  rejected: 'مرفوض',
};

/* مصدر المحتوى — كان خريطةً محلّية في PostsList، ولوحةُ المحتوى المشتركة
   تحتاجه فصار هنا مع بقيّة مفردات المحتوى. والنوع (نص/صورة/فيديو) حلّ محلّه
   في الشاشات «الشكل» أدناه؛ ويبقى في الخادم تصنيفاً تُجمع به المؤشرات. */
export const SOURCE_LABELS: Record<string, string> = {
  manual: 'يدوي',
  ai: 'ذكاء اصطناعي',
  rss: 'خبر RSS',
};

/* أشكال المحتوى — naf-terms «أشكال المحتوى». الشكل ما يُنتَج، ولكلٍّ نوعٌ من
   الثلاثة يقابله في الخادم (`FORMAT_TYPE` في src/services/planning.ts) فلا
   تتغيّر المؤشرات. والمفاتيح نفسها هناك — يحرسها اختبار. */
export const FORMAT_LABELS: Record<string, string> = {
  text: 'منشور نصي',
  image: 'صورة',
  carousel: 'كاروسيل',
  infographic: 'إنفوجرافيك',
  video: 'فيديو',
  short_video: 'فيديو قصير',
  story: 'قصة',
  article: 'مقال',
};

/** متغيّر Badge لكل حالة — naf-icons.md «الحالات». */
export const STATUS_BADGE: Record<string, BadgeVariant> = {
  idea: 'default',
  draft: 'default',
  pending_marketing: 'warning',
  pending_gm: 'warning',
  approved: 'success',
  scheduled: 'info',
  late: 'destructive',
  partial: 'info',
  published: 'success',
  archived: 'default',
  rejected: 'destructive',
};

/**
 * «فكرة»: مسودةٌ لم يُكتب نصّها بعد — حالةُ عرضٍ مشتقّة كـ«متأخر» لا عمودٌ في
 * القاعدة. والخادم يطبّع النصّ الفارغ إلى '' عند كل كتابة، فالفراغ هنا قطعيّ.
 * وما لا يحمل `body` من الردود لا يُحكم عليه فكرةً.
 */
export function isIdea(post: { status: string; body?: string | null }): boolean {
  return post.status === 'draft' && post.body === '';
}

/** رسالة الخادم نفسها حين تُرسَل فكرةٌ بلا نصّ — naf-terms §٤ «الأخطاء». */
export const IDEA_NO_TEXT = 'لا نصّ لهذه الفكرة بعد. اكتب المحتوى ثم أرسله للمراجعة.';

// الحالة المعروضة: المسودة بلا نصّ «فكرة»، والمجدول الذي فات موعده دون نشر يدوي «متأخر».
export function displayStatus(post: {
  status: string;
  pending_at?: string | null;
  body?: string | null;
  published_count?: number | null;
}): string {
  if (isIdea(post)) return 'idea';
  if (post.status === 'scheduled' && post.pending_at && new Date(post.pending_at).getTime() < Date.now()) {
    return 'late';
  }
  // مجدولٌ نُشر على بعض منصاته: جُدوِل على منصةٍ أخرى بعد نشره
  if (post.status === 'scheduled' && Number(post.published_count) > 0) return 'partial';
  return post.status;
}

export const ROLE_LABELS: Record<string, string> = {
  writer: 'كاتب محتوى',
  marketing_manager: 'مدير تسويق',
  general_manager: 'مدير عام',
};

// تنسيق الوقت بتوقيت الرياض
export function formatRiyadh(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  // إزاحة إلى توقيت الرياض (‏+3 ثابت بلا توقيت صيفي) ثم التنسيق بدوال naf-format
  const riyadh = new Date(d.getTime() + (180 + d.getTimezoneOffset()) * 60_000);
  // عزل اتجاهي (FSI…PDI) وإلا انقلب ترتيب التاريخ والوقت داخل النص العربي
  return `\u2068${formatDate(riyadh)} ${formatTime(riyadh)}\u2069`;
}
