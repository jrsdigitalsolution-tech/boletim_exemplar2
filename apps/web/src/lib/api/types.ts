import type {
  Activity,
  AssessmentPeriod,
  AttendanceEntries,
  AttendanceMark,
  AttendanceSheet,
  AttendanceSheetStatus,
  JustificationReason,
  ChangeLogEntry,
  ClassGroup,
  CurriculumComponent,
  ExperienceField,
  Guardian,
  Institution,
  PublishedVersion,
  QualitativeIndicator,
  ReportCardAction,
  ReportCardDraft,
  ReportCardState,
  ReportCardSummary,
  SchoolYear,
  Stage,
  Student,
  Teacher,
  EssentialSection,
  StaffFunction,
  StaffRecordInput,
  ClassRecordInput,
  SubjectInput,
  AgendaEvent,
  AgendaEventInput,
  StudentRecordInput,
  AgingBucket,
  CashEntry,
  CashEntryInput,
  CollectionContactInput,
  InvoiceStatus,
} from '@semear/contracts';
import type { GradingRule } from '@semear/grading-engine';

/**
 * Contrato da API consumido pela interface. No protótipo é implementado em memória
 * (mock-api.ts); na Fase 2 será implementado por um cliente HTTP para a API NestJS.
 */
export interface Api {
  getContext(): Promise<SchoolContext>;
  getDashboard(filters: DashboardFilters): Promise<Dashboard>;
  listClasses(): Promise<ClassSummary[]>;
  getClass(classId: string): Promise<ClassSummary>;
  listStudents(classId: string, query: StudentQuery): Promise<Page<StudentRow>>;
  getStudent(studentId: string): Promise<StudentProfile>;
  getReportCard(studentId: string, periodId: string): Promise<ReportCardDetail>;
  saveDraft(reportCardId: string, draft: ReportCardDraft, expectedRowVersion: number): Promise<ReportCardSummary>;
  transition(reportCardId: string, action: Exclude<ReportCardAction, 'PUBLISH'>, comment?: string): Promise<ReportCardSummary>;
  publish(reportCardId: string, idempotencyKey: string): Promise<PublishedVersion>;
  listVersions(studentId: string): Promise<PublishedVersion[]>;
  getEvolution(studentId: string): Promise<Evolution>;
  listReviewQueue(): Promise<ReviewItem[]>;
  /** Ferramenta de demonstração: simula outra pessoa salvando o mesmo boletim. */
  simulateConcurrentEdit(reportCardId: string): Promise<void>;
  /** Chamada de uma turma em um dia letivo (padrão: hoje). */
  getAttendanceDay(classId: string, date: string): Promise<AttendanceDay>;
  /** Salva o rascunho de uma chamada ainda não concluída (salvamento automático). */
  saveAttendance(classId: string, date: string, entries: AttendanceEntries, expectedRowVersion: number): Promise<AttendanceSheet>;
  /** Conclui a chamada ou, se já concluída, registra uma correção. Exige todos os alunos marcados. */
  completeAttendance(classId: string, date: string, entries: AttendanceEntries, expectedRowVersion: number): Promise<AttendanceSheet>;
  getStudentAttendance(studentId: string): Promise<StudentAttendance>;
  /** Boletim do ano: os 3 trimestres lado a lado. Para responsáveis, só trimestres publicados. */
  getAnnualReport(studentId: string): Promise<AnnualReport>;
  /** Início do portal das famílias: filhos vinculados e avisos (boletins publicados e faltas). */
  getFamilyHome(): Promise<FamilyHome>;
  /** Secretaria (permissão `registry.manage`): fichas dos alunos. */
  listStudentRecords(): Promise<StudentRecordRow[]>;
  getStudentRecord(studentId: string): Promise<StudentRecord>;
  /** Cria (id nulo) ou atualiza a ficha. `newPhoto` só quando a foto mudou (já comprimida no aparelho). */
  saveStudentRecord(input: StudentRecordInput, newPhoto?: Blob): Promise<StudentRecord>;
  listStaff(): Promise<StaffRow[]>;
  getStaffRecord(staffId: string): Promise<StaffRecord>;
  /** Cria ou atualiza a ficha. Com acesso ao sistema, gera o convite: a pessoa só cria a conta com esse e-mail (ADR-0017). */
  saveStaffRecord(input: StaffRecordInput): Promise<StaffRow>;
  revokeInvite(staffId: string): Promise<StaffRow>;
  getClassRecord(classId: string): Promise<ClassRecord>;
  /** Cria ou altera a turma; professores e coordenação vêm das fichas da equipe. */
  saveClassRecord(input: ClassRecordInput): Promise<ClassRecord>;
  listSubjects(): Promise<SubjectRecord[]>;
  /** Matéria nova ou etapa nova entra nos boletins ainda em edição do trimestre atual. */
  saveSubject(input: SubjectInput): Promise<SubjectRecord>;
  /** Agenda: compromissos da própria pessoa e calendário da escola, entre duas datas (inclusive). */
  listAgenda(from: string, to: string): Promise<AgendaEvent[]>;
  saveAgendaEvent(input: AgendaEventInput): Promise<AgendaEvent>;
  deleteAgendaEvent(eventId: string): Promise<void>;
  /** Aniversariantes do mês (AAAA-MM) nas turmas da pessoa; a gestão vê todos. */
  listBirthdays(month: string): Promise<Birthday[]>;

  /** Financeiro (só gestão): saldo mês a mês do ano, lançamentos de um mês e inadimplência. */
  getCashFlow(year: string): Promise<CashFlow>;
  listCashEntries(month: string): Promise<CashEntry[]>;
  saveCashEntry(input: CashEntryInput): Promise<CashEntry>;
  deleteCashEntry(entryId: string): Promise<void>;
  listDelinquency(): Promise<Delinquency>;
  getFamilyAccount(studentId: string): Promise<FamilyAccount>;
  payInvoice(invoiceId: string, paidOn: string): Promise<void>;
  registerCollectionContact(input: CollectionContactInput): Promise<void>;
}

export interface StudentRecord extends StudentRecordInput {
  id: string;
  /** Endereço temporário da foto (só em memória). */
  photoUrl: string | null;
  updatedAt: string;
  updatedByName: string;
}

export interface StudentRecordRow {
  id: string;
  name: string;
  socialName: string;
  registration: string;
  classId: string;
  className: string;
  guardians: number;
  missing: EssentialSection[];
  /** Só o aviso; o detalhe fica na ficha. */
  healthAlert: boolean;
  restriction: boolean;
}

export interface StaffRow {
  id: string;
  name: string;
  function: StaffFunction;
  classNames: string[];
  /** `sem_acesso`: colaborador só com ficha, sem login. */
  status: 'ativo' | 'convite_pendente' | 'convite_revogado' | 'sem_acesso';
  /** E-mail mascarado: a lista não expõe o endereço inteiro. */
  emailMasked: string;
  invitedAt: string | null;
  expiresAt: string | null;
}

export interface StaffRecord extends StaffRecordInput {
  id: string;
  status: StaffRow['status'];
}

export interface AnnualPeriod {
  id: string;
  name: string;
  status: AssessmentPeriod['status'];
  /** Conteúdo visível: publicado (oficial) ou, para a equipe, em elaboração. */
  visibility: 'PUBLISHED' | 'DRAFT' | 'HIDDEN';
  publishedAt: string | null;
}

export interface AnnualReport {
  student: Student;
  className: string;
  stageName: string;
  stageKind: Stage['kind'];
  shift: ClassGroup['shift'];
  schoolYear: string;
  ruleLabel: string;
  passingGrade: string | null;
  periods: AnnualPeriod[];
  /** Fundamental: pontos de cada trimestre (`null` = indisponível) e média anual. A frequência é a do ano, em `attendance`. */
  components: {
    id: string;
    name: string;
    values: (string | null)[];
    /** Média dos trimestres disponíveis (parcial até o fim do ano). */
    mean: string | null;
    /** Situação só quando os 3 trimestres estão disponíveis. */
    outcome: 'MET' | 'NOT_MET' | 'NO_CRITERION' | 'INCOMPLETE';
  }[];
  /** Educação Infantil: indicador de cada campo de experiência por trimestre. */
  fields: { id: string; name: string; indicators: (string | null)[] }[];
  opinions: (string | null)[];
  attendance: { totalClasses: number; absences: number; percent: string | null };
}

export interface FamilyChild {
  student: Student;
  className: string;
  stageName: string;
  stageKind: Stage['kind'];
  shift: ClassGroup['shift'];
  illustration: ClassGroup['illustration'];
  teachers: string[];
  currentPeriodName: string;
  /** Frequência nas chamadas do trimestre atual. */
  attendancePercent: string | null;
  absencesInPeriod: number;
  latestReport: { periodId: string; periodName: string; publishedAt: string } | null;
}

export interface FamilyNotice {
  id: string;
  at: string;
  kind: 'REPORT' | 'ABSENCE' | 'JUSTIFIED';
  studentId: string;
  title: string;
  text: string;
  href: string;
}

/** Tema do banner de um evento especial; cada tema tem arte própria no portal. */
export type FamilyEventTheme = 'natal' | 'colonia';

/** Evento ou comunicado especial da escola, com banner, para toda a escola ou turmas escolhidas. */
export interface FamilyEvent {
  id: string;
  theme: FamilyEventTheme;
  title: string;
  summary: string;
  body: string[];
  startsOn: string;
  endsOn?: string;
  time?: string;
  place?: string;
  bring?: string[];
  /** Cartaz enviado pela escola; sem ele, o portal usa a arte do tema. */
  poster?: { url: string; alt: string };
  publishedAt: string;
  /** "Toda a escola" ou o nome das turmas. */
  audience: string;
  /** Filhos da família a quem o evento se aplica. */
  studentIds: string[];
}

export interface FamilyHome {
  guardianName: string;
  children: FamilyChild[];
  notices: FamilyNotice[];
  events: FamilyEvent[];
}

export interface SchoolContext {
  /** Dia letivo de referência ("hoje") no fuso da instituição. */
  today: string;
  institution: Institution;
  schoolYears: SchoolYear[];
  stages: Stage[];
  periods: AssessmentPeriod[];
  currentPeriodId: string;
  rule: GradingRule;
  components: CurriculumComponent[];
  experienceFields: ExperienceField[];
  indicators: QualitativeIndicator[];
}

export interface DashboardFilters {
  stageId?: string;
  classId?: string;
  periodId?: string;
}

export interface Dashboard {
  totals: { students: number; teachers: number; classes: number };
  byState: Record<ReportCardState, number>;
  reportCardTotal: number;
  period: AssessmentPeriod;
  periodElapsedPercent: number;
  byClass: { classId: string; name: string; stageName: string; stageKind: Stage['kind']; filledPercent: number; total: number; published: number }[];
  byTeacher: { teacherId: string; name: string; classNames: string[]; filledPercent: number; pending: number }[];
  activities: Activity[];
  pendencies: { id: string; text: string; count: number; href: string }[];
  /** Chamada do dia letivo de hoje nas turmas do filtro. */
  attendanceToday: { date: string; classes: number; done: number; present: number; absent: number; pending: { classId: string; name: string }[] };
  /** Eventos publicados para as famílias que ainda não terminaram. */
  familyEvents: { id: string; title: string; startsOn: string; endsOn?: string; audience: string }[];
}

export interface ClassSummary {
  group: ClassGroup;
  stage: Stage;
  teachers: Teacher[];
  studentCount: number;
  currentPeriod: AssessmentPeriod;
  filledPercent: number;
  attendanceToday: { date: string; status: AttendanceSheetStatus; marked: number };
  /** Alunos com faltas seguidas acima do limite informativo. */
  absenceAlerts: number;
}

export type StudentStatusFilter = 'all' | 'pending' | 'review' | 'published';
export interface StudentQuery {
  q?: string;
  status?: StudentStatusFilter;
  sort?: 'name' | 'updated' | 'status';
  direction?: 'ascending' | 'descending';
  page?: number;
  pageSize?: number;
}
export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  pageCount: number;
}
export interface StudentRow {
  student: Student;
  reportCard: ReportCardSummary;
  /** Faltas consecutivas mais recentes nas chamadas concluídas. */
  absenceStreak: number;
  /** Cuidados do dia (fictícios, "a validar"): saúde só como aviso, sem o detalhe. */
  care: { healthAlert: boolean; pickupToday: { name: string; relationship: string } | null; authorizedPickups: number };
}

export interface StudentProfile {
  student: Student;
  summary: ClassSummary;
  ageYears: number;
  /** Presente apenas para perfis com permissão `guardians.view`. */
  guardians: Guardian[] | null;
  /** Detalhe de saúde (dado sensível): mesma permissão dos responsáveis; `null` sem permissão ou sem registro. */
  health: string | null;
  currentReport: ReportCardSummary;
  attendancePercent: string | null;
}

export interface ReportCardDetail {
  summary: ReportCardSummary;
  draft: ReportCardDraft;
  changeLog: ChangeLogEntry[];
  student: Student;
  classSummary: ClassSummary;
  period: AssessmentPeriod;
  /** Totais da chamada diária no período (apenas no período atual). Sugestão: nada é aplicado sem confirmação. */
  attendanceSuggestion: AttendanceTotals | null;
}

export interface AttendanceTotals {
  /** Dias letivos do período até hoje. */
  schoolDays: number;
  /** Dias com chamada concluída e marcação do aluno. */
  recordedDays: number;
  present: number;
  absent: number;
  justified: number;
  absences: number;
}

export interface AttendanceDayInfo {
  date: string;
  status: AttendanceSheetStatus;
}

export interface AttendanceDay {
  sheet: AttendanceSheet;
  today: string;
  period: AssessmentPeriod;
  /** Ordem alfabética, com a sequência atual de faltas (alerta informativo). */
  students: { student: Student; absenceStreak: number }[];
  /** Todos os dias letivos do período até hoje, para navegação. */
  days: AttendanceDayInfo[];
  changeLog: ChangeLogEntry[];
}

export interface StudentAttendance {
  period: AssessmentPeriod;
  today: string;
  totals: AttendanceTotals;
  percent: string | null;
  absenceStreak: number;
  /** Dias letivos do período inteiro (futuros sem marcação). */
  /** `recordedAt`: conclusão da chamada do dia; `correctedAt`: última correção, se houve. */
  days: { date: string; mark: AttendanceMark | null; reason: JustificationReason | null; future: boolean; recordedAt: string | null; correctedAt: string | null }[];
}

export type Evolution =
  | { kind: 'FUNDAMENTAL'; periods: AssessmentPeriod[]; components: { id: string; name: string; values: (string | null)[] }[] }
  | { kind: 'INFANTIL'; periods: AssessmentPeriod[]; fields: { id: string; name: string; indicators: (string | null)[] }[] };

export interface ReviewItem {
  summary: ReportCardSummary;
  studentName: string;
  className: string;
  periodName: string;
}

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}
export class NetworkError extends Error {
  constructor() {
    super('Sem conexão com o servidor');
    this.name = 'NetworkError';
  }
}
export interface ReportCardConflict {
  summary: ReportCardSummary;
  draft: ReportCardDraft;
}
/** 409 de controle otimista: carrega a versão atual do servidor e o seu `rowVersion`. */
export class ConflictError<S = ReportCardConflict> extends ApiError {
  constructor(
    readonly server: S,
    readonly serverRowVersion: number,
    message = 'O boletim foi alterado por outra pessoa',
  ) {
    super(409, message);
    this.name = 'ConflictError';
  }
}

export interface ClassRecord extends ClassRecordInput {
  id: string;
  studentCount: number;
}

export interface SubjectRecord extends SubjectInput {
  id: string;
  /** Há notas ou pareceres lançados nesta matéria. */
  inUse: boolean;
}

export interface Birthday {
  studentId: string;
  name: string;
  day: number;
  className: string;
}

export interface CashMonth {
  month: string;
  incomeCents: number;
  expenseCents: number;
  forecastIncomeCents: number;
  forecastExpenseCents: number;
}
export interface CashFlow {
  /** Saldo em caixa no início do ano (fictício). */
  openingCents: number;
  months: CashMonth[];
}

export interface Invoice {
  id: string;
  competence: string;
  dueDate: string;
  amountCents: number;
  paidOn: string | null;
  status: InvoiceStatus;
}
export interface CollectionContact {
  id: string;
  date: string;
  channel: CollectionContactInput['channel'];
  outcome: CollectionContactInput['outcome'];
  promisedOn: string;
  installments: number;
  note: string;
  byName: string;
}
/** Uma linha por aluno com mensalidade vencida ou em acordo. */
export interface DelinquentRow {
  studentId: string;
  studentName: string;
  className: string;
  guardianName: string;
  overdueCount: number;
  overdueCents: number;
  daysLate: number;
  bucket: AgingBucket;
  inAgreement: boolean;
  lastContact: Pick<CollectionContact, 'date' | 'outcome'> | null;
}
export interface Delinquency {
  rows: DelinquentRow[];
  /** Alunos com mensalidade no ano, para a taxa de inadimplência. */
  billedStudents: number;
  /** Total vencido e não pago, em centavos. */
  overdueCents: number;
  /** Faturado até hoje (mensalidades vencidas, pagas ou não). */
  billedCents: number;
}
export interface FamilyAccount {
  row: Omit<DelinquentRow, 'lastContact'>;
  invoices: Invoice[];
  contacts: CollectionContact[];
}
