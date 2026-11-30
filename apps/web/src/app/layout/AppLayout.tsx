import { useCallback, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, NavLink, Outlet, ScrollRestoration, useNavigate } from 'react-router';
import { AnimatePresence } from 'motion/react';
import * as m from 'motion/react-m';
import { Button as AriaButton } from 'react-aria-components';
import { CalendarRange, ChevronLeft, ClipboardCheck, FlaskConical, LayoutDashboard, School, WifiOff, type LucideIcon } from 'lucide-react';
import type { Permission } from '@semear/contracts';
import { Avatar, Modal, PrototypeBanner, SegmentedControl, cx } from '@semear/ui';
import { motion as tokens } from '@semear/tokens';
import { useOnline, useSchoolContext } from '../../lib/hooks';
import { api, qk, type DemoProfile } from '../../lib/api';
import { useSession } from '../session';
import { SchoolLogo } from '../../brand/SchoolLogo';
import { MobileHeaderContext, type MobileHeaderApi, type MobileHeaderState } from './mobile-header';
import s from './AppLayout.module.css';
import { viewTransitions } from '../../lib/view-transitions';

const nav: { to: string; label: string; icon: LucideIcon; permission?: Permission }[] = [
  { to: '/painel', label: 'Painel', icon: LayoutDashboard, permission: 'dashboard.view' },
  { to: '/turmas', label: 'Turmas', icon: School },
  { to: '/revisao', label: 'Revisão', icon: ClipboardCheck, permission: 'reviewQueue.view' },
];


const PROFILE_OPTIONS = [
  { id: 'gestor', label: 'Gestão' },
  { id: 'professor', label: 'Professor(a)' },
] as const;

export function AppLayout() {
  const { can, profile, setProfile, displayName } = useSession();
  const navigate = useNavigate();
  const online = useOnline();
  const { data: ctx } = useSchoolContext();
  const items = nav.filter((n) => !n.permission || can(n.permission));
  const period = ctx?.periods.find((p) => p.id === ctx.currentPeriodId);

  // Contadores nas abas (padrão de app): fila de revisão e chamada de hoje pendente.
  const review = useQuery({ queryKey: qk.reviewQueue, queryFn: api.listReviewQueue, enabled: can('reviewQueue.view') });
  const classes = useQuery({ queryKey: qk.classes, queryFn: api.listClasses, enabled: profile === 'professor' });
  const pendingCalls = (classes.data ?? []).filter((c) => can('attendance.take', { classId: c.group.id }) && c.attendanceToday.status !== 'COMPLETED').length;
  const badges: Partial<Record<string, { count?: number; label: string }>> = {
    ...(review.data?.length ? { '/revisao': { count: review.data.length, label: `${review.data.length} na fila` } } : {}),
    ...(pendingCalls > 0 ? { '/turmas': { label: pendingCalls === 1 ? '1 chamada pendente hoje' : `${pendingCalls} chamadas pendentes hoje` } } : {}),
  };
  const badge = (to: string) => {
    const b = badges[to];
    if (!b) return null;
    return (
      <>
        <span className={b.count ? s.badgeCount : s.badgeDot} aria-hidden>
          {b.count && (b.count > 99 ? '99+' : b.count)}
        </span>
        <span className="sr-only">, {b.label}</span>
      </>
    );
  };
  const [accountOpen, setAccountOpen] = useState(false);

  // Barra do celular: título/voltar publicados pela página, estado "título grande recolhido" e ponto das ações.
  const [header, setHeader] = useState<MobileHeaderState | null>(null);
  const [collapsed, setCollapsed] = useState(false);
  const [actionsSlot, setActionsSlot] = useState<HTMLElement | null>(null);
  const set = useCallback(
    (h: MobileHeaderState | null) =>
      setHeader((prev) => (prev?.title === h?.title && prev?.back?.to === h?.back?.to && prev?.back?.label === h?.back?.label ? prev : h)),
    [],
  );
  const headerApi = useMemo<MobileHeaderApi>(() => ({ set, setCollapsed, actionsSlot }), [set, actionsSlot]);

  const switchProfile = (p: DemoProfile) => {
    setProfile(p);
    setAccountOpen(false);
    navigate('/', { replace: true });
  };

  return (
    <MobileHeaderContext.Provider value={headerApi}>
      <div className={s.shell}>
        <a href="#conteudo" className="skip-link">
          Pular para o conteúdo
        </a>
        {/* Fundo sob a barra de status/notch quando o conteúdo rola por baixo. */}
        <div className={s.statusBar} aria-hidden />

        <div className={cx(s.banner, 'no-print')}>
          <PrototypeBanner>
            <span className={s.profileLabel}>Visualizar como</span>
            <SegmentedControl<DemoProfile> label="Perfil de demonstração" value={profile} onChange={switchProfile} options={PROFILE_OPTIONS} />
          </PrototypeBanner>
        </div>

        <aside className={cx(s.sidebar, 'no-print')} aria-label="Navegação principal">
          <NavLink to="/" className={s.brand} viewTransition={viewTransitions}>
            <SchoolLogo variant="mark" size={44} />
            <span className={s.brandText}>
              <strong>{ctx?.institution.shortName ?? ' '}</strong>
              <small>Semear · Boletins</small>
            </span>
          </NavLink>
          <nav>
            <ul className={s.navList}>
              {items.map(({ to, label, icon: Icon }) => (
                <li key={to}>
                  <NavLink to={to} className={({ isActive }) => cx(s.navItem, isActive && s.active)} viewTransition={viewTransitions}>
                    {({ isActive }) => (
                      <>
                        {isActive && <m.span layoutId="nav-active" className={s.navActiveBg} transition={tokens.spring.gentle} />}
                        <Icon aria-hidden size={20} className={s.navIcon} />
                        <span className={s.navLabel}>{label}</span>
                        {badge(to)}
                      </>
                    )}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>
          <div className={s.sidebarFoot}>
            <Avatar name={displayName} seed={profile} size={36} />
            <span className={s.user}>
              <strong>{displayName}</strong>
              <small>{profile === 'gestor' ? 'Gestão escolar' : 'Docente'}</small>
            </span>
          </div>
        </aside>

        <header className={cx(s.topbar, 'no-print')} data-topbar data-collapsed={collapsed || undefined}>
          {header?.back ? (
            <Link to={header.back.to} className={s.back} viewTransition={viewTransitions} aria-label={`Voltar para ${header.back.label}`}>
              <ChevronLeft aria-hidden size={24} />
              <span className={s.backLabel}>{header.back.label}</span>
            </Link>
          ) : (
            <NavLink to="/" className={s.mobileBrand} aria-label="Início" viewTransition={viewTransitions}>
              {/* Imagem decorativa (alt vazio): as letras do emblema não entram no nome "Início" do link (WCAG 2.5.3). */}
              <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" width={34} height={34} />
            </NavLink>
          )}
          <span className={s.topTitle}>{ctx?.institution.name}</span>
          <span className={s.barTitle} aria-hidden>
            {header?.title}
          </span>
          {period && (
            <span className={s.periodChip}>
              <span className={s.periodLong}>{ctx?.schoolYears[0]?.label} · </span>
              {period.name}
            </span>
          )}
          <span ref={setActionsSlot} className={s.barActions} />
          <AriaButton className={s.protoBadge} aria-label="Protótipo com dados fictícios — ver detalhes" onPress={() => setAccountOpen(true)}>
            <FlaskConical aria-hidden size={16} />
          </AriaButton>
          <AriaButton className={s.mobileAvatar} aria-label="Conta e perfil de demonstração" onPress={() => setAccountOpen(true)}>
            <span aria-hidden>
              <Avatar name={displayName} seed={profile} size={32} />
            </span>
          </AriaButton>
        </header>

        <AnimatePresence>
          {!online && (
            <m.div
              role="alert"
              className={s.offline}
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: tokens.duration.base }}
            >
              <WifiOff aria-hidden size={16} /> Você está sem conexão. Nada será salvo até a conexão voltar; seus registros continuam na tela.
            </m.div>
          )}
        </AnimatePresence>

        <main id="conteudo" className={s.main} tabIndex={-1}>
          <Outlet />
        </main>

        <nav className={cx(s.tabBar, 'no-print')} aria-label="Navegação principal (móvel)">
          {items.map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to} className={({ isActive }) => cx(s.tabItem, isActive && s.tabActive)} viewTransition={viewTransitions}>
              {({ isActive }) => (
                <>
                  <span className={s.tabIconWrap}>
                    {isActive && <m.span layoutId="tab-active" className={s.tabPill} transition={tokens.spring.snappy} />}
                    <Icon aria-hidden size={22} strokeWidth={isActive ? 2.2 : 1.8} className={s.tabIcon} />
                    {badge(to)}
                  </span>
                  <span>{label}</span>
                </>
              )}
            </NavLink>
          ))}
        </nav>

        {/* Celular: conta, troca de perfil e selo completo de protótipo num painel inferior. */}
        <Modal isOpen={accountOpen} onOpenChange={setAccountOpen} title="Conta de demonstração" size="sm">
          <div className={s.account}>
            <div className={s.accountSchool}>
              <SchoolLogo size={88} title={`Logo do ${ctx?.institution.name ?? 'colégio'}`} />
              <span>
                <strong>{ctx?.institution.name}</strong>
                <small>Semear · Boletins escolares</small>
              </span>
            </div>
            <div className={s.accountUser}>
              <Avatar name={displayName} seed={profile} size={48} />
              <span>
                <strong>{displayName}</strong>
                <small>{profile === 'gestor' ? 'Gestão escolar' : 'Docente'}</small>
              </span>
            </div>
            <div className={s.accountRow}>
              <span>Visualizar como</span>
              <SegmentedControl<DemoProfile> label="Perfil de demonstração" value={profile} onChange={switchProfile} options={PROFILE_OPTIONS} />
            </div>
            <ul className={s.accountFacts}>
              <li>
                <School aria-hidden size={18} /> {ctx?.institution.name}
              </li>
              {period && (
                <li>
                  <CalendarRange aria-hidden size={18} /> {ctx?.schoolYears[0]?.label} · {period.name}
                </li>
              )}
            </ul>
            <p className={s.protoNote}>
              <FlaskConical aria-hidden size={18} />
              <span>
                <strong>Protótipo com dados fictícios</strong> — sem validade oficial e sem autorização de produção. Nada é salvo no aparelho; recarregar a página restaura os dados de demonstração.
              </span>
            </p>
          </div>
        </Modal>
        <ScrollRestoration />
      </div>
    </MobileHeaderContext.Provider>
  );
}
