/* من سجلّ ناف: fahadaali/naf-ui#v2.31.0 — العنصر «naf-format» (format.ts).
   نسخةٌ حرفية لما يلزم الخادم منه: الخادم لا يقرأ web/src/lib/format.ts.
   لا تعدّل هذا الملف — أي تغيير يحدث في السجلّ أولاً ثم يُنقل إلى المنصات الخمس. */

const PERCENT_FORMAT = new Intl.NumberFormat("en-US", {
  maximumFractionDigits: 1,
})

/**
 * يعزل قيمة اتجاهياً داخل نص عربي.
 *
 * للسلاسل الخام التي لا يصلح فيها <bdi>: رسائل confirm ونصوص الحالة
 * والتنبيهات. في JSX استعمل <bdi> لا هذه.
 *
 * المحرفان U+2068 (عزل أول) و U+2069 (إنهاء العزل).
 *
 * القاعدة توجب عزل كل رقم وتاريخ ومبلغ، و<bdi> يغطّي JSX وحده — فبدون
 * هذه الدالة تبقى كل رسالة فيها رقم منحرفة.
 *
 * @example
 *   setMsg(`تم حذف ${isolate(count)} عنصراً`)
 *   confirm(`حذف ${isolate(n)} عنصراً نهائياً؟`)
 */
export function isolate(value: string | number): string {
  return `\u2068${value}\u2069`
}

/**
 * عددٌ قد يكون كسرياً، بمنزلة عشرية واحدة في أقصى حدّ: 1.5 -> "1.5"، 2 -> "2".
 * لقيمةٍ كسرية تقف وحدها بعد نقطتين — «المدة الدنيا بالثواني: 1.5». لا تمرّ
 * بـformatCount لأن formatNumber يقرّب إلى عدد صحيح. naf-terms.md «العدد والمعدود».
 */
export function formatDecimal(value: number): string {
  return PERCENT_FORMAT.format(value)
}
