import { Navigate, useParams } from 'react-router';
import { Check, Clock3, MapPin, Users, CalendarDays } from 'lucide-react';
import { Skeleton, cx } from '@semear/ui';
import { useDocumentTitle } from '../../lib/hooks';
import { usePortal } from './PortalLayout';
import { PageHead } from './FamilyPages';
import { EventArt } from './EventBanner';
import { eventDate } from './EventDeck';
import s from './Family.module.css';

/** Página do evento: banner grande, quando/onde/para quem, texto completo e o que levar. */
export function FamilyEventPage() {
  const { eventoId } = useParams();
  const { home } = usePortal();
  const event = home?.events.find((e) => e.id === eventoId);
  useDocumentTitle(event?.title ?? 'Evento');
  if (!home) return <Skeleton height={320} radius={10} />;
  if (!event) return <Navigate to="/familia/avisos" replace />;
  const facts = [
    { icon: CalendarDays, label: 'Quando', value: eventDate(event) },
    event.time && { icon: Clock3, label: 'Horário', value: event.time },
    event.place && { icon: MapPin, label: 'Local', value: event.place },
    { icon: Users, label: 'Para quem', value: event.audience },
  ].filter((f) => !!f);
  return (
    <div className={s.page}>
      <PageHead title={event.title} />
      <article className={s.eventPage}>
        <EventArt event={event} className={cx(s.eventHero, event.poster && s.eventPoster)} />
        <div className={s.eventSheet}>
          <p className={s.eventLead}>{event.summary}</p>
          <dl className={s.eventFacts}>
            {facts.map(({ icon: Icon, label, value }) => (
              <div key={label}>
                <dt>
                  <Icon aria-hidden size={16} /> {label}
                </dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
          {event.body.map((p) => (
            <p key={p}>{p}</p>
          ))}
          {event.bring && (
            <section aria-labelledby="levar">
              <h2 id="levar" className={s.sectionTitle}>
                O que levar
              </h2>
              <ul className={s.eventBring}>
                {event.bring.map((b) => (
                  <li key={b}>
                    <Check aria-hidden size={16} /> {b}
                  </li>
                ))}
              </ul>
            </section>
          )}
          <p className={s.eventNote}>Texto provisório, com dados fictícios.</p>
        </div>
      </article>
    </div>
  );
}
