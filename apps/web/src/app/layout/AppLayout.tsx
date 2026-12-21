import { Fragment, useState, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, Navigate, NavLink, Outlet, ScrollRestoration, useLocation, useNavigate } from 'react-router';
import { AnimatePresence } from 'motion/react';
import * as m from 'motion/react-m';
import { Button as AriaButton } from 'react-aria-components';
import { Bell, CalendarCheck, ChevronRight, ChevronsLeft, ClipboardCheck, ClipboardPen, FlaskConical, LayoutDashboard, Moon, School, Users, WifiOff, type LucideIcon, IdCard, CalendarDays, Landmark } from 'lucide-react';
import type { Permission } from '@semear/contracts';
import { Avatar, Modal, SegmentedControl, cx } from '@semear/ui';
import { motion as tokens } from '@semear/tokens';
import { useOnline, useSchoolContext } from '../../lib/hooks';
import { api, qk, type ClassSummary, type DemoProfile } from '../../lib/api';
import { useSession } from '../session';
import { SchoolLogo } from '../../brand/SchoolLogo';
import { STAGE_SHORT } from '../../components/ClassHeader';
import s from './AppLayout.module.css';
import { CrumbSlot } from '../../lib/crumb-slot';
import { viewTransitions } from '../../lib/view-transitions';
import { PROFILE_OPTIONS } from '../profiles';

const nav: { to: string; label: string; icon: LucideIcon; permission?: Permission; desktopOnly?: true }[] = [
  { to: '/painel', label: 'Painel', icon: LayoutDashboard, permission: 'dashboard.view' },
  { to: '/turmas', label: 'Turmas', icon: School },
  { to: '/revisao', label: 'Revisão', icon: ClipboardCheck, permission: 'reviewQueue.view' },
  // Cadastro é tarefa de secretaria, feita no computador primeiro (decisão do dono, 21/12/2026).
  { to: '/agenda', label: 'Agenda', icon: CalendarDays, permission: 'agenda.use' },
  { to: '/cadastros', label: 'Cadastros', icon: IdCard, permission: 'registry.manage', desktopOnly: true },
  { to: '/financeiro', label: 'Financeiro', icon: Landmark, permission: 'finance.manage', desktopOnly: true },
];

/**
 * Atalhos do docente no menu inferior: abrem direto a chamada, os boletins do trimestre ou os alunos da turma.
 * Com mais de uma turma, um painel curto pede a turma (um toque).
 */
type Shortcut = { id: 'chamada' | 'boletins' | 'alunos'; label: string; icon: LucideIcon; match: RegExp; to: (c: ClassSummary) => string };
const SHORTCUTS: Shortcut[] = [
  { id: 'chamada', label: 'Chamada', icon: CalendarCheck, match: /^\/turmas\/[^/]+\/chamada/, to: (c) => `/turmas/${c.group.id}/chamada` },
  { id: 'boletins', label: 'Boletins', icon: ClipboardPen, match: /^\/turmas\/[^/]+\/boletins/, to: (c) => `/turmas/${c.group.id}/boletins/${c.currentPeriod.id}` },
  { id: 'alunos', label: 'Alunos', icon: Users, match: /^\/(turmas\/[^/]+\/?$|alunos\/)/, to: (c) => `/turmas/${c.group.id}` },
];

export function AppLayout() {
  const { can, profile, setProfile, displayName } = useSession();
  const [crumbSlot, setCrumbSlot] = useState<HTMLElement | null>(null);
  const roleLabel = profile === 'gestor' ? 'Gestão escolar' : 'Docente';
  const navigate = useNavigate();
  const online = useOnline();
  const { data: ctx } = useSchoolContext();
  const items = nav.filter((n) => !n.permission || can(n.permission));
  const period = ctx?.periods.find((p) => p.id === ctx.currentPeriodId);

  // Contadores nas abas (padrão de app): fila de revisão e chamada de hoje pendente.
  const review = useQuery({ queryKey: qk.reviewQueue, queryFn: api.listReviewQueue, enabled: can('reviewQueue.view') });
  const classes = useQuery({ queryKey: qk.classes, queryFn: api.listClasses, enabled: profile === 'professor' || profile === 'gestor' });
  const pendingCalls = (classes.data ?? []).filter((c) => can('attendance.take', { classId: c.group.id }) && c.attendanceToday.status !== 'COMPLETED').length;
  const badges: Partial<Record<string, { count?: number; label: string }>> = {
    ...(review.data?.length ? { '/revisao': { count: review.data.length, label: `${review.data.length} na fila` } } : {}),
    ...(pendingCalls > 0 ? { [profile === 'professor' ? 'chamada' : '/turmas']: { label: pendingCalls === 1 ? '1 chamada pendente hoje' : `${pendingCalls} chamadas pendentes hoje` } } : {}),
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
  const { pathname } = useLocation();
  const [picker, setPicker] = useState<Shortcut | null>(null);
  // Menu inferior com 5 itens (decisão do dono, 21/12/2026): docente com Chamada e Boletins (Alunos fica dentro da turma);
  // gestão só com Chamada. A Agenda entra antes da Conta; na gestão, a Revisão sai do menu e é aberta pelo Painel.
  const shortcuts = profile === 'professor' ? SHORTCUTS.filter((sc) => sc.id !== 'alunos') : profile === 'gestor' ? SHORTCUTS.filter((sc) => sc.id === 'chamada') : [];
  const tabItems = items.filter((n) => !n.desktopOnly && !(profile === 'gestor' && n.to === '/revisao'));
  // Dentro de uma turma, o atalho abre direto a turma aberta, sem pedir para escolher.
  const here = pathname.match(/^\/turmas\/([^/]+)/)?.[1];
  const classesFor = (sc: Shortcut) =>
    (classes.data ?? []).filter((c) => (sc.id === 'chamada' ? can('attendance.view', { classId: c.group.id }) : sc.id === 'boletins' ? can('reportCard.edit', { classId: c.group.id }) : true));
  // Barra lateral recolhida: só em memória (nada é gravado no navegador — regra do projeto).
  const [rail, setRail] = useState(false);

  // Responsáveis usam somente o portal das famílias.
  if (can('portal.view')) return <Navigate to="/familia" replace />;

  const switchProfile = (p: DemoProfile) => {
    setProfile(p);
    setAccountOpen(false);
    navigate('/', { replace: true });
  };

  return (
    <div className={s.shell} data-rail={rail || undefined}>
        <a href="#conteudo" className="skip-link">
          Pular para o conteúdo
        </a>
        {/* Fundo sob a barra de status/notch quando o conteúdo rola por baixo. */}
        <div className={s.statusBar} aria-hidden />

        <aside className={cx(s.sidebar, 'no-print')} aria-label="Navegação principal">
          <NavLink to="/" className={s.brand} viewTransition={viewTransitions}>
            <span className={s.brandMark}>
              <SchoolLogo variant="mark" size={38} />
            </span>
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
            {/* Computador: a conta abre o mesmo painel do celular (perfil de demonstração e selo completo);
                o frasco âmbar preso ao avatar é o selo de protótipo sempre visível (ADR-0011, decisão do dono, 21/12/2026). */}
            <AriaButton
              className={s.userRow}
              aria-label={`${displayName}, ${roleLabel}: conta e perfil de demonstração — protótipo com dados fictícios`}
              aria-haspopup="dialog"
              onPress={() => setAccountOpen(true)}
            >
              <span className={s.avatarWrap} aria-hidden>
                <Avatar name={displayName} seed={profile} size={36} />
                <span className={s.protoDot}>
                  <FlaskConical size={9} strokeWidth={2.4} />
                </span>
              </span>
              <span className={s.user} aria-hidden>
                <strong>{displayName}</strong>
                <small>{roleLabel}</small>
              </span>
            </AriaButton>
            <AriaButton className={s.railToggle} onPress={() => setRail(!rail)} aria-label={rail ? 'Expandir menu' : 'Recolher menu'}>
              <ChevronsLeft aria-hidden size={18} />
              <span className={s.railLabel} aria-hidden>
                Recolher menu
              </span>
            </AriaButton>
          </div>
        </aside>

        {/* Barra superior só no computador: no celular não há cabeçalho (decisão do dono, 21/12/2026). */}
        <header className={cx(s.topbar, 'no-print')}>
          <div className={s.topText}>
            <span className={s.topTitle}>{ctx?.institution.name}</span>
            <div ref={setCrumbSlot} className={s.topCrumbs} />
          </div>
          {period && (
            <span className={s.periodChip}>
              <span className={s.periodLong}>{ctx?.schoolYears[0]?.label} · </span>
              {period.name}
            </span>
          )}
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
          <CrumbSlot.Provider value={crumbSlot}>
            <Outlet />
          </CrumbSlot.Provider>
        </main>

        <nav className={cx(s.tabBar, 'no-print')} aria-label="Navegação principal (móvel)">
          {[...tabItems.filter((n) => n.to !== '/agenda'), ...tabItems.filter((n) => n.to === '/agenda')].map(({ to, label, icon: Icon }) => (
            <Fragment key={to}>
              {/* Com atalhos, "Turmas" não acende nas subpáginas que têm atalho próprio. */}
              <NavLink to={to} className={({ isActive }) => cx(s.tabItem, isActive && !(to === '/turmas' && shortcuts.some((sc) => sc.match.test(pathname))) && s.tabActive)} viewTransition={viewTransitions}>
                {({ isActive }) => <TabContent icon={Icon} label={label} active={isActive && !(to === '/turmas' && shortcuts.some((sc) => sc.match.test(pathname)))} badge={badge(to)} />}
              </NavLink>
              {to === '/turmas' &&
                shortcuts.map((sc) => {
                  const list = classesFor(sc);
                  const target = list.find((c) => c.group.id === here) ?? (list.length === 1 ? list[0] : undefined);
                  const active = sc.match.test(pathname);
                  const content = <TabContent icon={sc.icon} label={sc.label} active={active} badge={badge(sc.id)} />;
                  return target ? (
                    <Link key={sc.id} to={sc.to(target)} className={cx(s.tabItem, active && s.tabActive)} aria-current={active ? 'page' : undefined} viewTransition={viewTransitions}>
                      {content}
                    </Link>
                  ) : (
                    <AriaButton key={sc.id} className={cx(s.tabItem, active && s.tabActive)} aria-haspopup="dialog" isDisabled={list.length === 0} onPress={() => setPicker(sc)}>
                      {content}
                    </AriaButton>
                  );
                })}
            </Fragment>
          ))}
          {/* A conta (com a logo) mora no menu inferior; o selo de protótipo (ADR-0011) fica preso a ele, sempre visível.
              O nome acessível começa pelo rótulo visível "Conta" (WCAG 2.5.3). */}
          <AriaButton className={s.tabItem} aria-label="Conta e perfil de demonstração — protótipo com dados fictícios" aria-haspopup="dialog" onPress={() => setAccountOpen(true)}>
            <span className={s.tabIconWrap} aria-hidden>
              {/* A logo da escola é o ícone da conta no celular (decisão do dono, 21/12/2026). */}
              <span className={s.avatarWrap}>
                <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" width={24} height={24} />
                <span className={s.protoDot}>
                  <FlaskConical size={9} strokeWidth={2.4} />
                </span>
              </span>
            </span>
            <span className={s.tabLabel} aria-hidden>
              Conta
            </span>
          </AriaButton>
        </nav>

        {/* Atalho do docente com várias turmas: escolher a turma leva direto ao destino. */}
        <Modal isOpen={!!picker} onOpenChange={(o) => !o && setPicker(null)} title={picker?.label ?? ''} description="Escolha a turma" size="sm">
          <ul className={s.pickList}>
            {picker &&
              classesFor(picker).map((c) => (
                <li key={c.group.id}>
                  <Link to={picker.to(c)} className={s.pickItem} viewTransition={viewTransitions} onClick={() => setPicker(null)}>
                    <span>
                      <strong>{c.group.name}</strong>
                      <small>
                        {STAGE_SHORT[c.stage.kind]}, {c.group.shift}
                      </small>
                    </span>
                    {picker.id === 'chamada' && c.attendanceToday.status !== 'COMPLETED' && <span className={s.pickTag}>Chamada pendente hoje</span>}
                    <ChevronRight aria-hidden size={18} />
                  </Link>
                </li>
              ))}
          </ul>
        </Modal>

        {/* Conta, troca de perfil e selo completo de protótipo (celular: menu inferior; computador: avatar da barra lateral). */}
        <Modal isOpen={accountOpen} onOpenChange={setAccountOpen} title="Conta de demonstração" size="sm">
          <div className={s.account}>
            <div className={s.accountUser}>
              <Avatar name={displayName} seed={profile} size={56} />
              <span>
                <strong>{displayName}</strong>
                <small>{roleLabel}</small>
              </span>
            </div>
            <div className={s.accountRow}>
              <span>Visualizar como</span>
              <SegmentedControl<DemoProfile> label="Perfil de demonstração" value={profile} onChange={switchProfile} options={PROFILE_OPTIONS} />
            </div>
            {/* Preferências ainda não implementadas: aparecem como "Em breve", sem controle falso (AGENTS.md §4). */}
            <section aria-labelledby="prefs-title">
              <h3 id="prefs-title" className={s.accountHeading}>
                Preferências
              </h3>
              <ul className={s.prefs}>
                <li>
                  <Moon aria-hidden size={18} /> <span>Modo noturno</span> <small>Em breve</small>
                </li>
                <li>
                  <Bell aria-hidden size={18} /> <span>Notificações</span> <small>Em breve</small>
                </li>
              </ul>
            </section>
            <div className={s.accountSchool}>
              <SchoolLogo size={44} title={`Logo do ${ctx?.institution.name ?? 'colégio'}`} />
              <span>
                <strong>{ctx?.institution.name}</strong>
                {period && (
                  <small>
                    {ctx?.schoolYears[0]?.label}, {period.name}
                  </small>
                )}
              </span>
            </div>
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
  );
}

function TabContent({ icon: Icon, label, active, badge }: { icon: LucideIcon; label: string; active: boolean; badge: ReactNode }) {
  return (
    <>
      {/* Pílula branca da aba ativa: desliza entre as abas do dock. */}
      {active && <m.span layoutId="tab-active" className={s.tabPill} transition={tokens.spring.snappy} />}
      <span className={s.tabIconWrap}>
        <Icon aria-hidden size={22} strokeWidth={active ? 2.2 : 1.8} />
        {badge}
      </span>
      <span className={s.tabLabel}>{label}</span>
    </>
  );
}
