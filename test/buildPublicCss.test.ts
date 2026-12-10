import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
// @ts-expect-error — وحدة .mjs بلا تعريفات أنواع
import { extractBlock } from '../web/scripts/extract-block.mjs';

const theme = readFileSync('web/src/naf-theme.css', 'utf8');

describe('build-public-css: التقاط كتلة :root', () => {
  it('يلتقط كتلة الرموز لا كتلة :root اللاحقة (color-scheme فقط)', () => {
    const root = extractBlock(theme, ':root', ':root,\n.naf-light');
    expect(root).toContain('--primary');
    expect(root).toContain('--background');
  });

  it('يلتقط كتلة رموز .dark لا كتلة color-scheme السابقة لها', () => {
    const dark = extractBlock(theme, '.dark');
    expect(dark).toContain('--background');
    expect(dark).toContain('--primary');
  });

  it('يلتقط أقدم موضع بين البدائل ولو جاء :root {} المتأخر', () => {
    const css = ':root,\n.naf-light {\n  --background: 1;\n}\n:root {\n  c: 1;\n}';
    const block = extractBlock(css, ':root', ':root,\n.naf-light');
    expect(block).toContain('--background');
    expect(block).not.toContain('c: 1');
    const dark = extractBlock('.dark {\n  color-scheme: dark;\n}\n.dark {\n  --background: 1;\n}', '.dark');
    expect(dark).toContain('--background');
  });
});
