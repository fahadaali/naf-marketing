import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck } from 'lucide-react';
import { api, formatRiyadh } from '../api';
import { Button } from '../naf/ui/button';

// جرس الإشعارات — يُحدَّث دورياً، مع نافذة منبثقة تعرض آخر الإشعارات وزر «تعليم الكل مقروءاً».
export default function NotificationBell() {
  const navigate = useNavigate();
  const [items, setItems] = useState<any[]>([]);
  const [unread, setUnread] = useState(0);
  const [isOpen, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  function load() {
    /* الصمت قرار: الجرس زينةُ ترويسة لا شاشة، ورسالةُ خطأ فيه تلاحق
       المستخدم في كل شاشة. وما يفوته إشعارٌ يصله في الطلب التالي. */
    api.get('/notifications').then((d) => { setItems(d.notifications); setUnread(d.unread); }).catch(() => {});
  }

  useEffect(() => {
    load();
    const t = setInterval(load, 45_000);
    return () => clearInterval(t);
  }, []);

  const close = () => setOpen(false);

  // النقر خارج اللوحة يغلقها، وEsc يغلقها ويعيد التركيز إلى الجرس.
  useEffect(() => {
    if (!isOpen) return;
    const onDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (!panelRef.current?.contains(target) && !buttonRef.current?.contains(target)) close();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      close();
      buttonRef.current?.focus();
    };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [isOpen]);

  async function open(n: any) {
    if (!n.read_at) await api.post(`/notifications/${n.id}/read`);
    close();
    load();
    if (n.link) navigate(n.link);
  }

  async function markAll() {
    await api.post('/notifications/read-all');
    load();
  }

  /* اللوحة naf-header-panel من الهيكل: مثبّتةٌ إلى الترويسة لا إلى الجرس،
     عرضها وارتفاعها من الشاشة الظاهرة، وعلى الجوال فوق الشريط السفلي.
     ولذلك لا حاضن مُموضَعاً حول الزرّ — الزرّ وحده relative لشارة العدّ. */
  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        className="naf-icon-btn"
        onClick={() => setOpen((v) => !v)}
        title="الإشعارات"
        aria-label="الإشعارات"
        aria-expanded={isOpen}
        style={{ position: 'relative' }}
      >
        <Bell size={20} />
        {/* معزولٌ اتجاهياً: بلا عزلٍ تقرؤه العربية «+9» */}
        {unread > 0 && <span className="notif-dot"><bdi>{unread > 9 ? '9+' : unread}</bdi></span>}
      </button>
      {isOpen && (
        <div ref={panelRef} className="naf-header-panel notif-panel" role="dialog" aria-label="الإشعارات">
          <div className="row" style={{ padding: 'var(--space-1) var(--space-2) var(--space-2)' }}>
            <strong style={{ fontSize: 'var(--text-sm)' }}>الإشعارات</strong>
            <div className="spacer" />
            {unread > 0 && (
              <Button variant="outline" onClick={markAll}><CheckCheck size={20} /> تعليم الكل</Button>
            )}
          </div>
          <div>
            {items.map((n) => (
              <button
                type="button"
                key={n.id}
                className="notif-item row-link"
                style={{ background: n.read_at ? 'transparent' : 'var(--primary-soft)' }}
                onClick={() => open(n)}
              >
                <div style={{ fontWeight: 600, fontSize: 'var(--text-xs)' }}>{n.title}</div>
                {n.body && <div className="muted" style={{ fontSize: 'var(--text-xs)' }}>{n.body}</div>}
                <div className="muted" style={{ fontSize: 'var(--text-xs)' }}>{formatRiyadh(n.created_at)}</div>
              </button>
            ))}
            {items.length === 0 && <p className="muted" style={{ padding: 'var(--space-4)', textAlign: 'center', margin: 0 }}>لا إشعارات جديدة.</p>}
          </div>
        </div>
      )}
    </>
  );
}
