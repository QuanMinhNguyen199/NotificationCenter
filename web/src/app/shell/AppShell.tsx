import { BarChart3, CalendarClock, Inbox, LogOut, PanelLeftClose, PanelLeftOpen, Send, Store, UserCog } from 'lucide-react';
import { useAuth } from '@/features/auth/authContext';
import { Avatar, AvatarFallback } from '@/shared/ui/avatar';
import { Label } from '@/shared/ui/label';
import { Popover, PopoverContent, PopoverTrigger } from '@/shared/ui/popover';
import { RadioGroup, RadioGroupItem } from '@/shared/ui/radio-group';
import { AnimatePresence, m } from 'motion/react';
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { buildHash, useRoute, type RoutePath } from '@/shared/lib/router';
import { useBreakpoint, useReducedMotion } from '@/shared/lib/useMedia';
import { DEMO_ACCOUNTS } from '@/shared/demo/demoContext';
import { ROLE_LABEL, initials, teamName, useDemo, usePermissions, useStaff } from '@/shared/demo/useDemo';
import { useGuard } from '@/shared/lib/guardContext';
import { DUR, tween } from '@/shared/lib/motion';
import { useOverlayOpen } from '@/shared/lib/overlay';
import { readPinned, savePinned } from '@/shared/lib/sidebarPref';
import { NotificationBell } from '@/features/routing/NotificationBell';
import { useOpenCaseCount } from '@/features/routing/useRouting';
import { FEATURES } from '@/shared/lib/features';
import { APP_NAME } from '@/shared/data/branding';
import { watchTableLabels } from './tableLabels';

const WIDTH = 272;
const PEEK_OPEN_DELAY = 120;
const PEEK_CLOSE_DELAY = 260;

// Icon theo việc của từng màn: Thiết lập chủ yếu là lịch rà soát và khung gửi; Tài khoản là phân quyền.
// short: nhãn ngắn cho thanh điều hướng dưới trên mobile.
const ALL_NAV: { path: RoutePath; label: string; short: string; icon: ReactNode }[] = [
  { path: '/thong-ke', label: 'Thống kê', short: 'Thống kê', icon: <BarChart3 className="size-5" /> },
  { path: '/quan-ly-hkd', label: 'Quản lý HKD', short: 'HKD', icon: <Store className="size-5" /> },
  { path: '/gui-thong-bao', label: 'Thông báo', short: 'Thông báo', icon: <Send className="size-5" /> },
  { path: '/chuyen-tuyen', label: 'Chuyển tuyến', short: 'Chuyển tuyến', icon: <Inbox className="size-5" /> },
  { path: '/thiet-lap', label: 'Thiết lập', short: 'Thiết lập', icon: <CalendarClock className="size-5" /> },
  { path: '/tai-khoan', label: 'Tài khoản', short: 'Tài khoản', icon: <UserCog className="size-5" /> },
];

/** Thư viện mẫu và Kênh gửi nằm trong các tab theo quyền; Tài khoản chỉ lãnh đạo thấy. */
function useNavItems() {
  const { canViewAccounts } = usePermissions();
  const allowed: Partial<Record<RoutePath, boolean>> = { '/tai-khoan': canViewAccounts, '/chuyen-tuyen': FEATURES.routing };
  return ALL_NAV.filter((n) => allowed[n.path] ?? true);
}

// Logo Thuế thành phố Hà Nội (logo/images.jpg, cắt tròn nền trong suốt ở public/).
// Bấm logo về trang Thống kê (qua điều hướng có chặn rời màn khi còn thay đổi chưa lưu).
function Brand({ size = 32, onHome }: { size?: number; onHome: () => void }) {
  return (
    <a
      className="brand"
      href={buildHash('/thong-ke')}
      aria-label={`${APP_NAME}, về trang Thống kê`}
      onClick={(e) => {
        e.preventDefault();
        onHome();
      }}
    >
      {/* data-shared-logo: đích hạ cánh của logo khi chuyển cảnh từ màn đăng nhập (auth/AuthGate). */}
      <img className="mark" data-shared-logo src={`${import.meta.env.BASE_URL}logo-thue-ha-noi.png`} width={size} height={size} alt="" />
      <span className="brand__text">
        <span className="brand__name">{APP_NAME}</span>
        <span className="brand__org">Thuế thành phố Hà Nội</span>
      </span>
    </a>
  );
}

/* ---------- Tài khoản (kèm chọn tài khoản xem thử của bản thiết kế) ---------- */

const roleLine = (role: keyof typeof ROLE_LABEL, team: string | null) => (team ? `${ROLE_LABEL[role]} · ${teamName(team)}` : ROLE_LABEL[role]);

function Account({ compact, more }: { compact?: boolean; more?: { label: string; onGo: () => void }[] }) {
  const { userId, setUserId } = useDemo();
  const staff = useStaff();
  const { user } = usePermissions();
  const { signOut } = useAuth();
  const { confirmLeave } = useGuard();
  const panel = (
    <div className="account-panel">
      <p className="account-panel__name">{user.name}</p>
      <p className="account-panel__title">Tài khoản xem thử</p>
      <RadioGroup value={userId} onValueChange={(v) => setUserId(v as (typeof DEMO_ACCOUNTS)[number])} className="account-panel__roles" aria-label="Tài khoản xem thử">
        {DEMO_ACCOUNTS.map((id) => {
          const s = staff.find((x) => x.id === id)!;
          return (
            <div key={id} className="flex min-h-11 items-center gap-2">
              <RadioGroupItem value={id} id={`demo-${id}`} />
              <Label htmlFor={`demo-${id}`} className="account-panel__option font-normal">
                <span>{s.name}</span>
                <small>{roleLine(s.role, s.team)}</small>
              </Label>
            </div>
          );
        })}
      </RadioGroup>
      {more && more.length > 0 && (
        <nav className="account-panel__more" aria-label="Màn khác">
          {more.map((m) => (
            <button key={m.label} type="button" onClick={m.onGo}>{m.label}</button>
          ))}
        </nav>
      )}
      <button type="button" className="account-panel__signout" onClick={() => confirmLeave(signOut)}>
        <LogOut className="size-4" aria-hidden="true" />
        Đăng xuất
      </button>
    </div>
  );
  return (
    <Popover>
      <PopoverTrigger asChild>
      <button type="button" className="account" aria-label={`Tài khoản ${user.name}, ${roleLine(user.role, user.team)}`}>
        <Avatar className="size-8">
          <AvatarFallback className="account__avatar">{initials(user.name)}</AvatarFallback>
        </Avatar>
        {!compact && (
          <span className="account__text">
            <span className="account__name">{user.name}</span>
            <span className="account__role">{roleLine(user.role, user.team)}</span>
          </span>
        )}
      </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-64">
        {panel}
      </PopoverContent>
    </Popover>
  );
}

/* ---------- Sidebar: mở cố định, hoặc ẩn hẳn và trượt ra khi rê chuột (hover-peek) ---------- */

function useNav() {
  const { path, navigate } = useRoute();
  const { confirmLeave } = useGuard();
  return { path, go: (to: RoutePath, after?: () => void) => (to === path ? after?.() : confirmLeave(() => (navigate(to), after?.()))) };
}

export default function AppShell({ children }: { children: ReactNode }) {
  const bp = useBreakpoint();
  const overlayOpen = useOverlayOpen();
  const reduced = useReducedMotion();
  const { path, go } = useNav();
  const nav = useNavItems();
  const { user } = usePermissions();
  const openCases = useOpenCaseCount() * (FEATURES.routing ? 1 : 0);
  // Số ca Mới cạnh mục Chuyển tuyến.
  const count = (to: RoutePath) => (to === '/chuyen-tuyen' && openCases > 0 ? <span className="nav-count" aria-hidden="true">{openCases > 99 ? '99+' : openCases}</span> : null);
  // Số đọc cho trình đọc màn hình, đặt ngoài vùng aria-hidden.
  const srCount = (to: RoutePath) => (to === '/chuyen-tuyen' && openCases > 0 ? <span className="sr-only">, {openCases} ca mới</span> : null);
  // Tài khoản bị tạm khóa: không hiện dữ liệu.
  const content = user.active ? children : <p className="locked-note" role="status">Tài khoản {user.name} đang tạm khóa. Liên hệ lãnh đạo cơ sở để mở lại.</p>;
  const canPin = bp === 'desktop';
  useEffect(() => {
    document.documentElement.dataset.bp = bp;
  }, [bp]);
  // Nhãn cột cho bảng nhỏ khi xếp dọc trên mobile.
  useEffect(() => {
    const main = document.getElementById('main');
    return main ? watchTableLabels(main) : undefined;
  }, [bp]);
  const [pinnedPref, setPinnedPref] = useState(readPinned);
  const pinned = canPin && pinnedPref;
  const [peek, setPeek] = useState(false);
  const [byClick, setByClick] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  const asideRef = useRef<HTMLElement>(null);
  // Ô trắng mục đang chọn: một phần tử duy nhất, đo vị trí mục đang chọn rồi trượt bằng CSS transform
  // (thay layoutId của motion — đo lại layout mỗi lần đổi màn gây khựng, đo 10/11/2026).
  const navRef = useRef<HTMLElement>(null);
  const pillRef = useRef<HTMLSpanElement>(null);
  const pillPlaced = useRef(false);
  useLayoutEffect(() => {
    const nav = navRef.current;
    const pill = pillRef.current;
    if (!nav || !pill) return;
    const item = nav.querySelector<HTMLElement>('.nav-item--active');
    if (!item) return void (pill.style.opacity = '0');
    if (!pillPlaced.current) pill.style.transition = 'none';
    pill.style.opacity = '1';
    pill.style.width = `${item.offsetWidth}px`;
    pill.style.height = `${item.offsetHeight}px`;
    pill.style.transform = `translate(${item.offsetLeft}px, ${item.offsetTop}px)`;
    if (!pillPlaced.current) {
      pillPlaced.current = true;
      requestAnimationFrame(() => (pill.style.transition = ''));
    }
  }, [path, nav.length, bp]);
  const openerRef = useRef<HTMLButtonElement>(null);

  const visible = pinned || peek;
  const floating = !pinned && peek;
  // Logo dẫn về Thống kê; thanh bên đang mở dạng phủ thì đóng lại sau khi chuyển.
  const home = () => go('/thong-ke', floating ? () => (setPeek(false), setByClick(false)) : undefined);

  const schedule = useCallback((next: boolean, delay: number) => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setPeek(next), delay);
  }, []);
  const close = useCallback(() => {
    window.clearTimeout(timer.current);
    setPeek(false);
    setByClick(false);
  }, []);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  useEffect(() => {
    if (!floating) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      close();
      openerRef.current?.focus();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [floating, close]);

  const setPinned = (v: boolean) => {
    setPinnedPref(v);
    close();
    savePinned(v);
  };

  const hoverOpen = (e: React.PointerEvent) => e.pointerType === 'mouse' && !pinned && schedule(true, PEEK_OPEN_DELAY);
  const hoverClose = (e: React.PointerEvent) => e.pointerType === 'mouse' && !pinned && !byClick && schedule(false, PEEK_CLOSE_DELAY);
  // Desktop: bấm nút mở = ghim. Tablet không đủ chỗ để ghim nên bấm = mở dạng phủ, chạm ra ngoài để đóng.
  const onOpener = () => (canPin ? setPinned(true) : (setByClick(true), setPeek(true), requestAnimationFrame(() => asideRef.current?.querySelector('a')?.focus())));

  if (bp === 'mobile') {
    // Thanh dưới chỉ vừa 5 mục ở 375px; mục còn lại nằm trong bảng tài khoản.
    const bottom = nav.slice(0, 5);
    const more = nav.slice(5).map((n) => ({ label: n.label, onGo: () => go(n.path) }));
    return (
      <div className={`shell shell--mobile${overlayOpen ? ' shell--overlay' : ''}`}>
        <header className="m-header">
          <Brand onHome={home} />
          <span className="m-header__actions">
            <NotificationBell />
            <Account compact more={more} />
          </span>
        </header>
        <main className="canvas" id="main">
          <div className="mobile-page-heading">
            <p className="mobile-page-heading__title">{nav.find((item) => item.path === path)?.label ?? 'Thống kê'}</p>
            <span className="mobile-page-heading__role">{ROLE_LABEL[user.role]}</span>
          </div>
          {content}
        </main>
        {!overlayOpen && (
          <nav className="bottom-nav" aria-label="Điều hướng chính">
            {bottom.map((item) => (
              <a
                key={item.path}
                href={buildHash(item.path)}
                className={`bottom-nav__item${item.path === path ? ' bottom-nav__item--active' : ''}`}
                aria-current={item.path === path ? 'page' : undefined}
                onClick={(e) => {
                  e.preventDefault();
                  go(item.path);
                }}
              >
                <span className="bottom-nav__icon" aria-hidden="true">{item.icon}{count(item.path)}</span>
                <span>{item.short}</span>{srCount(item.path)}
              </a>
            ))}
          </nav>
        )}
      </div>
    );
  }

  const transition = reduced ? { duration: 0 } : tween(DUR.overlay);

  return (
    <div className={`shell${pinned ? ' shell--pinned' : ''}`} style={{ ['--rail' as string]: pinned ? `${WIDTH}px` : '0px' }}>
      <a className="skip-link" href="#main">
        Bỏ qua điều hướng
      </a>

      {/* Mép trái: rê chuột sát cạnh màn hình cũng mở thanh bên */}
      {!pinned && <div className="peek-edge" onPointerEnter={hoverOpen} onPointerLeave={hoverClose} aria-hidden="true" />}

      <AnimatePresence>
        {floating && byClick && (
          <m.div className="sidebar-scrim" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={transition} onClick={close} aria-hidden="true" />
        )}
      </AnimatePresence>

      <m.aside
        ref={asideRef}
        className={`sidebar${floating ? ' sidebar--floating' : ''}`}
        initial={false}
        animate={{ x: visible ? 0 : -WIDTH - 2 }}
        transition={transition}
        onPointerEnter={hoverOpen}
        onPointerLeave={hoverClose}
        onBlur={(e) => floating && !asideRef.current?.contains(e.relatedTarget as Node) && close()}
        inert={!visible}
        aria-label="Điều hướng chính"
      >
        <div className="sidebar__brand">
          <Brand size={36} onHome={home} />
          {canPin && (
            <button
              type="button"
              className="icon-btn"
              onClick={() => setPinned(!pinned)}
              aria-label={pinned ? 'Thu gọn thanh bên' : 'Giữ thanh bên luôn mở'}
              title={pinned ? 'Thu gọn' : 'Giữ luôn mở'}
            >
              {pinned ? <PanelLeftClose className="size-[18px]" /> : <PanelLeftOpen className="size-[18px]" />}
            </button>
          )}
        </div>
        <nav className="sidebar__nav" aria-label="Điều hướng chính" ref={navRef}>
          <span ref={pillRef} className="nav-pill" aria-hidden="true" />
          {nav.map((item) => {
            const active = item.path === path;
            return (
              <m.a
                key={item.path}
                href={buildHash(item.path)}
                className={`nav-item${active ? ' nav-item--active' : ''}`}
                aria-current={active ? 'page' : undefined}
                onClick={(e) => {
                  e.preventDefault();
                  go(item.path, floating ? close : undefined);
                }}
                whileHover={reduced || active ? undefined : { y: -2 }}
                whileTap={reduced ? undefined : { y: 0 }}
                transition={tween(DUR.fast)}
              >
                <span aria-hidden="true" className="nav-item__icon">{item.icon}</span>
                <span className="nav-item__label">{item.label}</span>
                {count(item.path)}
                {srCount(item.path)}
              </m.a>
            );
          })}
        </nav>
      </m.aside>

      <div className="shell__main">
        <header className="topbar">
          <div className="topbar__left">
            {!pinned && (
              <>
                <button
                  ref={openerRef}
                  type="button"
                  className="icon-btn"
                  onClick={onOpener}
                  onPointerEnter={hoverOpen}
                  onPointerLeave={hoverClose}
                  aria-label={canPin ? 'Mở thanh bên' : 'Mở điều hướng'}
                  aria-expanded={peek}
                  title="Mở thanh bên"
                >
                  <PanelLeftOpen className="size-[18px]" />
                </button>
                <Brand onHome={home} />
              </>
            )}
          </div>
          <span className="topbar__actions">
            <NotificationBell />
            <Account />
          </span>
        </header>
        <main className="canvas" id="main">
          {content}
        </main>
      </div>
    </div>
  );
}
