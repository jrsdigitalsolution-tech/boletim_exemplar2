import { useId, useRef, useState } from 'react';
import { Link } from 'react-router';
import * as m from 'motion/react-m';
import { useMotionValue, useTransform } from 'motion/react';
import { CalendarDays } from 'lucide-react';
import { cx } from '@semear/ui';
import { motion as tokens } from '@semear/tokens';
import type { FamilyEvent } from '../../lib/api';
import { viewTransitions } from '../../lib/view-transitions';
import { EventArt } from './EventBanner';
import s from './Family.module.css';

const dayMonth = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'long', timeZone: 'UTC' });
const day = (iso: string) => new Date(`${iso}T00:00:00Z`);
const SWIPE_PX = 90;

/** "25 de dezembro", "11 a 22 de janeiro" ou "28 de dezembro a 3 de janeiro". */
export function eventDate({ startsOn, endsOn }: Pick<FamilyEvent, 'startsOn' | 'endsOn'>) {
  if (!endsOn || endsOn === startsOn) return dayMonth.format(day(startsOn));
  if (startsOn.slice(0, 7) === endsOn.slice(0, 7)) return `${day(startsOn).getUTCDate()} a ${dayMonth.format(day(endsOn))}`;
  return `${dayMonth.format(day(startsOn))} a ${dayMonth.format(day(endsOn))}`;
}

/**
 * Pilha de eventos em giro sem fim, como os cartões da chamada: arrastar o de cima para o lado o manda para o
 * fundo e mostra o seguinte. No teclado, as setas fazem o mesmo. Tudo só em memória.
 */
export function EventDeck({ events, childName, className }: { events: FamilyEvent[]; childName?: (e: FamilyEvent) => string | undefined; className?: string }) {
  const [order, setOrder] = useState(() => events.map((e) => e.id));
  const byId = new Map(events.map((e) => [e.id, e]));
  const pile = order.flatMap((id) => byId.get(id) ?? []);
  const turn = (dir: number) => setOrder((o) => (dir < 0 ? [...o.slice(1), o[0]!] : [o.at(-1)!, ...o.slice(0, -1)]));
  const many = pile.length > 1;
  const hintId = useId(); // o início monta duas pilhas (celular e computador): id único
  return (
    <section
      className={cx(s.deck, className)}
      aria-label="Eventos da escola"
      aria-describedby={many ? hintId : undefined}
      onKeyDown={(e) => {
        if (!many || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
        e.preventDefault();
        const deck = e.currentTarget;
        turn(e.key === 'ArrowRight' ? -1 : 1);
        requestAnimationFrame(() => deck.querySelector<HTMLElement>('[data-top] a')?.focus());
      }}
    >
      {many && (
        <p id={hintId} className="sr-only">
          Arraste o cartão para o lado ou use as setas do teclado para ver o próximo evento.
        </p>
      )}
      <div className={s.deckStack}>
        {pile.slice(0, 3).map((e, depth) => (
          <DeckCard key={e.id} event={e} depth={depth} childName={childName?.(e)} onPull={many ? turn : undefined} />
        ))}
      </div>
      <p className="sr-only" aria-live="polite">
        {many && `Evento ${events.findIndex((e) => e.id === pile[0]?.id) + 1} de ${events.length}: ${pile[0]?.title}`}
      </p>
    </section>
  );
}

function DeckCard({ event, depth, childName, onPull }: { event: FamilyEvent; depth: number; childName?: string; onPull?: (dir: number) => void }) {
  const x = useMotionValue(0);
  const rotate = useTransform(x, [-240, 0, 240], [-10, 0, 10]);
  const top = depth === 0;
  const dragged = useRef(false); // um arrasto não pode abrir o evento
  return (
    <m.div
      className={s.deckSlot}
      style={{ x, rotate, zIndex: 3 - depth }}
      initial={false}
      animate={{ y: depth * 12, scale: 1 - depth * 0.05 }}
      transition={tokens.spring.gentle}
      drag={top && onPull ? 'x' : false}
      data-top={top || undefined}
      dragSnapToOrigin
      dragElastic={0.8}
      onPointerDown={() => (dragged.current = false)}
      onDragStart={() => (dragged.current = true)}
      onDragEnd={(_, { offset, velocity }) => {
        if (Math.abs(offset.x) >= SWIPE_PX || Math.abs(velocity.x) >= 600) onPull?.(offset.x > 0 ? 1 : -1);
      }}
      onClickCapture={(e) => {
        if (dragged.current) e.preventDefault();
      }}
      inert={!top}
    >
      <Link to={`/familia/eventos/${event.id}`} className={s.deckCard} viewTransition={viewTransitions} draggable={false}>
        {event.poster ? (
          <EventArt event={event} className={s.deckArt} decorative />
        ) : (
          // Sem cartaz da escola: cartaz gerado com a arte do tema e o título (repetido abaixo, por isso oculto).
          <span className={s.deckGenerated} aria-hidden>
            <EventArt event={event} className={s.deckArt} />
            <strong>{event.title}</strong>
          </span>
        )}
        <span className={s.deckBody}>
          <span className={s.deckWhen}>
            <CalendarDays aria-hidden size={14} /> {eventDate(event)}
            {childName && <> · {childName}</>}
          </span>
          <strong>{event.title}</strong>
          <span className={s.deckSummary}>{event.summary}</span>
        </span>
      </Link>
    </m.div>
  );
}
