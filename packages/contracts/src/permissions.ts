export const roles = ['gestor', 'coordenador', 'professor', 'responsavel'] as const;
export type Role = (typeof roles)[number];

export const roleLabels: Record<Role, string> = {
  gestor: 'Gestão escolar',
  coordenador: 'Coordenação pedagógica',
  professor: 'Professor(a)',
  responsavel: 'Responsável',
};

export interface Actor {
  userId: string;
  institutionId: string;
  role: Role;
  /** Turmas no escopo (coordenação e docência). Ignorado para gestão. */
  classIds: readonly string[];
  /** Alunos vinculados e autorizados (responsáveis). */
  studentIds: readonly string[];
}

export type Permission =
  | 'dashboard.view'
  | 'reviewQueue.view'
  | 'class.view'
  | 'student.view'
  | 'guardians.view'
  | 'reportCard.view'
  | 'reportCard.edit'
  | 'reportCard.review'
  | 'reportCard.publish'
  /** Consultar chamadas e presença. */
  | 'attendance.view'
  /** Registrar a chamada do dia (ainda não concluída). */
  | 'attendance.take'
  /** Corrigir uma chamada já concluída (registrado no histórico). */
  | 'attendance.correct'
  /** Portal das famílias: só alunos vinculados e só conteúdo publicado. */
  | 'portal.view'
  /** Secretaria: fichas de alunos, responsáveis e convites da equipe (ADR-0017). */
  | 'registry.manage'
  /** Agenda pessoal (compromissos só da pessoa) e leitura do calendário da escola. */
  | 'agenda.use'
  /** Publicar e alterar o calendário da escola. */
  | 'agenda.school'
  /** Financeiro: fluxo de caixa e controle interno de inadimplência (gestão e, na Fase 2, secretaria). */
  | 'finance.manage';

const byRole: Record<Role, readonly Permission[]> = {
  gestor: [
    'dashboard.view',
    'reviewQueue.view',
    'class.view',
    'student.view',
    'guardians.view',
    'reportCard.view',
    'reportCard.edit',
    'reportCard.review',
    'reportCard.publish',
    'attendance.view',
    'attendance.correct',
    'registry.manage',
    'agenda.use',
    'agenda.school',
    'finance.manage',
  ],
  coordenador: ['dashboard.view', 'reviewQueue.view', 'class.view', 'student.view', 'reportCard.view', 'reportCard.review', 'attendance.view', 'agenda.use'],
  professor: ['class.view', 'student.view', 'reportCard.view', 'reportCard.edit', 'attendance.view', 'attendance.take', 'attendance.correct', 'agenda.use'],
  responsavel: ['portal.view', 'student.view', 'reportCard.view', 'attendance.view'],
};

export interface ResourceScope {
  institutionId: string;
  classId?: string;
  studentId?: string;
}

/**
 * Decisão de autorização: perfil possui a permissão E o recurso está no escopo.
 * No protótipo é usada pela API simulada; na Fase 2 o mesmo módulo roda no backend.
 */
export function can(actor: Actor, permission: Permission, scope?: ResourceScope): boolean {
  if (!byRole[actor.role].includes(permission)) return false;
  if (!scope) return true;
  if (scope.institutionId !== actor.institutionId) return false;
  switch (actor.role) {
    case 'gestor':
      return true;
    case 'coordenador':
    case 'professor':
      return scope.classId !== undefined && actor.classIds.includes(scope.classId);
    case 'responsavel':
      return scope.studentId !== undefined && actor.studentIds.includes(scope.studentId);
  }
}
