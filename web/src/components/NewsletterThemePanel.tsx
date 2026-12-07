import { Eraser } from 'lucide-react';
import Modal from './Modal';
import ColorField from './ColorField';
import {
  DEFAULT_THEME, RADIUS_LABEL, RADIUS_PX, SIZE_LABEL, WIDTH_LABEL, WIDTH_PX, BODY_PX, isCustomTheme,
} from '../lib/newsletterTheme';
import type { NewsletterTheme, RadiusStep } from '../lib/newsletterTheme';
import { Button } from '../naf/ui/button';
import { Field, FieldMessage, Label } from '../naf/ui/field';
import { themeContrastIssues } from '../lib/newsletterContrast';
import { Select } from '../naf/ui/select';

/* سمة النشرة: ما يحيط بالكتل لا ما بداخلها.

   وهي ليست «المظهر» في §٩ — ذاك وضعُ القارئ يتبدّل بجهازه، وهذه
   رسالةٌ غادرت إلى صندوق الوارد وثبتت. ولذلك لا فاتح ولا داكن هنا،
   وتنبيهُ ثبات الألوان مكتوبٌ حيث تُختار لا في صفحة مساعدة. */

const COLOR_FIELDS: { key: keyof NewsletterTheme; label: string }[] = [
  { key: 'pageBackground', label: 'خلفية الصفحة' },
  { key: 'cardBackground', label: 'سطح البطاقة' },
  { key: 'text', label: 'لون المتن' },
  { key: 'heading', label: 'لون العناوين' },
  { key: 'link', label: 'لون الروابط' },
  { key: 'buttonBackground', label: 'لون الزر' },
  { key: 'buttonText', label: 'لون نصّ الزر' },
  { key: 'border', label: 'لون الحدّ' },
];

export default function NewsletterThemePanel({
  theme, onChange, onClose,
}: {
  theme: NewsletterTheme;
  onChange: (next: NewsletterTheme) => void;
  onClose: () => void;
}) {
  const set = (patch: Partial<NewsletterTheme>) => onChange({ ...theme, ...patch });
  const custom = isCustomTheme(theme);
  // التباين يُقاس حيّاً، والخطأ تحت حقل اللون الذي يُصلحه — والخادم يرفض الحفظ بالرسالة نفسها.
  const issues = themeContrastIssues(theme);

  return (
    <Modal title="سمة النشرة" onClose={onClose}>
      <Field className="mb-4">
        <Label>الألوان</Label>
        <div className="row" style={{ gap: 'var(--space-2)' }}>
          {COLOR_FIELDS.map((f) => (
            <div key={f.key} className="flex flex-col items-start gap-1">
              <ColorField
                label={f.label}
                value={theme[f.key] as string}
                onChange={(hex) => set({ [f.key]: hex || DEFAULT_THEME[f.key] } as Partial<NewsletterTheme>)}
              />
              {issues.filter((i) => i.field === f.key).map((i) => (
                <FieldMessage key={i.message} tone="error">{i.message}</FieldMessage>
              ))}
            </div>
          ))}
        </div>
        <p className="muted" style={{ fontSize: 'var(--text-xs)', margin: 'var(--space-2) 0 0', lineHeight: 1.8 }}>
          الألوان المخصّصة تصل كما هي في البريد وفي الصفحة العامة، ولا تتبدّل مع وضع القارئ.
        </p>
      </Field>

      <div className="layout-grid cols-3" style={{ gap: 'var(--space-3)' }}>
        <Field className="mb-4" style={{ marginBottom: 0 }}>
          <Label htmlFor="th-width">عرض المحتوى</Label>
          <Select
            id="th-width"
            value={theme.width}
            onChange={(e) => set({ width: e.target.value as NewsletterTheme['width'] })}
          >
            {(Object.keys(WIDTH_LABEL) as NewsletterTheme['width'][]).map((k) => (
              <option key={k} value={k}>{WIDTH_LABEL[k]}</option>
            ))}
          </Select>
        </Field>

        <Field className="mb-4" style={{ marginBottom: 0 }}>
          <Label htmlFor="th-size">حجم النصّ</Label>
          <Select
            id="th-size"
            value={theme.size}
            onChange={(e) => set({ size: e.target.value as NewsletterTheme['size'] })}
          >
            {(['sm', 'md', 'lg'] as const).map((k) => (
              <option key={k} value={k}>{SIZE_LABEL[k]}</option>
            ))}
          </Select>
        </Field>

        <Field className="mb-4" style={{ marginBottom: 0 }}>
          <Label htmlFor="th-radius">استدارة الحواف</Label>
          <Select
            id="th-radius"
            value={theme.radius}
            onChange={(e) => set({ radius: e.target.value as RadiusStep })}
          >
            {(Object.keys(RADIUS_LABEL) as RadiusStep[]).map((k) => (
              <option key={k} value={k}>{RADIUS_LABEL[k]}</option>
            ))}
          </Select>
        </Field>
      </div>

      {/* معاينةٌ مصغَّرة بقيم السمة الحرفية — استثناء قوالب البريد،
          CLAUDE.md §1. معاينةٌ تتبع ثيم المنصة تُري الكاتب شيئاً لا
          يصل المشترك أبداً. */}
      <Field className="mb-4" style={{ marginTop: 'var(--space-4)' }}>
        <Label>المعاينة</Label>
        <div style={{ background: theme.pageBackground, padding: 'var(--space-4)', borderRadius: 'var(--radius-row)' }}>
          <div
            style={{
              background: theme.cardBackground,
              color: theme.text,
              borderRadius: RADIUS_PX[theme.radius],
              border: `1px solid ${theme.border}`,
              maxWidth: WIDTH_PX[theme.width] / 2,
              margin: '0 auto',
              padding: 'var(--space-4)',
              fontSize: BODY_PX[theme.size],
              lineHeight: 1.9,
            }}
          >
            <div style={{ color: theme.heading, fontWeight: 700, fontSize: BODY_PX[theme.size] * 1.35 }}>
              عنوان النشرة
            </div>
            <p style={{ margin: 'var(--space-2) 0' }}>
              فقرة من المتن، وفيها <span style={{ color: theme.link, textDecoration: 'underline' }}>رابط</span>.
            </p>
            <span
              style={{
                display: 'inline-block',
                background: theme.buttonBackground,
                color: theme.buttonText,
                borderRadius: RADIUS_PX[theme.radius],
                padding: 'var(--space-2) var(--space-4)',
                fontWeight: 600,
                fontSize: BODY_PX[theme.size] * 0.9,
              }}
            >
              زر
            </span>
          </div>
        </div>
      </Field>

      <div className="row" style={{ gap: 'var(--space-2)' }}>
        {custom && (
          <Button variant="outline" onClick={() => onChange({ ...DEFAULT_THEME })}>
            <Eraser size={20} /> إعادة السمة الافتراضية
          </Button>
        )}
        <div className="spacer" />
        <Button onClick={onClose}>إغلاق</Button>
      </div>
    </Modal>
  );
}
