// سطر إقلاع المظهر في `web/index.html` — نسخةٌ حرفية من APPEARANCE_BOOT_SCRIPT.
//
// المنصة بلا تصيير خادم فلا تستورد الثابت في `index.html`، فتنسخه
// (docs/naf-appearance.md). والنسخة لا تتحدّث وحدها: إن رُفع تثبيت السجلّ
// ولم تُنسخ معه عاد الوميض أو طُبّق اختيارٌ قديم بصمت. فيُقارن هنا بالثابت
// في نسخة السجلّ المنقولة إلى المنصة.

import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(import.meta.dirname, '..');

function bootScript(): string {
  const src = readFileSync(join(ROOT, 'web', 'src', 'naf', 'ui', 'appearance-settings.tsx'), 'utf8');
  const cacheKey = /const CACHE_KEY = "([^"]+)"/.exec(src)?.[1];
  const body = /export const APPEARANCE_BOOT_SCRIPT = `([^`]*)`/.exec(src)?.[1];
  expect(cacheKey, 'CACHE_KEY في appearance-settings.tsx').toBeTruthy();
  expect(body, 'APPEARANCE_BOOT_SCRIPT في appearance-settings.tsx').toBeTruthy();
  return body!.replace('${CACHE_KEY}', cacheKey!);
}

describe('سطر إقلاع المظهر', () => {
  const html = readFileSync(join(ROOT, 'web', 'index.html'), 'utf8');

  it('في <head> حرفاً بحرف كما في السجلّ', () => {
    const head = html.slice(0, html.indexOf('</head>'));
    expect(head).toContain(`<script>${bootScript()}</script>`);
  });

  it('فوقه رقم الإصدار الذي نُسخ منه', () => {
    expect(html).toMatch(/APPEARANCE_BOOT_SCRIPT منسوخ حرفاً بحرف من fahadaali\/naf-ui#v\d+\.\d+\.\d+/);
  });
});
