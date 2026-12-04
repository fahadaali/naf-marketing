import type { ReactNode } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../naf/ui/dialog';

/* النافذة المنبثقة — غلافٌ رقيق فوق Dialog من السجلّ (web/src/naf/ui/dialog.tsx)
   يُبقي واجهة الاستدعاء في الشاشات الخمس والعشرين كما هي: title وchildren
   وonClose. النافذة تُعرض حين تُركَّب وتُغلق حين يزيلها أبوها، فهي مفتوحة دائماً
   هنا، وكل طلب إغلاقٍ من Radix (Esc، النقر على الغطاء، زرّ الإغلاق) يصل onClose.

   ومن Radix: حبس التركيز داخلها، وعودته إلى ما فتحها، وقفل تمرير الصفحة،
   وربط العنوان بها لقارئ الشاشة. ولا وصف تحت العنوان في هذه النوافذ، فيُلغى
   aria-describedby صراحةً. */
export default function Modal({
  title,
  children,
  onClose,
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
}) {
  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        <div>{children}</div>
      </DialogContent>
    </Dialog>
  );
}
