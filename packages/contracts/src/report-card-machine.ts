import type { Role } from './permissions';

export const reportCardStates = [
  'DRAFT',
  'IN_PROGRESS',
  'AWAITING_REVIEW',
  'RETURNED',
  'APPROVED',
  'PUBLISHED',
  'RECTIFIED',
  'ARCHIVED',
] as const;
export type ReportCardState = (typeof reportCardStates)[number];

export const reportCardStateLabels: Record<ReportCardState, string> = {
  DRAFT: 'Rascunho',
  IN_PROGRESS: 'Em elaboração',
  AWAITING_REVIEW: 'Aguardando revisão',
  RETURNED: 'Devolvido para correção',
  APPROVED: 'Aprovado',
  PUBLISHED: 'Publicado',
  RECTIFIED: 'Retificado',
  ARCHIVED: 'Arquivado',
};

export type ReportCardAction = 'START' | 'SUBMIT' | 'RETURN' | 'RESUME' | 'APPROVE' | 'REOPEN' | 'PUBLISH' | 'RECTIFY' | 'ARCHIVE';

interface Transition {
  from: readonly ReportCardState[];
  to: ReportCardState;
  /** Perfis humanos autorizados; `system` = executado pelo próprio sistema. */
  roles: readonly (Role | 'system')[];
  requiresComment?: boolean;
  requiresComplete?: boolean;
}

export const transitions: Record<ReportCardAction, Transition> = {
  START: { from: ['DRAFT'], to: 'IN_PROGRESS', roles: ['professor', 'coordenador', 'gestor'] },
  SUBMIT: { from: ['IN_PROGRESS'], to: 'AWAITING_REVIEW', roles: ['professor', 'coordenador', 'gestor'], requiresComplete: true },
  RETURN: { from: ['AWAITING_REVIEW'], to: 'RETURNED', roles: ['coordenador', 'gestor'], requiresComment: true },
  RESUME: { from: ['RETURNED'], to: 'IN_PROGRESS', roles: ['professor', 'coordenador', 'gestor'] },
  APPROVE: { from: ['AWAITING_REVIEW'], to: 'APPROVED', roles: ['coordenador', 'gestor'] },
  REOPEN: { from: ['APPROVED'], to: 'IN_PROGRESS', roles: ['coordenador', 'gestor'], requiresComment: true },
  PUBLISH: { from: ['APPROVED'], to: 'PUBLISHED', roles: ['gestor'], requiresComplete: true },
  RECTIFY: { from: ['PUBLISHED'], to: 'RECTIFIED', roles: ['system'] },
  ARCHIVE: { from: ['PUBLISHED'], to: 'ARCHIVED', roles: ['system', 'gestor'] },
};

export const actionLabels: Record<ReportCardAction, string> = {
  START: 'Iniciar elaboração',
  SUBMIT: 'Enviar para revisão',
  RETURN: 'Devolver para correção',
  RESUME: 'Retomar elaboração',
  APPROVE: 'Aprovar',
  REOPEN: 'Reabrir',
  PUBLISH: 'Publicar',
  RECTIFY: 'Retificar',
  ARCHIVE: 'Arquivar',
};

export const editableStates: readonly ReportCardState[] = ['DRAFT', 'IN_PROGRESS', 'RETURNED'];
export const isEditable = (s: ReportCardState) => editableStates.includes(s);

export type TransitionErrorCode = 'INVALID_TRANSITION' | 'FORBIDDEN' | 'COMMENT_REQUIRED' | 'INCOMPLETE';

export class TransitionError extends Error {
  constructor(readonly code: TransitionErrorCode, message: string) {
    super(message);
    this.name = 'TransitionError';
  }
}

export interface TransitionContext {
  actor: Role | 'system';
  comment?: string;
  complete?: boolean;
}

export function nextState(state: ReportCardState, action: ReportCardAction, ctx: TransitionContext): ReportCardState {
  const t = transitions[action];
  if (!t.from.includes(state)) {
    throw new TransitionError('INVALID_TRANSITION', `"${actionLabels[action]}" não é permitido em "${reportCardStateLabels[state]}"`);
  }
  if (!t.roles.includes(ctx.actor)) throw new TransitionError('FORBIDDEN', 'Seu perfil não pode executar esta ação');
  if (t.requiresComment && !ctx.comment?.trim()) throw new TransitionError('COMMENT_REQUIRED', 'Informe o motivo');
  if (t.requiresComplete && !ctx.complete) {
    throw new TransitionError('INCOMPLETE', 'Há registros pendentes. Complete o boletim antes de continuar.');
  }
  return t.to;
}

/** Ações humanas disponíveis para o perfil no estado atual (para exibição; o servidor revalida). */
export function availableActions(state: ReportCardState, role: Role): ReportCardAction[] {
  return (Object.keys(transitions) as ReportCardAction[]).filter((a) => {
    const t = transitions[a];
    return t.from.includes(state) && t.roles.includes(role) && a !== 'START' && a !== 'ARCHIVE';
  });
}
