/* ============================================================
   ألوان قوالب البريد — ملف القيم الحرفية الوحيد في هذا المستودع.

   CLAUDE.md §1 يستثني قوالب البريد من قاعدة «لا قيمة تصميم خام»،
   لأن عملاء البريد لا يدعمون رموز CSS المخصّصة. لكن الاستثناء يشترط
   «احفظ تلك القيم في ملف قالب واحد، وعلّق على سببها» — وكانت مبعثرة
   على newsletter.ts و newsletterSend.ts و notify.ts بقيم متباينة.

   وهذه ليست قيماً مخترعة: كل واحدة هي المقابل الحرفي (sRGB) لرمز
   مسجّل في naf-theme.css بوضعه الفاتح. البريد يُعرض فاتحاً في جميع
   العملاء تقريباً، فالوضع الفاتح هو المرجع.

   الأهمّ: اللون الأساسي كان #4f46e5 — نيليّاً لا علاقة له بهوية ناف.
   ثم بقي ذهبياً (#937133) بعد أن صار ‎--primary‎ كحلياً، فكان المشترك
   يستقبل هويةً لم تعد المنصة تعرضها. أُعيد اشتقاقها كلّها من سجلّ
   v2.31.0، مقيسةً في Chromium من رموز الوضع الفاتح نفسها.

   عند تغيير الثيم في السجلّ تُعاد اشتقاق هذه القيم يدوياً — لا سبيل
   لربطها آلياً، وهذا ثمن الاستثناء.
   ============================================================ */

/** المقابل الحرفي لرموز naf-theme.css في الوضع الفاتح. */
export const EMAIL = {
  /** --primary — oklch(0.3000 0.0350 255) */
  primary: '#222F3F',
  /** --primary-foreground */
  primaryForeground: '#FFFFFF',
  /** --background — خلفية صفحة الرسالة حول البطاقة */
  background: '#E4E6E9',
  /** --card — سطح البطاقة */
  card: '#FDFDFE',
  /** --foreground — نص المتن */
  foreground: '#1B1E24',
  /** --muted-foreground — التذييل والتسميات الثانوية */
  mutedForeground: '#5F636A',
  /** --border */
  border: '#D2D4D7',
  /** --primary-soft — color-mix(primary 14%, card) */
  primarySoft: '#DBDDE1',

  /* ألوان بطاقات المقال. الأزواج مأخوذة من naf-theme.css كما هي:
     الخلفية من `--*-soft` والنصّ من `--*-strong`. والقاعدة في
     CLAUDE.md §6 أن نصّ الحالة على خلفيتها الهادئة يأخذ `-strong`
     لا اللون الأساسي — الأساسي يبلغ 3.7:1 فقط، دون AA. */
  /** --info — oklch(0.5640 0.1200 240) */
  info: '#1B7DB4',
  /** --info-strong — oklch(0.5140 0.1200 240) */
  infoStrong: '#006EA4',
  /** --info-soft */
  infoSoft: '#DFEBF4',
  /** --warning — oklch(0.5720 0.1400 75) */
  warning: '#A76900',
  /** --warning-strong — oklch(0.5220 0.1400 75) */
  warningStrong: '#975A00',
  /** --warning-soft */
  warningSoft: '#F1E8DC',
  /** --primary-strong يقابل primary هنا: النصّ على primarySoft */
  primaryStrong: '#222F3F',

  /** --muted — خلفية كتلة الكود وصفّ عناوين الجدول */
  muted: '#EFF0F2',
  /* مكدّس أحاديّ العرض. --font-mono في السجلّ يبدأ بـIBM Plex Mono،
     وهو غير محمَّل في صندوق الوارد كما أن font-sans غير محمَّل — فيبقى
     ذيل المكدّس وحده. والكود بلا عرض ثابت يفقد المحاذاة، وهي غرضه. */
  monoStack: "ui-monospace,SFMono-Regular,Menlo,Consolas,monospace",
  /** --radius-card (20) بالبكسل: عملاء البريد لا يحسبون calc(). CLAUDE.md §1 */
  radius: '20px',
  /** الأسرة الحرفية الوحيدة المسجّلة للبريد (CLAUDE.md §1): من ثبّت الخط يراه، وغيره يسقط إلى Tahoma. */
  fontStack: "'IBM Plex Sans Arabic', Tahoma, Arial, sans-serif",
} as const;
