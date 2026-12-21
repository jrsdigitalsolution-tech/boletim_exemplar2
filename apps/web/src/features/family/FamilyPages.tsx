import { useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useQuery } from '@tanstack/react-query';
import { Navigate, useParams } from 'react-router';
import * as m from 'motion/react-m';
import { Bell, Info, Printer } from 'lucide-react';
import { Sprout } from '@semear/illustrations';
import { Avatar, Button, EmptyState, IconButton, Modal, Skeleton, cx } from '@semear/ui';
import { motion as tokens } from '@semear/tokens';
import { api, qk } from '../../lib/api';
import { useDocumentTitle, useIsMobile, useSchoolContext } from '../../lib/hooks';
import { firstName } from '../../lib/format';
import { AnnualReportView } from '../../components/AnnualReportView';
import { QueryError } from '../../components/Page';
import { AttendancePanel } from '../student-profile/AttendancePanel';
import { usePortal } from './PortalLayout';
import { NoticeItem } from './NoticeItem';
import { EventDeck } from './EventDeck';
import s from './Family.module.css';

/**
 * Cabeçalho das páginas do portal, no padrão `compact` do PageHeader da equipe.
 * Desktop: placa branca com título, explicação e ações. Celular: título pequeno na barra, a explicação atrás de
 * um ícone "i" e as ações como ícones na barra; o h1 continua para leitores de tela.
 */
export function PageHead({ title, info, print }: { title: string; info?: ReactNode; print?: boolean }) {
  const isMobile = useIsMobile();
  const { barSlot } = usePortal();
  const [infoOpen, setInfoOpen] = useState(false);
  const inBar = isMobile && barSlot;
  const printLabel = 'Imprimir ou salvar PDF';
  return (
    <>
      <header className={inBar ? 'sr-only' : s.pageHead}>
        <h1>{title}</h1>
        {print && !inBar && (
          <Button variant="secondary" collapseLabel icon={<Printer aria-hidden size={18} />} onPress={() => window.print()}>
            {printLabel}
          </Button>
        )}
        {info && !inBar && <p className={s.muted}>{info}</p>}
      </header>
      {inBar &&
        createPortal(
          <>
            <span className={s.barTitle} aria-hidden>
              {title}
            </span>
            {info && <IconButton label="Sobre esta página" icon={<Info size={20} />} aria-haspopup="dialog" onPress={() => setInfoOpen(true)} />}
            {print && <IconButton label={printLabel} icon={<Printer size={20} />} onPress={() => window.print()} />}
          </>,
          barSlot,
        )}
      {info && (
        <Modal isOpen={infoOpen} onOpenChange={setInfoOpen} title={title} size="sm">
          <p className={s.infoText}>{info}</p>
        </Modal>
      )}
    </>
  );
}

/** Só filhos vinculados: qualquer outro id volta ao início (a API também recusa). */
function useChildParam() {
  const { alunoId } = useParams();
  const { home } = usePortal();
  const child = home?.children.find((c) => c.student.id === alunoId);
  return { alunoId: alunoId!, child, invalid: !!home && !child };
}

export function FamilyReportPage() {
  const { alunoId, child, invalid } = useChildParam();
  const { data: ctx } = useSchoolContext();
  useDocumentTitle(child ? `Boletim de ${firstName(child.student.name)}` : 'Boletim');
  const q = useQuery({ queryKey: qk.annualReport(alunoId), queryFn: () => api.getAnnualReport(alunoId), enabled: !invalid });
  if (invalid) return <Navigate to="/familia" replace />;
  const anyPublished = q.data?.periods.some((p) => p.visibility === 'PUBLISHED');
  return (
    <div className={s.page}>
      <PageHead title={child ? `Boletim de ${firstName(child.student.name)}` : 'Boletim'} print={anyPublished} />
      {q.isPending || !ctx ? (
        <Skeleton height={420} radius={10} />
      ) : q.isError ? (
        <QueryError error={q.error} onRetry={() => q.refetch()} />
      ) : !anyPublished ? (
        <EmptyState illustration={<Sprout size={120} />} title="Nenhum boletim publicado ainda" description="Assim que a escola publicar o boletim do trimestre, ele aparece aqui e você recebe um aviso." />
      ) : (
        <m.div className={s.report} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ ...tokens.spring.gentle, delay: 0.05 }}>
          <AnnualReportView report={q.data} institution={ctx.institution.name} audience="family" />
        </m.div>
      )}
    </div>
  );
}

export function FamilyAttendancePage() {
  const { alunoId, child, invalid } = useChildParam();
  useDocumentTitle(child ? `Frequência de ${firstName(child.student.name)}` : 'Frequência');
  if (invalid) return <Navigate to="/familia" replace />;
  return (
    <div className={s.page}>
      <PageHead title={child ? `Frequência de ${firstName(child.student.name)}` : 'Frequência'} />
      <m.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ ...tokens.spring.gentle, delay: 0.05 }}>
        <AttendancePanel
          key={alunoId}
          studentId={alunoId}
          note="Presenças e faltas registradas pela escola na chamada diária do trimestre atual. Em caso de dúvida ou para justificar uma falta, fale com a secretaria."
        />
      </m.div>
    </div>
  );
}

export function FamilyNoticesPage() {
  useDocumentTitle('Avisos');
  const { home } = usePortal();
  const [filter, setFilter] = useState<string>('all');
  if (!home) return <Skeleton height={320} radius={10} />;
  const names = new Map(home.children.map((c) => [c.student.id, firstName(c.student.name)]));
  const list = home.notices.filter((n) => filter === 'all' || n.studentId === filter);
  const count = (id: string) => home.notices.filter((n) => id === 'all' || n.studentId === id).length;
  const events = home.events.filter((e) => filter === 'all' || e.studentIds.includes(filter));
  // Nome do filho só quando o evento não vale para todos os filhos da família.
  const eventChild = (ids: string[]) => (home.children.length > 1 && ids.length === 1 ? names.get(ids[0]!) : undefined);
  return (
    <div className={s.page}>
      <PageHead title="Avisos" info="Boletins publicados e faltas registradas na chamada." />
      {/* Eventos da escola: a mesma pilha do início, antes dos avisos do sistema. */}
      {events.length > 0 && <EventDeck key={filter} events={events} childName={(e) => eventChild(e.studentIds)} />}
      {/* Uma folha só, como a agenda escolar: abas por filho no alto e um aviso por linha. */}
      <section className={s.board} aria-label="Lista de avisos">
        {home.children.length > 1 && (
          <div className={s.filters} role="group" aria-label="Filtrar avisos por filho(a)">
            {[{ id: 'all', label: 'Todos', student: null }, ...home.children.map((c) => ({ id: c.student.id, label: names.get(c.student.id)!, student: c.student }))].map((o) => (
              <button key={o.id} type="button" className={s.filter} aria-pressed={filter === o.id} onClick={() => setFilter(o.id)}>
                {o.student && (
                  <span className={s.filterAvatar} aria-hidden>
                    <Avatar name={o.student.name} seed={o.student.id} size={22} />
                  </span>
                )}
                {o.label}
                <span className={s.filterCount}>
                  <span className="sr-only">, </span>
                  {count(o.id)}
                </span>
              </button>
            ))}
          </div>
        )}
        {list.length === 0 ? (
          <EmptyState illustration={<Bell aria-hidden size={56} />} title="Nenhum aviso" description="Quando houver boletim publicado ou falta registrada, avisaremos aqui." />
        ) : (
          <ul className={cx(s.noticeList, s.noticeFlat)}>
            {list.map((n) => (
              <li key={n.id}>
                <NoticeItem notice={n} childName={home.children.length > 1 ? names.get(n.studentId) : undefined} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
