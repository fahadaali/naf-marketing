/* يولّد ورقة أنماط للصفحات العامة المُخدَّمة من الخادم (صفحات المقالات).
 *
 * لماذا: تلك الصفحات HTML يبنيها الـ Worker، فلا تمرّ بـ Vite ولا تستطيع
 * استيراد naf-theme.css مباشرةً (يبدأ بـ @import "tailwindcss").
 *
 * الحل: تُستخرج كتلتا :root و.dark من ملف الثيم كما هي، ويُنسخ خطّ ناف
 * المستضاف ذاتياً. المخرَج **مولَّد لا مكتوب بيد** — السجلّ يبقى المصدر
 * الوحيد، وتغيير رمز في naf-theme.css ينتقل هنا بإعادة البناء وحدها.
 *
 * لا تعدّل web/public/naf-public.css — أي تعديل يضيع في البناء التالي.
 */
import { mkdirSync, readFileSync, writeFileSync, copyFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { extractBlock } from './extract-block.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const webRoot = resolve(here, '..');
const themePath = resolve(webRoot, 'src/naf-theme.css');
const fontPkg = resolve(webRoot, 'node_modules/@fontsource/ibm-plex-sans-arabic');
const outDir = resolve(webRoot, 'public');
const fontsOut = resolve(outDir, 'fonts');

const theme = readFileSync(themePath, 'utf8');
const root = extractBlock(theme, ':root', ':root,\n.naf-light');
const dark = extractBlock(theme, '.dark');

const WEIGHTS = ['400', '500', '600', '700'];
// تُنسخ المجموعتان المستعملتان فقط — لا كل مجموعات المحارف في الحزمة.
mkdirSync(resolve(fontsOut, 'files'), { recursive: true });
for (const w of WEIGHTS) {
  for (const subset of ['arabic', 'latin']) {
    copyFileSync(resolve(fontPkg, `${subset}-${w}.css`), resolve(fontsOut, `${subset}-${w}.css`));
    for (const ext of ['woff2', 'woff']) {
      const file = `ibm-plex-sans-arabic-${subset}-${w}-normal.${ext}`;
      copyFileSync(resolve(fontPkg, 'files', file), resolve(fontsOut, 'files', file));
    }
  }
}

const imports = WEIGHTS.flatMap((w) => [
  `@import "./fonts/arabic-${w}.css";`,
  `@import "./fonts/latin-${w}.css";`,
]).join('\n');

const out = `/* ملف مولَّد — لا تعدّله. المصدر: web/src/naf-theme.css من سجلّ ناف.
   أعد توليده بـ: npm run build:public-css */

${imports}

${root}

/* الوضع الداكن في الصفحات العامة يتبع تفضيل النظام — لا مبدّل فيها.
   إلا صفحةً جذرها .naf-light: أرشيف النشرة فاتحٌ دائماً (CLAUDE.md §1،
   naf-terms.md «سمة النشرة») فيراها القارئ كما وصلته في البريد. */
@media (prefers-color-scheme: dark) {
  :root:not(.naf-light)${dark.slice(dark.indexOf('{'))}
}
`;

writeFileSync(resolve(outDir, 'naf-public.css'), out, 'utf8');
console.log('كُتب public/naf-public.css و public/fonts');
