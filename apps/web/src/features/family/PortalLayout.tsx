import { createContext, useContext, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Navigate, NavLink, Outlet, ScrollRestoration, useLocation, useNavigate, useParams } from 'react-router';
import * as m from 'motion/react-m';
import { Button as AriaButton } from 'react-aria-components';
import { Bell, BookOpenText, CalendarDays, Check, FlaskConical, House, Moon, ShieldCheck, type LucideIcon } from 'lucide-react';
import { Avatar, Modal, SegmentedControl, cx } from '@semear/ui';
import { motion as tokens } from '@semear/tokens';
import { api, qk, type DemoProfile, type FamilyHome } from '../../lib/api';
import { useSchoolContext } from '../../lib/hooks';
import { firstName } from '../../lib/format';
import { useSession } from '../../app/session';
import { PROFILE_OPTIONS } from '../../app/profiles';
import { SchoolLogo } from '../../brand/SchoolLogo';
import { viewTransitions } from '../../lib/view-transitions';
import s from './Portal.module.css';

interface PortalValue {
  home: FamilyHome | undefined;
  childId: string | undefined;
  /** Troca o filho em foco: tema, cartões e a seção aberta passam a ser dele. */
  setChildId: (id: string) => void;
  /** Celular: ponto da barra superior onde a página publica o título curto e as ações (como no app da equipe). */
  barSlot: HTMLElement | null;
}
const PortalContext = createContext<PortalValue | null>(null);
export function usePortal() {
  const ctx = useContext(PortalContext);
  if (!ctx) throw new Error('usePortal fora do PortalLayout');
  return ctx;
}

/** Tema de cada filho (azul da escola primeiro). A cor nunca é a única pista: o nome sempre acompanha. */
const childThemes = ['azul', 'verde', 'roxo', 'coral'] as const;
export const indexOf = (home: FamilyHome | undefined, id: string | undefined) => Math.max(0, home?.children.findIndex((c) => c.student.id === id) ?? 0);

/** Portal das famílias: visual próprio, leve e acolhedor, pensado primeiro para o celular. */
export function PortalLayout() {
  const { can, profile, setProfile, displayName } = useSession();
  const navigate = useNavigate();
  const params = useParams();
  const { pathname } = useLocation();
  const { data: ctx } = useSchoolContext();
  const home = useQuery({ queryKey: qk.familyHome, queryFn: api.getFamilyHome, enabled: can('portal.view') });
  const [selected, setSelected] = useState<string>();
  const [accountOpen, setAccountOpen] = useState(false);
  const [kidsOpen, setKidsOpen] = useState(false);
  const [barSlot, setBarSlot] = useState<HTMLElement | null>(null);
  // Sentido da troca (1 = próximo filho, -1 = anterior; 0 = nenhuma troca ainda): o conteúdo entra
  // deslizando desse lado. Sem troca, nem remonta nem anima — competiria com a transição entre páginas.
  const [dir, setDir] = useState(0);

  // O filho da URL (boletim/frequência) passa a ser o filho selecionado (ajuste durante a renderização).
  if (params.alunoId && params.alunoId !== selected) setSelected(params.alunoId);

  if (!can('portal.view')) return <Navigate to="/" replace />;
  const childId = selected ?? home.data?.children[0]?.student.id;
  const kids = home.data?.children ?? [];
  const section = /^\/familia\/[^/]+\/(boletim|frequencia)/.exec(pathname)?.[1];
  const choose = (id: string) => {
    if (id === childId) return;
    setDir(indexOf(home.data, id) > indexOf(home.data, childId) ? 1 : -1);
    // No boletim/frequência, a troca mantém a seção aberta para o outro filho.
    if (section) navigate(`/familia/${id}/${section}`);
    else setSelected(id);
  };

  const nav: { to: string; label: string; icon: LucideIcon; end?: boolean }[] = [
    { to: '/familia', label: 'Início', icon: House, end: true },
    { to: childId ? `/familia/${childId}/boletim` : '/familia', label: 'Boletim', icon: BookOpenText },
    { to: childId ? `/familia/${childId}/frequencia` : '/familia', label: 'Frequência', icon: CalendarDays },
    { to: '/familia/avisos', label: 'Avisos', icon: Bell },
  ];
  const current = kids.find((c) => c.student.id === childId);
  const period = ctx?.periods.find((p) => p.id === ctx.currentPeriodId);
  const switchProfile = (p: DemoProfile) => {
    setProfile(p);
    setAccountOpen(false);
    navigate('/', { replace: true });
  };

  /** Mesmos itens no topo (desktop) e no dock (celular); com mais de um filho, o último item troca o filho. */
  const navItems = (dock: boolean) => (
    <>
      {nav.map(({ to, label, icon: Icon, end }) => (
        <NavLink key={label} to={to} end={end} className={({ isActive }) => cx(dock ? s.tabItem : s.topLink, isActive && s.active)} viewTransition={viewTransitions}>
          {({ isActive }) => (
            <>
              {isActive && <m.span layoutId={dock ? 'portal-dock' : 'portal-top'} className={s.pill} transition={tokens.spring.snappy} />}
              <span className={s.navIcon}>
                <Icon aria-hidden size={dock ? 22 : 18} strokeWidth={isActive ? 2.2 : 1.8} />
              </span>
              <span className={s.navLabel}>{label}</span>
            </>
          )}
        </NavLink>
      ))}
      {kids.length > 1 && current && (
        <AriaButton className={cx(dock ? s.tabItem : s.topLink, s.kidTab)} aria-haspopup="dialog" aria-label={`Trocar filho(a): ${firstName(current.student.name)}`} onPress={() => setKidsOpen(true)}>
          <span className={s.navIcon} aria-hidden>
            <Avatar name={current.student.name} seed={current.student.id} size={dock ? 24 : 26} />
          </span>
          <span className={s.navLabel}>{firstName(current.student.name)}</span>
        </AriaButton>
      )}
    </>
  );

  return (
    <PortalContext.Provider value={{ home: home.data, childId, setChildId: choose, barSlot }}>
      <div className={cx(s.portal, s[`kid-${childThemes[indexOf(home.data, childId) % childThemes.length]}`])}>
        <a href="#conteudo" className="skip-link">
          Pular para o conteúdo
        </a>
        <div className={s.statusBar} aria-hidden />
        <header className={cx(s.top, 'no-print')}>
          <NavLink to="/familia" end className={s.brand} viewTransition={viewTransitions}>
            <SchoolLogo variant="mark" size={40} />
            <span className={s.brandText}>
              <strong>Portal da Família</strong>
              <small>{ctx?.institution.shortName ?? ' '}</small>
            </span>
          </NavLink>
          <nav className={s.topNav} aria-label="Portal da família">
            {navItems(false)}
          </nav>
          <span ref={setBarSlot} className={s.barSlot} />
          {/* Um ícone só na barra: o perfil, com o selo de protótipo preso a ele (ADR-0011, adendo de 17/12/2026). */}
          <AriaButton className={s.me} aria-label="Conta e perfil de demonstração — protótipo com dados fictícios" onPress={() => setAccountOpen(true)}>
            <span aria-hidden className={s.avatarWrap}>
              <Avatar name={displayName} seed={profile} size={34} />
              <span className={s.protoDot}>
                <FlaskConical size={10} strokeWidth={2.4} />
              </span>
            </span>
          </AriaButton>
        </header>

        <main id="conteudo" className={s.main} tabIndex={-1}>
          <m.div key={dir ? childId : 'inicio'} initial={dir ? { opacity: 0, x: dir * 32 } : false} animate={{ opacity: 1, x: 0 }} transition={tokens.spring.gentle}>
            <Outlet />
          </m.div>
        </main>

        <nav className={cx(s.dock, 'no-print')} aria-label="Portal da família (móvel)">
          {navItems(true)}
        </nav>

        <Modal isOpen={kidsOpen} onOpenChange={setKidsOpen} title="Escolher filho(a)" size="sm">
          <ul className={s.pickList}>
            {kids.map((c) => {
              const on = c.student.id === childId;
              return (
                <li key={c.student.id}>
                  <button
                    type="button"
                    className={s.pickItem}
                    aria-current={on || undefined}
                    onClick={() => {
                      choose(c.student.id);
                      setKidsOpen(false);
                    }}
                  >
                    <span aria-hidden>
                      <Avatar name={c.student.name} seed={c.student.id} size={40} />
                    </span>
                    <span>
                      <strong>{c.student.name}</strong>
                      <small>
                        {c.className}, {c.shift}
                      </small>
                    </span>
                    {on && (
                      <span className={s.pickTag}>
                        <Check aria-hidden size={16} /> Selecionado(a)
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </Modal>

        <Modal isOpen={accountOpen} onOpenChange={setAccountOpen} title="Conta de demonstração" size="sm">
          <div className={s.account}>
            <div className={s.accountUser}>
              <Avatar name={displayName} seed={profile} size={56} />
              <span>
                <strong>{home.data?.guardianName ?? displayName}</strong>
                <small>
                  Responsável, {kids.length} {kids.length === 1 ? 'filho(a) vinculado(a)' : 'filhos(as) vinculados(as)'}
                </small>
              </span>
            </div>
            <div className={s.accountRow}>
              <span>Visualizar como</span>
              <SegmentedControl<DemoProfile> label="Perfil de demonstração" value={profile} onChange={switchProfile} options={PROFILE_OPTIONS} />
            </div>
            {/* Preferências ainda não implementadas: aparecem como "Em breve", sem controle falso (AGENTS.md §4). */}
            <section aria-labelledby="portal-prefs">
              <h3 id="portal-prefs" className={s.accountHeading}>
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
            <p className={s.accountNote}>
              <ShieldCheck aria-hidden size={18} />
              <span>
                Você vê apenas os seus filhos e somente boletins já publicados pela escola. Termos de uso e política de privacidade serão apresentados aqui no primeiro acesso (em definição com a escola).
              </span>
            </p>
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
    </PortalContext.Provider>
  );
}
