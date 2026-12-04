// لوحة التظليل في محرّر النشرة — كل لونٍ فيها خلفيةٌ تحت متن البريد.
//
// التظليل لا يغيّر لون النصّ: الخادم (src/services/inline.ts) يكتب
// background-color وحده، والمتن يبقى EMAIL.foreground. فلونٌ داكن في اللوحة
// يصل المشترك نصّاً لا يُقرأ — قِيس 1.32:1 مع «معلومة داكن». والحدّ هنا
// حدّ النصّ العادي في WCAG: 4.5:1.

import { describe, it, expect } from 'vitest';
import { EMAIL, HIGHLIGHT_SWATCHES, SWATCHES } from '../web/src/lib/newsletterTheme';

function luminance(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
}

function contrast(a: string, b: string): number {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

describe('لوحة التظليل', () => {
  it('كل لونٍ فيها يبلغ 4.5:1 مع متن البريد', () => {
    for (const s of HIGHLIGHT_SWATCHES) {
      expect(contrast(s.value, EMAIL.foreground), s.label).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('الألوان الهادئة الستّة، مأخوذةً من SWATCHES نفسها', () => {
    expect(HIGHLIGHT_SWATCHES).toHaveLength(6);
    for (const s of HIGHLIGHT_SWATCHES) expect(SWATCHES).toContainEqual(s);
  });

  it('لوحة لون النصّ تبقى كاملة', () => {
    expect(SWATCHES).toHaveLength(14);
  });
});
