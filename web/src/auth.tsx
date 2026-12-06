import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { api } from './api';
import {
  applyAppearance,
  parseAppearance,
  readCachedAppearance,
  type AppearancePrefs,
} from './naf/ui/appearance-settings';
import type { ThemeChoice } from './naf/ui/theme-toggle';

export type User = {
  id: string;
  name: string;
  email: string;
  role_name: 'writer' | 'marketing_manager' | 'general_manager';
};

type AuthState = {
  user: User | null;
  permissions: Record<string, boolean>;
  /** عنوان المركز (`AUTH_ISSUER`) لزرّ «كل المنصات» — null حين لا مركز. */
  center: string | null;
  /** معرّف المنصة لدى المركز (`PLATFORM_ID`) — يعلّمها شريط المنصات بأنها الحالية. */
  platform: string | null;
  /** صورة العضو من رمز المركز (`picture`) — null حين لا صورة له. */
  picture: string | null;
  /** الوضع كما في حساب القارئ في naf-id — يُمرَّر إلى AccountMenu. */
  theme: ThemeChoice;
  /** يطبّق الوضع فوراً ثم يكتبه في الحساب. لا نسخة تُحفظ في المنصة. */
  setTheme: (theme: ThemeChoice) => void;
  loading: boolean;
  refresh: () => Promise<void>;
  logout: () => void;
  can: (key: string) => boolean;
};

const AuthContext = createContext<AuthState>(null as any);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [permissions, setPermissions] = useState<Record<string, boolean>>({});
  const [center, setCenter] = useState<string | null>(null);
  const [platform, setPlatform] = useState<string | null>(null);
  const [picture, setPicture] = useState<string | null>(null);
  // يبدأ بما طبّقه سطر الإقلاع من نسخة المتصفّح، ثم يغلبه ما في الحساب.
  const [appearance, setAppearance] = useState<AppearancePrefs>(() => readCachedAppearance());
  const appearanceRef = useRef(appearance);
  appearanceRef.current = appearance;

  /* ═══ المظهر من حساب القارئ — docs/naf-appearance.md ═══

     المصدر حسابه في المركز لا هذه المنصة: الوضع والزجاج وألوان الخلفية
     سجلٌّ واحد يسري في المنصات كلها. المنصة تقرؤه وتطبّقه، وتكتب الوضع
     وحده، ولا تحفظ نسخةً خاصة بها — ما يكتبه applyAppearance في المتصفّح
     ذاكرةٌ مؤقتة لمنع الوميض لا مصدر. */
  function applyAccountAppearance(value: unknown) {
    const prefs = parseAppearance(value);
    applyAppearance(prefs);
    setAppearance(prefs);
  }

  async function readAccountAppearance() {
    try {
      const r = await api.get<{ appearance: unknown }>('/hub/appearance');
      if (r?.appearance) applyAccountAppearance(r.appearance);
    } catch {
      // المركز غير متاح — يبقى المطبَّق، والقراءة التالية تعيد ما في الحساب.
    }
  }

  function setTheme(theme: ThemeChoice) {
    // يُطبَّق أولاً: لا ينتظر القارئ الشبكة ليرى ما اختاره. وإن فشلت الكتابة
    // بقي مطبَّقاً في هذه الصفحة، والقراءة التالية من الحساب تعيد ما فيه.
    const next = { ...appearanceRef.current, theme };
    applyAppearance(next);
    setAppearance(next);
    api.put('/hub/appearance', { theme }).catch(() => {});
  }
  const [loading, setLoading] = useState(true);

  async function refresh() {
    // صفحة الرفض لا تسأل عن العضو عند الإقلاع. هي عامة فتُحمَّل اللوحة
    // عليها بلا جلسة؛ ولو سألت `/api/me` لردّ الوسيط ٤٠١ فحوّل إلى المركز،
    // فيسقط الاستقبال، فيعود إلى الرفض — دورة لا تُقرأ فيها الرسالة أصلاً.
    if (window.location.pathname === '/denied') {
      setLoading(false);
      return;
    }
    try {
      const me = await api.get('/auth/me');
      setUser(me.user);
      setPermissions(me.permissions || {});
      setCenter(me.center || null);
      setPlatform(me.platform || null);
      setPicture(me.picture ?? null);
      // الحقل `appearance` في رمز المركز ← parseAppearance ← applyAppearance،
      // قبل أن يُرسم الهيكل (يُرسم بعد انتهاء التحميل). ورمزٌ بلا الحقل
      // يُقرأ حسابه من المركز مباشرةً.
      if (me.appearance) applyAccountAppearance(me.appearance);
      else void readAccountAppearance();
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    refresh();
  }, []);

  // العودة إلى الصفحة تعيد قراءة الحساب: قارئٌ غيّر الوضع في منصةٍ أخرى ثم
  // عاد يجد هذه على اختياره الجديد.
  useEffect(() => {
    if (!user) return;
    const onVisible = () => {
      if (document.visibilityState === 'visible') void readAccountAppearance();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [user]);

  function logout() {
    // الخروج خارج بادئة `/api` — مسجَّل قبل الحارس ليعمل لمن جلسته انتهت.
    //
    // ═══ تنقّلٌ كامل بـ POST، لا نداء `fetch` ثم قفزة ═══
    //
    // كان: `fetch` يقرأ الوجهة من `next` في الردّ، فإن تعذّر النداء أو لم
    // يُقرأ جسمه بقيت الوجهة الجذر. والجذر محميّ، فيحوّله الحارس إلى المركز،
    // وجلسة المركز لم تُمسّ فتُصدر رمزاً جديداً — فيعود الخارجُ إلى الشاشة
    // التي خرج منها. أي أن كل فشلٍ في ذلك النداء، أياً كان سببه، يُخرج
    // بالمستخدم إلى المشهد نفسه بالضبط: «ضغطتُ خروج فبقيتُ مكاني».
    //
    // ومسارُ التنقّل لا يمرّ بشيء من ذلك: الخادم يردّ التنقّل بـ٣٠٢ إلى
    // المركز مباشرةً — لا جسم يُقرأ ولا وجهة تُستنتج ولا احتياطيّ يخطئ.
    // ويعمل ولو لم يصل الردّ أصلاً، لأن المتصفّح هو من يتنقّل لا الشيفرة.
    //
    // و`POST` لا `GET`: رابطٌ يُخرج صاحبَه بمجرّد فتحه تكفي صورةٌ في صفحة
    // لتشغيله.
    const form = document.createElement('form');
    form.method = 'POST';
    form.action = '/auth/logout';
    document.body.appendChild(form);
    form.submit();
  }

  const can = (key: string) => !!permissions[key];

  return (
    <AuthContext.Provider value={{ user, permissions, center, platform, picture, theme: appearance.theme, setTheme, loading, refresh, logout, can }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
