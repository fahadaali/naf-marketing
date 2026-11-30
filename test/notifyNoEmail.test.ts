// إشعارات المنصة داخل التطبيق وحده — البريد للنشرات البريدية فقط.
// وكانت كل إشعارٍ يُرسل نسخةً بريدية، فوصلت تذكيرات المحتوى المتأخر
// إلى صندوق الفريق وهي تصل أصلاً عبر بيسكامب.

import { describe, it, expect, vi } from 'vitest';

const send = vi.fn(async () => {});
const getEmailProvider = vi.fn(async () => ({ send }));
vi.mock('../src/services/email', () => ({ getEmailProvider }));

import { notifyUsers } from '../src/services/notify';

describe('إشعارات المنصة', () => {
  it('تُكتب داخل التطبيق ولا تمرّ بمزوّد البريد', async () => {
    const batch = vi.fn(async (stmts: unknown[]) => stmts);
    const env: any = {
      DB: {
        prepare: () => ({ bind: (...a: unknown[]) => ({ a }) }),
        batch,
      },
    };
    await notifyUsers(env, ['u1', 'u2'], { type: 'stale_alert', title: 'محتوى متأخر بحاجة لمتابعة', link: '/editor/p1' });
    expect(batch).toHaveBeenCalledTimes(1);
    expect((batch.mock.calls[0][0] as unknown[]).length).toBe(2);
    expect(getEmailProvider).not.toHaveBeenCalled();
    expect(send).not.toHaveBeenCalled();
  });
});
