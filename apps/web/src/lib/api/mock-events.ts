import natalPoster from '../../assets/eventos/feliz-natal.webp';
import coloniaPoster from '../../assets/eventos/colonia-de-ferias.webp';
import type { FamilyEvent } from './types';

/** Evento como a escola publica: sem a lista de filhos, que é calculada por família. classIds null = toda a escola. */
type SchoolEvent = Omit<FamilyEvent, 'audience' | 'studentIds'> & { classIds: string[] | null };

// Natal e Colônia: cartazes e frases enviados pelo proprietário. Datas, horários e locais ainda são provisórios.
export const schoolEvents: SchoolEvent[] = [
  {
    id: 'ev-natal-2026',
    theme: 'natal',
    title: 'Feliz Natal!',
    summary: 'Que esta época seja repleta de amor, paz e esperança.',
    body: ['A equipe do Colégio Prof.(a) Rosana Ponte deseja a todas as famílias um Feliz Natal.'],
    poster: { url: natalPoster, alt: 'Cartaz de Natal do Colégio Prof.(a) Rosana Ponte: "Feliz Natal! Que esta época seja repleta de amor, paz e esperança."' },
    startsOn: '2026-12-25',
    publishedAt: '2026-12-15T12:00:00.000Z',
    classIds: null,
  },
  {
    id: 'ev-colonia-2027',
    theme: 'colonia',
    title: 'Colônia de Férias 2027',
    summary: 'Diversão, brincadeiras e aprendizado em um ambiente acolhedor.',
    body: [
      'A colônia é aberta aos alunos da Educação Infantil e do Ensino Fundamental.',
      'As inscrições são feitas na secretaria até 8 de janeiro. As vagas são limitadas.',
    ],
    startsOn: '2027-01-11',
    endsOn: '2027-01-22',
    time: '8h às 12h',
    place: 'Pátio e quadra da escola',
    bring: ['Garrafinha de água', 'Protetor solar e boné', 'Uma muda de roupa extra'],
    poster: { url: coloniaPoster, alt: 'Cartaz da Colônia de Férias do Colégio Prof.(a) Rosana Ponte: "Diversão, brincadeiras e aprendizado em um ambiente acolhedor."' },
    publishedAt: '2026-12-10T12:00:00.000Z',
    classIds: null,
  },
];
