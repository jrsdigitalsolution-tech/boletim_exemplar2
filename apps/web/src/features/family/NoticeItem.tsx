import { Link } from 'react-router';
import { ChevronRight } from 'lucide-react';
import { cx } from '@semear/ui';
import type { FamilyNotice } from '../../lib/api';
import { viewTransitions } from '../../lib/view-transitions';
import s from './Family.module.css';

const kindClass = { REPORT: s.noticeReport, ABSENCE: s.noticeAbsence, JUSTIFIED: s.noticeJustified } as const;
const dayFmt = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', timeZone: 'America/Sao_Paulo' });
const monthFmt = new Intl.DateTimeFormat('pt-BR', { month: 'short', timeZone: 'America/Sao_Paulo' });

/**
 * Aviso do portal como linha de agenda escolar: a folhinha com o dia leva a cor do tipo (boletim, falta,
 * justificada); o título diz o tipo por extenso. Com mais de um filho, o rodapé diz de quem é o aviso.
 */
export function NoticeItem({ notice, childName }: { notice: FamilyNotice; childName?: string }) {
  const at = new Date(notice.at);
  return (
    <Link to={notice.href} className={cx(s.notice, kindClass[notice.kind])} viewTransition={viewTransitions}>
      <time className={s.noticeDate} dateTime={notice.at}>
        <strong>{dayFmt.format(at)}</strong>
        <small>{monthFmt.format(at).replace('.', '')}</small>
      </time>
      <span className={s.noticeText}>
        <strong>{notice.title}</strong>
        <span>{notice.text}</span>
        {childName && <small>{childName}</small>}
      </span>
      <ChevronRight aria-hidden size={18} className={s.noticeChevron} />
    </Link>
  );
}
