import { Download, Trash2, X } from 'lucide-react';
import type { MediaInfo } from '../mediaEmbed';
import { Button } from '../naf/ui/button';
import { Dialog, DialogClose, DialogContent, DialogTitle } from '../naf/ui/dialog';

// نافذة استعراض عائمة فوق المحتوى: صور/فيديو/صوت/PDF مباشرةً، مع أزرار تنزيل وإغلاق.
// و«حذف» حين يُفتح من محررٍ قابل للتعديل: يُزال الوسيط من المحتوى ليُرفق غيره مكانه.
//
// Dialog من السجلّ بعرضٍ أوسع وبلا حشو: العارض يحتاج مساحته، ورأسه وجسمه
// وشريطه يضع كلٌّ منها حشوه. ومن المكوّن: Esc وحبس التركيز والغطاء والوقوف
// عند هامش الشاشة. والعرض ‎max-w-dialog-wide‎ (896) — درجة قارئ المستند في السجلّ (v2.26.0).
export function MediaViewer({ media, onClose, onDelete }: { media: MediaInfo; onClose: () => void; onDelete?: () => void }) {
  const { url, name, kind } = media;
  let body;
  if (kind === 'image') body = <img src={url} className="mv-media" alt={name} />;
  else if (kind === 'video') body = <video src={url} className="mv-media" controls autoPlay />;
  else if (kind === 'audio') body = <audio src={url} controls style={{ width: '90%' }} />;
  else if (kind === 'pdf') body = <iframe src={url} className="mv-pdf" title={name} />;
  else body = <div className="mv-file">لا يمكن استعراض هذا النوع مباشرةً في المتصفح — استخدم زر التنزيل.</div>;

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent aria-describedby={undefined} className="max-w-dialog-wide gap-0 overflow-hidden p-0">
        <DialogTitle className="mv-head"><bdi>{name}</bdi></DialogTitle>
        <div className="mv-body">{body}</div>
        <div className="mv-bar">
          <Button asChild><a href={`${url}?download=1`} download={name}>
            <Download size={20} /> تنزيل
          </a></Button>
          {onDelete && (
            <Button variant="destructive" onClick={() => { onDelete(); onClose(); }}>
              <Trash2 size={20} /> حذف
            </Button>
          )}
          <DialogClose asChild>
            <Button variant="outline">
              <X size={20} /> إغلاق
            </Button>
          </DialogClose>
        </div>
      </DialogContent>
    </Dialog>
  );
}
