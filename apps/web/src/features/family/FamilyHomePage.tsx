import { Link } from 'react-router';
import * as m from 'motion/react-m';
import { Bell, BookOpen, BookOpenText, CalendarDays, ChevronRight, Clock3, GraduationCap, Palette, Pencil, Shapes, Sparkles, Star } from 'lucide-react';
import { Illustration } from '@semear/illustrations';
import { LoadingRegion, Skeleton, cx } from '@semear/ui';
import { motion as tokens } from '@semear/tokens';
import { useDocumentTitle, useSchoolContext } from '../../lib/hooks';
import { firstName, formatDayMonth, formatLongDay, formatPercent } from '../../lib/format';
import { viewTransitions } from '../../lib/view-transitions';
import { indexOf, usePortal } from './PortalLayout';
import { NoticeItem } from './NoticeItem';
import { EventDeck } from './EventDeck';
import s from './Family.module.css';

const greeting = (h = new Date().getHours()) => (h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite');
const shortPeriod = (name: string) => name.replace(' trimestre', ' tri.');
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Entrada escalonada dos blocos (desligada com "reduzir movimento"). */
const enter = (i: number) => ({
  initial: { opacity: 0, y: 14 },
  animate: { opacity: 1, y: 0 },
  transition: { ...tokens.spring.gentle, delay: 0.05 * i },
});

export function FamilyHomePage() {
  useDocumentTitle('Portal da Família');
  const { home, childId, setChildId } = usePortal();
  const { data: ctx } = useSchoolContext();
  const child = home?.children.find((c) => c.student.id === childId);

  if (!home || !child) {
    return (
      <LoadingRegion label="Carregando o portal">
        <Skeleton height={48} radius={8} />
        <Skeleton height={188} radius={12} />
        <Skeleton height={124} radius={10} />
      </LoadingRegion>
    );
  }
  const notices = home.notices.filter((n) => n.studentId === child.student.id);
  const events = home.events.filter((e) => e.studentIds.includes(child.student.id));
  const name = firstName(child.student.name);
  const kids = home.children;
  const at = indexOf(home, child.student.id);
  // Deslizar o cartão troca de filho(a); a troca no menu de navegação é o caminho acessível equivalente.
  const swipe = (offset: number) => {
    const next = kids[at + (offset < 0 ? 1 : -1)];
    if (Math.abs(offset) > 56 && next) setChildId(next.student.id);
  };
  const tiles = [
    {
      to: `/familia/${child.student.id}/boletim`,
      label: 'Boletim',
      icon: BookOpenText,
      value: child.latestReport ? shortPeriod(child.latestReport.periodName) : 'Em breve',
      meta: child.latestReport ? ['publicado', `em ${formatDayMonth(child.latestReport.publishedAt)}`] : ['nenhum', 'publicado'],
      short: child.latestReport ? `em ${formatDayMonth(child.latestReport.publishedAt)}` : 'nenhum',
    },
    {
      to: `/familia/${child.student.id}/frequencia`,
      label: 'Frequência',
      icon: CalendarDays,
      value: formatPercent(child.attendancePercent),
      meta: [child.absencesInPeriod === 0 ? 'sem faltas' : plural(child.absencesInPeriod, 'falta', 'faltas'), `no ${shortPeriod(child.currentPeriodName)}`],
      short: child.absencesInPeriod === 0 ? 'sem faltas' : plural(child.absencesInPeriod, 'falta', 'faltas'),
    },
    { to: '/familia/avisos', label: 'Avisos', icon: Bell, value: String(notices.length), meta: [notices.length === 1 ? 'aviso' : 'avisos', `de ${name}`], short: `de ${name}` },
  ];
  const decor = child.stageKind === 'INFANTIL' ? [Palette, Star, Shapes] : [Pencil, BookOpen, Sparkles];

  return (
    <div className={s.home}>
      <m.header className={s.greet} {...enter(0)}>
        <h1>
          {greeting()}, {firstName(home.guardianName)}!
        </h1>
        <p>{ctx ? formatLongDay(ctx.today) : ' '}</p>
      </m.header>

      {/* Eventos da escola: pilha de cartões para arrancar um a um. */}
      {events.length > 0 && (
        <m.div className={s.deckTop} {...enter(1)}>
          <EventDeck key={child.student.id} events={events} />
        </m.div>
      )}

      <div className={s.columns}>
        <div className={s.colMain}>
          <m.section
            className={s.childCard}
            {...enter(1)}
            aria-labelledby="crianca"
            drag={kids.length > 1 ? 'x' : false}
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.35}
            onDragEnd={(_, info) => swipe(info.offset.x)}
          >
            <span className={s.childDecor} aria-hidden>
              {decor.map((Icon, i) => (
                <Icon key={i} strokeWidth={1.5} />
              ))}
            </span>
            <div className={s.childInfo}>
              <h2 id="crianca">{child.student.name}</h2>
              <p>
                <GraduationCap aria-hidden size={16} /> {child.className} · {child.shift}
              </p>
              <p className={s.childStage}>{child.stageName}</p>
              {child.teachers.length > 0 && (
                <p className={s.childStage}>
                  {child.teachers.length === 1 ? 'Professor(a)' : 'Professores'}: {child.teachers.join(', ')}
                </p>
              )}
            </div>
            <span className={s.childArt} aria-hidden>
              <Illustration name={child.illustration} size={84} />
            </span>
            {kids.length > 1 && (
              <span className={s.childDots} aria-hidden>
                {kids.map((c) => (
                  <i key={c.student.id} data-on={c.student.id === child.student.id || undefined} />
                ))}
                <span className={s.swipeHint}>Deslize para trocar</span>
              </span>
            )}
          </m.section>

          <m.nav className={s.tiles} {...enter(2)} aria-label={`Atalhos de ${name}`}>
            {tiles.map(({ to, label, icon: Icon, value, meta, short }) => (
              <Link key={label} to={to} className={s.tile} viewTransition={viewTransitions}>
                <Icon className={s.tileBg} aria-hidden strokeWidth={1.5} />
                <strong>{label}</strong>
                <span className={s.tileValue}>{value}</span>
                {/* Duas linhas curtas e fixas, em vez de uma frase que quebra em qualquer lugar. */}
                {/* Celular: uma linha só, sem quebra. */}
                <small className="mobile-only">{short}</small>
                <small className="wide-only">
                  {meta.map((line) => (
                    <span key={line}>{line} </span>
                  ))}
                </small>
              </Link>
            ))}
          </m.nav>
        </div>

        <div className={s.colSide}>
        {events.length > 0 && (
          <m.div className={s.deckSide} {...enter(3)}>
            <EventDeck key={child.student.id} events={events} />
          </m.div>
        )}
        <m.section {...enter(3)} aria-labelledby="recentes">
          <div className={s.sectionHead}>
            <h2 id="recentes" className={s.sectionTitle}>
              Avisos de {name}
            </h2>
            <Link to="/familia/avisos" className={s.more} viewTransition={viewTransitions}>
              Ver todos <ChevronRight aria-hidden size={16} />
            </Link>
          </div>
          {notices.length === 0 ? (
            <p className={s.emptyNote}>
              <Clock3 aria-hidden size={18} /> Tudo tranquilo por aqui. Avisos de boletim e de faltas aparecem neste espaço.
            </p>
          ) : (
            <ul className={cx(s.noticeList, s.noticeBrief)}>
              {notices.slice(0, 3).map((n) => (
                <li key={n.id}>
                  <NoticeItem notice={n} />
                </li>
              ))}
            </ul>
          )}
        </m.section>
        </div>
      </div>
    </div>
  );
}
