/* ============================================================
   مرآة قيم قالب البريد وسمته — نسخة طبق الأصل من
   `src/services/emailTheme.ts` و`src/services/blockStyle.ts`.

   لا يمكن استيراد ملفات الخادم هنا (حزمتان منفصلتان)، فالنسخ مقصود
   وموضعه واحد — كما كان `EMAIL_PREVIEW` في `Newsletters.tsx` قبل أن
   يحتاج المحرر إلى اللوحة كاملةً. أي تغيير هناك يُنقل هنا، وإلا كذبت
   المعاينة ومنتقي الألوان على ما يصل المشترك.

   استثناء قوالب البريد — CLAUDE.md §1.
   ============================================================ */

export const EMAIL = {
  primary: '#222F3F',
  primaryForeground: '#FFFFFF',
  primarySoft: '#DBDDE1',
  primaryStrong: '#222F3F',
  background: '#E4E6E9',
  card: '#FDFDFE',
  foreground: '#1B1E24',
  mutedForeground: '#5F636A',
  border: '#D2D4D7',
  muted: '#EFF0F2',
  info: '#1B7DB4',
  infoStrong: '#006EA4',
  infoSoft: '#DFEBF4',
  warning: '#A76900',
  warningStrong: '#975A00',
  warningSoft: '#F1E8DC',
  radius: '20px',
  fontStack: "'IBM Plex Sans Arabic', Tahoma, Arial, sans-serif",
  // كتلة الكود وحدها. تُصيَّر في الخادم فتصل الخطُّ ضمن HTML المعاينة،
  // لكن المرآة تُنسخ كاملةً لا مقتطعةً: نقصُ مفتاحٍ اليوم لا أثر له،
  // وغداً يقرؤه من يبني معاينةً محليةً فلا يجده.
  monoStack: "'IBM Plex Mono', Consolas, monospace",
} as const;

export type Align = 'start' | 'center' | 'end';
export type SizeStep = 'sm' | 'md' | 'lg' | 'xl';
export type RadiusStep = 'none' | 'sm' | 'md' | 'full';
export type Weight = 400 | 500 | 600 | 700;

export type BlockStyle = {
  color?: string;
  background?: string;
  border?: string;
  align?: Align;
  size?: SizeStep;
  weight?: Weight;
  radius?: RadiusStep;
  full?: boolean;
};

export type NewsletterTheme = {
  pageBackground: string;
  cardBackground: string;
  text: string;
  heading: string;
  link: string;
  buttonBackground: string;
  buttonText: string;
  border: string;
  width: 'narrow' | 'normal' | 'wide';
  radius: RadiusStep;
  size: 'sm' | 'md' | 'lg';
};

export const DEFAULT_THEME: NewsletterTheme = {
  pageBackground: EMAIL.background,
  cardBackground: EMAIL.card,
  text: EMAIL.foreground,
  heading: EMAIL.foreground,
  link: EMAIL.primary,
  buttonBackground: EMAIL.primary,
  buttonText: EMAIL.primaryForeground,
  border: EMAIL.border,
  width: 'normal',
  radius: 'md',
  size: 'md',
};

export const WIDTH_PX: Record<NewsletterTheme['width'], number> = { narrow: 520, normal: 640, wide: 760 };
export const RADIUS_PX: Record<RadiusStep, string> = { none: '0', sm: '10px', md: EMAIL.radius, full: '9999px' };
export const BODY_PX: Record<NewsletterTheme['size'], number> = { sm: 15, md: 16, lg: 18 };

/* لوحة الألوان المعروضة للكاتب — مرايا الرموز وحدها، ولا لون يُخترع
   هنا. وموضعها الواجهة وحدها: الخادم لا يعرض مربّعات، وإنما يتحقّق من
   اللون أياً كان مصدره. فنسخةٌ ثانية هناك بلا مستهلك انحرافٌ ينتظر. */
export const SWATCHES: { value: string; label: string }[] = [
  { value: EMAIL.primary, label: 'الأساسي' },
  { value: EMAIL.primarySoft, label: 'الأساسي الهادئ' },
  { value: EMAIL.info, label: 'معلومة' },
  { value: EMAIL.infoStrong, label: 'معلومة داكن' },
  { value: EMAIL.infoSoft, label: 'معلومة هادئ' },
  { value: EMAIL.warning, label: 'تحذير' },
  { value: EMAIL.warningStrong, label: 'تحذير داكن' },
  { value: EMAIL.warningSoft, label: 'تحذير هادئ' },
  { value: EMAIL.foreground, label: 'المتن' },
  { value: EMAIL.mutedForeground, label: 'ثانوي' },
  { value: EMAIL.border, label: 'الحدّ' },
  { value: EMAIL.muted, label: 'سطح هادئ' },
  { value: EMAIL.card, label: 'أبيض' },
  { value: EMAIL.background, label: 'رمادي فاتح' },
];

/* لوحة التظليل — الألوان الهادئة وحدها من `SWATCHES` نفسها، لا قائمةٌ ثانية
   بقيمها. التظليل خلفيةٌ تحت متن البريد (`EMAIL.foreground`، ‎#333‎) ولا يغيّر
   لون النصّ، فالتظليل الداكن يُسقط التباين تحت 4.5:1 — قِيس 1.32:1 مع
   «معلومة داكن» — وهذا ما يصل المشترك. ولون النصّ يبقى باللوحة كاملة.
   اختبارٌ في test/highlightSwatches.test.ts يحرس الحدّ. */
const HIGHLIGHT_VALUES: string[] = [
  EMAIL.primarySoft, EMAIL.infoSoft, EMAIL.warningSoft, EMAIL.muted, EMAIL.card, EMAIL.background,
];
export const HIGHLIGHT_SWATCHES = SWATCHES.filter((s) => HIGHLIGHT_VALUES.includes(s.value));

/* منتقي التظليل كاملاً: لوحته الهادئة، وبلا «لون آخر» — منتقي المتصفح الحرّ
   يعيد الألوان الداكنة من الباب الخلفي. ولون النصّ يبقى بالمنتقي الحرّ.
   وما وصل الخادمَ أو المعاينة من تظليلٍ خارج اللوحة يُعرض كما هو: المسودات
   القديمة لا تُحوَّل بصمت. */
export const HIGHLIGHT_PICKER = { swatches: HIGHLIGHT_SWATCHES, allowCustom: false } as const;

/* شريط اللوحة الذي يعلن «هنا ألوان»: مربّعٌ بلون واحد لا يقول ذلك.
   ويُبنى من `SWATCHES` نفسها لا يُكتب بيده — فالشريط الذي يعلن اللوحة
   لا يجوز أن يخالفها بعد تغييرٍ فيها. والقيم محتوىً كقيم المربّعات،
   فتصل عبر `style` سطرياً كما تصل هناك. */
export function paletteGradient(deg: number, swatches: readonly { value: string }[] = SWATCHES): string {
  const stops = swatches.map((s, i) => {
    const at = Math.round((i / (swatches.length - 1)) * 100);
    return `${s.value} ${at}%`;
  });
  return `linear-gradient(${deg}deg, ${stops.join(', ')})`;
}

/* الألفاظ من naf-terms.md §١٤ — «تخصيص مظهر الكتلة» و«سمة النشرة». */
export const ALIGN_LABEL: Record<Align, string> = {
  start: 'بداية السطر', center: 'الوسط', end: 'نهاية السطر',
};
export const SIZE_LABEL: Record<SizeStep, string> = {
  sm: 'صغير', md: 'متوسط', lg: 'كبير', xl: 'كبير جداً',
};
export const WEIGHT_LABEL: Record<Weight, string> = {
  400: 'عادي', 500: 'متوسط', 600: 'شبه غامق', 700: 'غامق',
};
export const RADIUS_LABEL: Record<RadiusStep, string> = {
  none: 'بلا', sm: 'خفيفة', md: 'معتادة', full: 'كاملة',
};
export const WIDTH_LABEL: Record<NewsletterTheme['width'], string> = {
  narrow: 'ضيّق', normal: 'معتاد', wide: 'عريض',
};

const HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;

/** نفس محقّق الخادم حرفياً — الواجهة لا تُرسل ما سيسقط هناك صامتاً. */
export function hexColor(v: unknown): string {
  const s = String(v ?? '').trim();
  if (!HEX.test(s)) return '';
  if (s.length === 4) return `#${s[1]}${s[1]}${s[2]}${s[2]}${s[3]}${s[3]}`.toUpperCase();
  return s.toUpperCase();
}

/* ألوان السمة الافتراضية القديمة تُعدّ «غير مختارة» — naf-terms.md «سمة النشرة».
   المحرّر كان يحفظ السمة كاملةً بقيمها الافتراضية، فخزّنت النشرات القديمة
   الذهبيَّ وأخواته كأن كاتبها اختارها. القيمة المطابقة لقيمة مفتاحها القديمة
   تماماً تُعامَل فارغة، مفتاحاً مفتاحاً، فتأخذ النشرة القيم المكتوبة الحالية. */
const LEGACY_DEFAULTS: Partial<Record<keyof NewsletterTheme, string>> = {
  pageBackground: '#E8EBED', cardBackground: '#FFFFFF', text: '#333333', heading: '#333333',
  link: '#937133', buttonBackground: '#937133', buttonText: '#FFFFFF', border: '#D9D9D9',
};

export function parseTheme(json: string | null | undefined): NewsletterTheme {
  let raw: Record<string, unknown> = {};
  try {
    const parsed = JSON.parse(json || '{}');
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) raw = parsed;
  } catch { /* سمة تالفة تعود إلى الافتراضي */ }
  const t = { ...DEFAULT_THEME };
  for (const k of ['pageBackground', 'cardBackground', 'text', 'heading', 'link',
    'buttonBackground', 'buttonText', 'border'] as const) {
    const c = hexColor(raw[k]);
    if (c && c !== LEGACY_DEFAULTS[k]) t[k] = c;
  }
  if (['narrow', 'normal', 'wide'].includes(String(raw.width))) t.width = raw.width as NewsletterTheme['width'];
  if (['none', 'sm', 'md', 'full'].includes(String(raw.radius))) t.radius = raw.radius as RadiusStep;
  if (['sm', 'md', 'lg'].includes(String(raw.size))) t.size = raw.size as NewsletterTheme['size'];
  return t;
}

export function isCustomTheme(t: NewsletterTheme): boolean {
  return (Object.keys(DEFAULT_THEME) as (keyof NewsletterTheme)[]).some((k) => t[k] !== DEFAULT_THEME[k]);
}

/** تخصيصٌ فارغ يُحذف بدل أن يُخزَّن كائناً بلا مفاتيح. */
export function cleanStyle(s: BlockStyle | undefined): BlockStyle | undefined {
  if (!s) return undefined;
  const out: BlockStyle = {};
  for (const [k, v] of Object.entries(s)) {
    if (v === undefined || v === '' || v === false) continue;
    (out as any)[k] = v;
  }
  return Object.keys(out).length ? out : undefined;
}
