import { contrastRatio, MIN_TEXT_CONTRAST } from '../lib/contrast';
import { isolate } from '../lib/format';
import { EMAIL } from './emailTheme';
import { hexColor, type NewsletterTheme } from './blockStyle';
import { CALLOUT, type Block } from './newsletter';

/* ============================================================
   تباين ألوان النشرة — الحالة المسجّلة الثانية في CLAUDE.md §1، بعد
   ناف فورم وبشروطها. والأزواج والرسائل من naf-terms.md «سمة النشرة».

   يُقاس كل نصٍّ على السطح الذي يقع عليه في الرسالة كما تُصيَّر:
   - «لون المتن» و«لون العناوين» و«لون الروابط» على «سطح البطاقة».
   - «لون نصّ الزر» على «لون الزر».
   - «لون الروابط» ونصّ التذييل الثابت على «خلفية الصفحة» — التذييل يقع عليها.
   - نصّ كل كتلة على خلفيتها، وكتلة الزر على لون زرّها.
   - لون كلمةٍ داخل الفقرة على خلفية كتلتها، والمتن على لون التظليل.

   والحفظ يفحص الزوج الذي تغيّر أحد لونيه في هذا الحفظ وحده، فلا يتعطّل
   الحفظ التلقائي لنشرةٍ قديمة يعدّل كاتبها نصّاً. والإرسال يفحص الكلّ.
   ============================================================ */

type ThemeColor = 'pageBackground' | 'cardBackground' | 'text' | 'heading' | 'link'
  | 'buttonBackground' | 'buttonText' | 'border';

/** تسميات الحقول كما تظهر في تبويب «سمة النشرة» — naf-terms.md. */
export const THEME_LABEL: Record<ThemeColor, string> = {
  pageBackground: 'خلفية الصفحة',
  cardBackground: 'سطح البطاقة',
  text: 'لون المتن',
  heading: 'لون العناوين',
  link: 'لون الروابط',
  buttonBackground: 'لون الزر',
  buttonText: 'لون نصّ الزر',
  border: 'لون الحدّ',
};

export type ContrastPair = {
  /** هويّة الزوج بألوانه لا بموضعه — تبقى إن أُعيد ترتيب الكتل. */
  key: string;
  fg: string;
  bg: string;
  message: string;
  /** حقل السمة الذي يظهر الخطأ تحته. */
  field?: ThemeColor;
  /** رقم الكتلة في ترتيب النشرة من أوّلها. */
  block?: number;
};

const ADVICE = 'أقلّ من الحدّ المقبول. اختر لوناً أفتح أو أغمق.';

function themeMessage(fg: string, bg: string): string {
  return `تباين ${fg} مع ${bg} ${ADVICE}`;
}

/** أزواج السمة. */
export function themePairs(t: NewsletterTheme): ContrastPair[] {
  const pairs: [ThemeColor, ThemeColor][] = [
    ['text', 'cardBackground'],
    ['heading', 'cardBackground'],
    ['link', 'cardBackground'],
    ['buttonText', 'buttonBackground'],
    ['link', 'pageBackground'],
  ];
  const out: ContrastPair[] = pairs.map(([fg, bg]) => ({
    key: `theme:${fg}:${bg}|${t[fg]}|${t[bg]}`,
    fg: t[fg],
    bg: t[bg],
    message: themeMessage(THEME_LABEL[fg], THEME_LABEL[bg]),
    field: fg,
  }));
  // نصّ التذييل الثانوي ثابتٌ من القيم المكتوبة للبريد، فلا يُصلحه إلا خلفيةٌ أفتح.
  out.push({
    key: `theme:footer:pageBackground|${EMAIL.mutedForeground}|${t.pageBackground}`,
    fg: EMAIL.mutedForeground,
    bg: t.pageBackground,
    message: 'تباين نص التذييل مع خلفية الصفحة أقلّ من الحدّ المقبول. اختر لوناً أفتح.',
    field: 'pageBackground',
  });
  return out;
}

/* الكتل ذات السطح الخاصّ بها حين لا يختار الكاتب خلفية — كما يصيّرها
   newsletter.ts في البريد. */
function defaultSurface(b: Block, t: NewsletterTheme): { color: string; label: string } {
  switch (b.type) {
    case 'button': return { color: t.buttonBackground, label: THEME_LABEL.buttonBackground };
    case 'quote': return { color: EMAIL.primarySoft, label: 'لون الخلفية' };
    case 'callout': {
      const tone = CALLOUT[(b as { tone?: keyof typeof CALLOUT }).tone || 'primary'] || CALLOUT.primary;
      return { color: tone.bg, label: 'لون الخلفية' };
    }
    case 'code':
    case 'toc': return { color: EMAIL.muted, label: 'لون الخلفية' };
    default: return { color: t.cardBackground, label: THEME_LABEL.cardBackground };
  }
}

function defaultInk(b: Block, t: NewsletterTheme): { color: string; label: string } {
  if (b.type === 'heading') return { color: t.heading, label: THEME_LABEL.heading };
  if (b.type === 'button') return { color: t.buttonText, label: THEME_LABEL.buttonText };
  return { color: t.text, label: THEME_LABEL.text };
}

/** نصوص الكتلة التي قد تحمل علامات اللون والتظليل. */
function blockTexts(b: Block): string[] {
  const x = b as Record<string, unknown>;
  const out: string[] = [];
  for (const k of ['text', 'title', 'cite', 'caption', 'note', 'start', 'end']) {
    if (typeof x[k] === 'string') out.push(x[k] as string);
  }
  if (Array.isArray(x.items)) {
    for (const it of x.items as { text?: unknown }[]) if (typeof it?.text === 'string') out.push(it.text);
  }
  if (Array.isArray(x.rows)) {
    for (const row of x.rows as unknown[]) {
      if (Array.isArray(row)) for (const cell of row) if (typeof cell === 'string') out.push(cell);
    }
  }
  return out;
}

const MARK = /\{([ch]):(#[0-9a-fA-F]{3,6})\|[^{}\n]+\}/g;

/** أزواج الكتل وعلامات اللون داخلها. */
export function blockPairs(blocks: Block[], t: NewsletterTheme): ContrastPair[] {
  const out: ContrastPair[] = [];
  blocks.forEach((b, i) => {
    const n = i + 1;
    const s = b.style || {};
    const surface = s.background
      ? { color: s.background, label: b.type === 'button' ? THEME_LABEL.buttonBackground : 'لون الخلفية' }
      : defaultSurface(b, t);
    const ink = s.color
      ? { color: s.color, label: b.type === 'button' ? THEME_LABEL.buttonText : 'لون النصّ' }
      : defaultInk(b, t);
    const msg = (fg: string, bg: string) => `الكتلة ${isolate(n)}: تباين ${fg} مع ${bg} ${ADVICE}`;

    // زوج الكتلة نفسها: حين يختار الكاتب لوناً لها، أو حين يقع متن السمة
    // على سطحٍ خاصّ بها لا على سطح البطاقة.
    const ownSurface = surface.color !== t.cardBackground || b.type === 'button';
    if (s.color || s.background || ownSurface) {
      out.push({
        key: `block:${b.type}|${ink.color}|${surface.color}`,
        fg: ink.color, bg: surface.color, message: msg(ink.label, surface.label), block: n,
      });
    }

    for (const text of blockTexts(b)) {
      for (const m of text.matchAll(MARK)) {
        // علامةٌ بلونٍ غير صالح تسقط عند التصيير ويبقى نصّها — فلا زوج لها.
        const hex = hexColor(m[2]);
        if (!hex) continue;
        if (m[1] === 'c') {
          out.push({
            key: `word|${hex}|${surface.color}`,
            fg: hex, bg: surface.color, message: msg('لون النصّ', surface.label), block: n,
          });
        } else {
          out.push({
            key: `highlight|${ink.color}|${hex}`,
            fg: ink.color, bg: hex, message: msg(ink.label, 'التظليل'), block: n,
          });
        }
      }
    }
  });
  return out;
}

export function allPairs(t: NewsletterTheme, blocks: Block[]): ContrastPair[] {
  return [...themePairs(t), ...blockPairs(blocks, t)];
}

export function fails(p: ContrastPair): boolean {
  return !(contrastRatio(p.fg, p.bg) >= MIN_TEXT_CONTRAST);
}

/** أوّل زوجٍ فاشل في النشرة كلّها — للإرسال. */
export function firstFailure(t: NewsletterTheme, blocks: Block[]): ContrastPair | null {
  return allPairs(t, blocks).find(fails) || null;
}

/** أوّل زوجٍ فاشل تغيّر أحد لونيه في هذا الحفظ — النشرة القديمة تُعفى حتى يتغيّر لون. */
export function firstChangedFailure(
  before: { theme: NewsletterTheme; blocks: Block[] },
  after: { theme: NewsletterTheme; blocks: Block[] },
): ContrastPair | null {
  const old = new Set(allPairs(before.theme, before.blocks).map((p) => p.key));
  return allPairs(after.theme, after.blocks).find((p) => fails(p) && !old.has(p.key)) || null;
}
