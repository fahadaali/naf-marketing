import { describe, expect, it } from 'vitest';
import { formatCount, COUNT_FORMS } from '../web/src/lib/format';
import { importSummary } from '../web/src/components/PlanImport';

/* naf-terms.md «العدد والمعدود»: العدد يسبق معدوده بالمطابقة، والرقم معزول.
   نُزيل علامات العزل لنقارن النصّ كما يُقرأ. */
const plain = (s: string) => s.replace(/[⁦-⁩]/g, '');

describe('formatCount — صيغ المعدود بحسب العدد', () => {
  it('العنصر: 1 و2 و3 و11 و100', () => {
    expect([1, 2, 3, 11, 100].map((n) => plain(formatCount(n, COUNT_FORMS.item)))).toEqual([
      'عنصر واحد', 'عنصران', '3 عناصر', '11 عنصراً', '100 عنصر',
    ]);
  });

  it('اليوم: 1 و2 و3 و11 و100', () => {
    expect([1, 2, 3, 11, 100].map((n) => plain(formatCount(n, COUNT_FORMS.day)))).toEqual([
      'يوم واحد', 'يومان', '3 أيام', '11 يوماً', '100 يوم',
    ]);
  });

  it('المنصة والحملة والمؤشر في مواضع التسويق', () => {
    expect(plain(formatCount(3, COUNT_FORMS.platform))).toBe('3 منصات');
    expect(plain(formatCount(2, COUNT_FORMS.campaign))).toBe('حملتان');
    expect(plain(formatCount(11, COUNT_FORMS.metric))).toBe('11 مؤشراً');
  });

  it('الرقم معزول الاتجاه داخل النصّ', () => {
    expect(formatCount(3, COUNT_FORMS.item)).not.toBe('3 عناصر');
  });

  it('ملخّص استيراد الخطة بالجملة المسجَّلة', () => {
    const s = plain(importSummary({ created: 11, unmatched: 2, skipped: 0 } as any));
    expect(s).toContain('تم الاستيراد — 11 عنصراً');
    expect(s).toContain('قيمٌ لم تُطابَق فتُركت فارغة: 2');
  });
});

describe('formatDecimal — القيمة الكسرية تقف وحدها', () => {
  it('منزلةٌ عشرية واحدة في أقصى حدّ، وتُحذف إن كانت صفراً', async () => {
    const web = await import('../web/src/lib/format');
    const server = await import('../src/lib/format');
    for (const f of [web.formatDecimal, server.formatDecimal]) {
      expect([0.5, 1.5, 2, 60, 1.25].map(f)).toEqual(['0.5', '1.5', '2', '60', '1.3']);
    }
  });

  it('نسخة الخادم حرفيةٌ من السجلّ', async () => {
    const { readFileSync } = await import('node:fs');
    const web = readFileSync('web/src/lib/format.ts', 'utf8');
    const server = readFileSync('src/lib/format.ts', 'utf8');
    for (const name of ['isolate', 'formatDecimal', 'formatDate', 'formatTime']) {
      const body = (s: string) => s.slice(s.indexOf(`export function ${name}(`)).split('\n}\n')[0];
      expect(body(server)).toBe(body(web));
    }
  });
});
