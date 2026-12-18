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
  /** Boletim do ano: os 4 bimestres lado a lado. Para responsáveis, só bimestres publicados. */
  getAnnualReport(studentId: string): Promise<AnnualReport>;
  /** Início do portal das famílias: filhos vinculados e avisos (boletins publicados e faltas). */
  getFamilyHome(): Promise<FamilyHome>;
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
  /** Fundamental: pontos de cada bimestre (`null` = indisponível) e média anual. A frequência é a do ano, em `attendance`. */
  components: {
    id: string;
    name: string;
    values: (string | null)[];
    /** Média dos bimestres disponíveis (parcial até o fim do ano). */
    mean: string | null;
    /** Situação só quando os 4 bimestres estão disponíveis. */
    outcome: 'MET' | 'NOT_MET' | 'NO_CRITERION' | 'INCOMPLETE';
  }[];
  /** Educação Infantil: indicador de cada campo de experiência por bimestre. */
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
  /** Frequência nas chamadas do bimestre atual. */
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

export interface FamilyHome {
  guardianName: string;
  children: FamilyChild[];
  notices: FamilyNotice[];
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
}

export interface StudentProfile {
  student: Student;
  summary: ClassSummary;
  ageYears: number;
  /** Presente apenas para perfis com permissão `guardians.view`. */
  guardians: Guardian[] | null;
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
