import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useEffect, useState, type ReactNode } from 'react';
import {
  LayoutDashboard,
  FileText,
  PenLine,
  Calendar,
  Target,
  ListChecks,
  Newspaper,
  ChartColumn,
  MessageCircle,
  Settings,
  Search,
  ShieldCheck,
  Mails,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { useAuth } from '../auth';
import { canOpenSettings } from '../settingsAccess';
import { ROLE_LABELS, api } from '../api';
import NotificationBell, { NotificationRailItem, NotificationsProvider } from './NotificationBell';
import { NafLogo } from './brand/NafLogo';
import {
  AppShell,
  AppMain,
  AppHeader,
  HeaderStart,
  HeaderEnd,
  AppContent,
  Rail,
  RailItem,
  ShellBackdrop,
  MenuButton,
  PanelToggle,
  AccountMenu,
  useShell,
  type RailPlatform,
} from '../naf/ui/app-shell';
import { Input } from '../naf/ui/input';
import { SectionPanel, type PanelGroupKey, type PanelItem } from '../naf/ui/section-panel';

type NavItem = { to: string; label: string; icon: LucideIcon; show?: boolean };

function TopSearch() {
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  return (
    <form
      className="top-search"
      onSubmit={(e) => {
        e.preventDefault();
        if (q.trim()) navigate(`/search?q=${encodeURIComponent(q.trim())}`);
      }}
    >
      <Search size={20} className="top-search-icon" aria-hidden="true" />
      <Input className="top-search-input"
        placeholder="بحث في المحتوى والأخبار…"
        value={q}
        onChange={(e) => setQ(e.target.value)}
      />
    </form>
  );
}

/** يغلق الدرج عند الانتقال — وإلا بقي مفتوحاً فوق الشاشة الجديدة. */
function CloseDrawerOnNavigate() {
  const { setOpen } = useShell();
  const { pathname } = useLocation();
  useEffect(() => {
    setOpen(false);
  }, [pathname]);
  return null;
}

/**
 * منصات الشريط كما يعيدها المركز عبر خادمنا (docs/naf-rail.md). تُطلب مرّة
 * عند بناء الهيكل لا مع كل صفحة. وعند الفشل قائمةٌ فارغة: يُرسم الشريط
 * بأوّله وآخره وحدهما، ولا نخترع قائمةً ولا نحفظ نسخةً تعوّض.
 */
function useRailPlatforms(): RailPlatform[] {
  const [platforms, setPlatforms] = useState<RailPlatform[]>([]);
  useEffect(() => {
    let alive = true;
    api
      .get('/hub/rail')
      .then((r: { platforms?: RailPlatform[] }) => {
        if (alive && Array.isArray(r?.platforms)) setPlatforms(r.platforms);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);
  return platforms;
}

function ShellBody({ children }: { children: ReactNode }) {
  const { user, center, platform, picture, theme, setTheme, logout, can } = useAuth();
  const platforms = useRailPlatforms();
  // «كل المنصات» جذرُ المركز. بلا مركز لا تُعرض (homeHref فارغ).
  const platformsHref = center ? `${center.replace(/\/+$/, '')}/` : null;
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const canSettings = canOpenSettings(can);

  /* لوحة الأقسام SectionPanel من السجلّ (naf-section-panel): المنصة تمرّر
     الأقسام بمفاتيح المجموعات الأربع، والمكوّن يرتّبها ويكتب عناوينها —
     «مجموعات التنقّل» في naf-terms.md. ولوحةُ التحكم `home` خارجها: هي أوّل
     ما يُفتح ولا تنتمي إلى ما بعدها. والمجموعة الفارغة تسقط بعنوانها. */
  const groups: Record<PanelGroupKey, NavItem[]> = {
    content: [
      { to: '/posts', label: 'إدارة المحتوى', icon: FileText },
      { to: '/editor', label: 'إنشاء محتوى', icon: PenLine, show: can('draft.edit') },
      { to: '/calendar', label: 'التقويم', icon: Calendar },
      { to: '/campaigns', label: 'الحملات', icon: Target },
      { to: '/queue', label: 'طابور الاعتماد', icon: ListChecks, show: can('content.review') },
      { to: '/news', label: 'خلاصة الأخبار', icon: Newspaper },
    ],
    measurement: [{ to: '/analytics', label: 'التحليلات', icon: ChartColumn, show: can('analytics.view') }],
    communication: [
      { to: '/comments', label: 'التعليقات والرسائل', icon: MessageCircle, show: can('comments.manage') },
      { to: '/newsletters', label: 'النشرات والمقالات', icon: Mails, show: can('newsletter.manage') },
      { to: '/subscribers', label: 'المشتركون', icon: Users, show: can('newsletter.manage') },
    ],
    // مجموعات naf-hr الثلاث لا تخصّ هذه المنصة: تبقى فارغةً فتسقط.
    self: [],
    people: [],
    operations: [],
    system: [
      { to: '/audit', label: 'سجل التدقيق', icon: ShieldCheck, show: can('audit.view') },
      { to: '/settings', label: 'الإعدادات', icon: Settings, show: canSettings },
    ],
  };

  const isActive = (to: string) => (to === '/' ? pathname === '/' : pathname === to || pathname.startsWith(`${to}/`));
  const toItem = (i: NavItem): PanelItem => ({ key: i.to, label: i.label, icon: i.icon, href: i.to, active: isActive(i.to) });
  const panelGroups = Object.fromEntries(
    (Object.keys(groups) as PanelGroupKey[]).map((k) => [
      k,
      groups[k].filter((i) => i.show === undefined || i.show).map(toItem),
    ]),
  ) as Partial<Record<PanelGroupKey, PanelItem[]>>;

  return (
    <NotificationsProvider>
      <CloseDrawerOnNavigate />

      <Rail
        homeHref={platformsHref}
        platforms={platforms}
        currentId={platform ?? undefined}
        mark={<NafLogo variant="mark" onSurface="deep" className="h-full" />}
      >
        {/* الإشعارات على الجوال هنا، وعلى الشاشة الواسعة في الترويسة — لا معاً. */}
        <NotificationRailItem />
        {/* «الإعدادات» في موضعين بقرار المالك (naf-terms.md «مجموعات التنقّل»):
            آخر الشريط وفي «النظام»، رابطان إلى الشاشة نفسها، ولمن يملكها وحده. */}
        {canSettings && (
          <RailItem
            href="/settings"
            label="الإعدادات"
            icon={<Settings size={24} aria-hidden="true" />}
            current={isActive('/settings')}
            onClick={(e) => {
              e.preventDefault();
              navigate('/settings');
            }}
          />
        )}
      </Rail>

      <SectionPanel
        title="منصة ناف"
        subtitle="لإدارة التسويق"
        home={toItem({ to: '/', label: 'لوحة التحكم', icon: LayoutDashboard })}
        groups={panelGroups}
        renderLink={(item, props) => (
          <Link to={item.href!} className={props.className} aria-current={props['aria-current']}>
            {props.children}
          </Link>
        )}
      />

      <AppMain>
        <AppHeader>
          <HeaderStart>
            <MenuButton />
            <PanelToggle />
            <TopSearch />
          </HeaderStart>
          <HeaderEnd>
            <NotificationBell />
            {/* الخروج داخل القائمة لا أيقونةً مفردة بجوار الجرس: كانت
                أيقونةً وحدها بلا نصّ، فتُقرأ سهماً غامضاً وتُنقر سهواً —
                وإنهاء الجلسة لا رجعة فيه. */}
            <AccountMenu
              name={user?.name}
              email={user?.email}
              role={user ? ROLE_LABELS[user.role_name] : undefined}
              avatarUrl={picture ?? undefined}
              theme={theme}
              onThemeChange={setTheme}
              onLogout={() => logout()}
            />
          </HeaderEnd>
        </AppHeader>
        <AppContent>{children}</AppContent>
      </AppMain>

      <ShellBackdrop />
    </NotificationsProvider>
  );
}

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <AppShell>
      <ShellBody>{children}</ShellBody>
    </AppShell>
  );
}
