import { Progress } from '../naf/ui/progress';

/* شريط نسبة — Progress من السجلّ (web/src/naf/ui/progress.tsx).
   كان دالّةً خاصة في pages/analytics/panels.tsx، وصفحةُ الحملة تحتاجه
   نفسَه: نسخةٌ ثانية تعني شريطين يفترقان أول ما يُعدَّل أحدهما.

   الشريط هنا تكرارٌ مرئيّ لرقمٍ مكتوبٍ بجواره في كل موضع، فهو مخفيّ عن قارئ
   الشاشة: الرقم يُقرأ، والشريط لا يُقرأ مرّتين بلا اسم. ولهذا aria-label
   فارغ — Progress يشترطه، ولا مصطلح مسجّل يصلح للمواضع الأحد عشر. */
export default function Bar({ value, max }: { value: number; max: number }) {
  return <Progress value={value} max={Math.max(max, 1)} aria-label="" aria-hidden="true" />;
}
