/* من سجلّ ناف: fahadaali/naf-ui#v2.36.0 — العنصر «naf-format» (format.ts).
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

/* التاريخ والوقت بتوقيت الرياض — للتقارير والتنبيهات التي يبنيها الخادم.
   ‎setTimeZone‎ والهجري لا يلزمان الخادم اليوم فلم يُنقلا. */

export const DEFAULT_TIME_ZONE = "Asia/Riyadh"

let partsFormat = makePartsFormat(DEFAULT_TIME_ZONE)

function makePartsFormat(zone: string): Intl.DateTimeFormat {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: zone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  })
}

function toDate(value: Date | string | number): Date {
  return value instanceof Date ? value : new Date(value)
}

interface ZonedParts {
  year: string
  month: string
  day: string
  hour: string
  minute: string
}

/** أجزاء التاريخ والوقت في التوقيت المعتمد، بخانتين للشهر واليوم والساعة والدقيقة. */
function zoned(value: Date | string | number): ZonedParts {
  const parts = partsFormat.formatToParts(toDate(value))
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? ""
  return { year: get("year"), month: get("month"), day: get("day"), hour: get("hour"), minute: get("minute") }
}

/** ميلادي: "2026/07/26" */
export function formatDate(value: Date | string | number): string {
  const { year, month, day } = zoned(value)
  return `${year}/${month}/${day}`
}

/** نظام ٢٤ ساعة: "14:30" */
export function formatTime(value: Date | string | number): string {
  const { hour, minute } = zoned(value)
  return `${hour}:${minute}`
}
