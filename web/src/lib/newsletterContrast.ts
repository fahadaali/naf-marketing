import { contrastRatio, MIN_TEXT_CONTRAST } from './contrast';
import { EMAIL, type NewsletterTheme } from './newsletterTheme';

/* ============================================================
   مرآة أزواج السمة من `src/services/newsletterContrast.ts` — للتنبيه الحيّ
   تحت حقل اللون في «سمة النشرة» قبل الحفظ. الخادم هو الحَكَم: يرفض الحفظ
   والإرسال بالرسالة نفسها، ويفحص الكتل وعلامات اللون أيضاً. واختبارٌ في
   test/newsletterContrast.test.ts يحرس تطابق النسختين.
   CLAUDE.md §1، naf-terms.md «سمة النشرة».
   ============================================================ */

type ThemeColor = 'pageBackground' | 'cardBackground' | 'text' | 'heading' | 'link'
  | 'buttonBackground' | 'buttonText' | 'border';

const LABEL: Record<ThemeColor, string> = {
  pageBackground: 'خلفية الصفحة',
  cardBackground: 'سطح البطاقة',
  text: 'لون المتن',
  heading: 'لون العناوين',
  link: 'لون الروابط',
  buttonBackground: 'لون الزر',
  buttonText: 'لون نصّ الزر',
  border: 'لون الحدّ',
};

export type ThemeIssue = { field: ThemeColor; message: string };

/** الأزواج الفاشلة في السمة، بحقلها الذي يظهر الخطأ تحته. */
export function themeContrastIssues(t: NewsletterTheme): ThemeIssue[] {
  const pairs: [ThemeColor, ThemeColor][] = [
    ['text', 'cardBackground'],
    ['heading', 'cardBackground'],
    ['link', 'cardBackground'],
    ['buttonText', 'buttonBackground'],
    ['link', 'pageBackground'],
  ];
  const out: ThemeIssue[] = [];
  for (const [fg, bg] of pairs) {
    if (!(contrastRatio(t[fg], t[bg]) >= MIN_TEXT_CONTRAST)) {
      out.push({ field: fg, message: `تباين ${LABEL[fg]} مع ${LABEL[bg]} أقلّ من الحدّ المقبول. اختر لوناً أفتح أو أغمق.` });
    }
  }
  if (!(contrastRatio(EMAIL.mutedForeground, t.pageBackground) >= MIN_TEXT_CONTRAST)) {
    out.push({
      field: 'pageBackground',
      message: 'تباين نص التذييل مع خلفية الصفحة أقلّ من الحدّ المقبول. اختر لوناً أفتح.',
    });
  }
  return out;
}
