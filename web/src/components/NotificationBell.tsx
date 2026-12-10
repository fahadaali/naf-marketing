import { createContext, useContext, useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck } from 'lucide-react';
import { api, formatRiyadh } from '../api';
import { Button } from '../naf/ui/button';
import { RailItem } from '../naf/ui/app-shell';

/* الإشعارات زرٌّ واحد وموضعه يتبع العرض (naf-terms.md «موضع الإشعارات»):
   على الشاشة الواسعة في الترويسة (naf-only-desktop)، وعلى الجوال في الشريط
   السفلي قبل «الإعدادات» (naf-only-mobile). حالةٌ واحدة يتقاسمها الزرّان،
   ولوحةٌ واحدة في الترويسة تفتحها أيّهما — فلا يتكرّر الجلب ولا اللوحة. */
type NotificationsState = {
  items: any[];
  unread: number;
  isOpen: boolean;
  toggle: (from: RefObject<HTMLElement>) => void;
  close: (refocus?: boolean) => void;
  load: () => void;
  headerRef: RefObject<HTMLButtonElement>;
  railRef: RefObject<HTMLAnchorElement>;
  panelRef: RefObject<HTMLDivElement>;
};

const NotificationsContext = createContext<NotificationsState | null>(null);

function useNotifications(): NotificationsState {
  const ctx = useContext(NotificationsContext);
  if (!ctx) throw new Error('NotificationsProvider مفقود حول الجرس');
  return ctx;
}

export function NotificationsProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<any[]>([]);
  const [unread, setUnread] = useState(0);
  const [isOpen, setOpen] = useState(false);
  const headerRef = useRef<HTMLButtonElement>(null);
  const railRef = useRef<HTMLAnchorElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  // الزرّ الذي فتح اللوحة — إليه يعود التركيز بعد Esc
  const openerRef = useRef<RefObject<HTMLElement> | null>(null);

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

  const close = (refocus = false) => {
    setOpen(false);
    if (refocus) openerRef.current?.current?.focus();
  };
  const toggle = (from: RefObject<HTMLElement>) => {
    openerRef.current = from;
    setOpen((v) => !v);
  };

  // النقر خارج اللوحة وخارج الزرّين يغلقها، وEsc يغلقها ويعيد التركيز إلى من فتحها.
  useEffect(() => {
    if (!isOpen) return;
    const onDown = (e: PointerEvent) => {
      const target = e.target as Node;
      const inside = [panelRef, headerRef, railRef].some((r) => r.current?.contains(target));
      if (!inside) close();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      close(true);
    };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [isOpen]);

  return (
    <NotificationsContext.Provider value={{ items, unread, isOpen, toggle, close, load, headerRef, railRef, panelRef }}>
      {children}
    </NotificationsContext.Provider>
  );
}

/** شارة العدّ — معزولةٌ اتجاهياً: بلا عزلٍ تقرؤه العربية «+9». */
function UnreadDot({ unread }: { unread: number }) {
  if (unread <= 0) return null;
  return <span className="notif-dot"><bdi>{unread > 9 ? '9+' : unread}</bdi></span>;
}

/** خانة الإشعارات في الشريط السفلي على الجوال، قبل «الإعدادات». */
export function NotificationRailItem() {
  const { unread, isOpen, toggle, railRef } = useNotifications();
  return (
    <RailItem
      ref={railRef}
      href="#"
      role="button"
      label="الإشعارات"
      aria-expanded={isOpen}
      className="naf-only-mobile"
      icon={
        <span style={{ position: 'relative', display: 'inline-flex' }}>
          <Bell size={24} aria-hidden="true" />
          <UnreadDot unread={unread} />
        </span>
      }
      onClick={(e) => {
        e.preventDefault();
        toggle(railRef);
      }}
    />
  );
}

// جرس الترويسة على الشاشة الواسعة، ومعه لوحة الإشعارات التي يفتحها الزرّان.
export default function NotificationBell() {
  const navigate = useNavigate();
  const { items, unread, isOpen, toggle, close, load, headerRef, panelRef } = useNotifications();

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
        ref={headerRef}
        type="button"
        className="naf-icon-btn naf-only-desktop"
        onClick={() => toggle(headerRef)}
        title="الإشعارات"
        aria-label="الإشعارات"
        aria-expanded={isOpen}
        style={{ position: 'relative' }}
      >
        <Bell size={20} />
        <UnreadDot unread={unread} />
      </button>
      {/* تبقى في الشجرة مطويّةً: الخروج حركةٌ تكتمل قبل أن تُخفى، والأنماط
          تتكفّل بالإخفاء من `data-state` (docs/naf-rail.md «الحركة في الهيكل»). */}
      <div ref={panelRef} className="naf-header-panel notif-panel" role="dialog" aria-label="الإشعارات" data-state={isOpen ? 'open' : 'closed'}>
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
    </>
  );
}
