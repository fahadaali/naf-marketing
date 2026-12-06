import type { ReactNode } from 'react';
import Modal from './Modal';
import { Button } from '../naf/ui/button';
import { Field, FieldMessage, Label } from '../naf/ui/field';
import { Input } from '../naf/ui/input';

/* التأكيد صار `confirmDialog` من naf-dialogs في السجلّ (v2.33.0) — لا نافذة
   تأكيدٍ يركّبها المستودع (naf-terms §٤). وبقي هنا طلبُ القيمة وحده. */

/* طلبُ قيمةٍ من المستخدم بدل `prompt`: `prompt`
   مربّعٌ بلا تحقّق ولا رسالة خطأ ولا خيارٍ ثانٍ بجانب الحقل — ويظهر
   معلّقاً في أعلى الشاشة بلا هوية. */
export function FieldModal({
  title, label, placeholder, type = 'text', actionLabel, initial, hint, error, onSubmit, onClose,
}: {
  title: string;
  label: string;
  placeholder?: string;
  type?: 'text' | 'email' | 'url';
  actionLabel: string;
  initial?: string;
  hint?: ReactNode;
  error?: string;
  onSubmit: (value: string) => void;
  onClose: () => void;
}) {
  return (
    <Modal title={title} onClose={onClose}>
      {/* `noValidate` مقصودة: تحقّق المتصفح المدمج يفتح فقاعةً بلغة
          المتصفح لا بلغة المستخدم — «Please enter a URL» — ويمنع
          الإرسال فلا تصل رسالتنا المسجّلة أصلاً. وهي العلّة نفسها التي
          أخرجت `prompt` من الشاشة. ويبقى `type` لأنه يختار لوحة
          مفاتيح الجوّال، والتحقّق لنا. */}
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          const el = (e.currentTarget.elements.namedItem('value') as HTMLInputElement);
          onSubmit(el.value.trim());
        }}
      >
        <Field className="mb-4">
          <Label htmlFor="field-modal-value">{label}</Label>
          <Input
            id="field-modal-value"
            name="value"
            type={type}
            defaultValue={initial || ''}
            placeholder={placeholder}
            // الحقل الوحيد في النافذة يأخذ التركيز فور فتحها
            autoFocus
          />
          {hint && <p className="muted" style={{ fontSize: 'var(--text-xs)', margin: 'var(--space-1) 0 0' }}>{hint}</p>}
          {error && <FieldMessage tone="error" style={{ fontSize: 'var(--text-xs)', margin: 'var(--space-1) 0 0' }}>{error}</FieldMessage>}
        </Field>
        <div className="row" style={{ gap: 'var(--space-2)' }}>
          <div className="spacer" />
          <Button variant="outline" type="button" onClick={onClose}>إلغاء</Button>
          <Button type="submit">{actionLabel}</Button>
        </div>
      </form>
    </Modal>
  );
}
