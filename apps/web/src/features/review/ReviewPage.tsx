import { useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router';
import { AnimatePresence } from 'motion/react';
import * as m from 'motion/react-m';
import { BellRing, Calculator, Check, Fingerprint, Lock, MessageSquareText, RotateCcw, SpellCheck, Stamp, UserCheck } from 'lucide-react';
import { availableActions } from '@semear/contracts';
import { Star } from '@semear/illustrations';
import { Avatar, Button, cx, EmptyState, LoadingRegion, Modal, Skeleton, TextArea, useToast } from '@semear/ui';
import { motion as tokens } from '@semear/tokens';
import { api, qk, type ReviewItem } from '../../lib/api';
import { formatRelative, shortHash } from '../../lib/format';
import { useDocumentTitle } from '../../lib/hooks';
import { stateUi } from '../../lib/report-card-ui';
import { PageHeader, QueryError } from '../../components/Page';
import { useSession } from '../../app/session';
import s from './Review.module.css';
import { viewTransitions } from '../../lib/view-transitions';

type Step = 'review' | 'publish';
const stepOf = (it: ReviewItem): Step => (it.summary.state === 'APPROVED' ? 'publish' : 'review');
const STEPS: { id: Step; n: number; label: string }[] = [
  { id: 'review', n: 1, label: 'Revisar' },
  { id: 'publish', n: 2, label: 'Publicar' },
];
const REASONS = [
  { label: 'Pareceres', text: 'Faltam pareceres', icon: MessageSquareText },
  { label: 'Notas', text: 'Conferir as notas', icon: Calculator },
  { label: 'Ortografia', text: 'Revisar a ortografia', icon: SpellCheck },
];
/** Liga/desliga um motivo frequente como uma linha do texto, sem mexer no que a pessoa escreveu. */
const toggleReason = (text: string, reason: string) => {
  const line = `${reason}.`;
  const lines = text.split('\n').filter((l) => l.trim());
  return (lines.includes(line) ? lines.filter((l) => l !== line) : [...lines, line]).join('\n');
};
const soft = { duration: tokens.duration.base, ease: [0.2, 0.75, 0.22, 1] as const };

/** Mesa de revisão: as duas etapas do fluxo no topo (também filtram) e a fila agrupada por turma. */
export function ReviewPage() {
  useDocumentTitle('Revisão');
  const qc = useQueryClient();
  const toast = useToast();
  const { actor } = useSession();
  const q = useQuery({ queryKey: qk.reviewQueue, queryFn: api.listReviewQueue });
  const [step, setStep] = useState<Step | null>(null);
  const [returning, setReturning] = useState<ReviewItem | null>(null);
  const [publishing, setPublishing] = useState<ReviewItem | null>(null);
  const [comment, setComment] = useState('');
  // Uma chave por intenção de publicação: cliques repetidos/reenvios reutilizam a mesma chave.
  const idempotencyKey = useRef<string>('');
  // Trava síncrona contra duplo clique (o estado isPending só atualiza no próximo render).
  const publishLock = useRef(false);

  const refresh = (studentId: string) => {
    void qc.invalidateQueries({ queryKey: qk.reviewQueue });
    void qc.invalidateQueries({ queryKey: ['dashboard'] });
    void qc.invalidateQueries({ queryKey: ['students'] });
    void qc.invalidateQueries({ queryKey: qk.classes });
    void qc.invalidateQueries({ queryKey: qk.versions(studentId) });
    void qc.invalidateQueries({ queryKey: qk.student(studentId) });
    void qc.invalidateQueries({ queryKey: ['reportCard', studentId] });
  };
  /** Aplica a resposta do servidor na lista imediatamente: nenhum botão fica com estado desatualizado. */
  const patchQueue = (id: string, next: ReviewItem['summary'] | null) =>
    qc.setQueryData<ReviewItem[]>(qk.reviewQueue, (list) =>
      list?.flatMap((i) => (i.summary.id !== id ? [i] : next ? [{ ...i, summary: next }] : [])),
    );
  const fail = (e: unknown) => toast.show({ tone: 'danger', title: 'Não foi possível concluir', description: e instanceof Error ? e.message : undefined });

  const approve = useMutation({
    mutationFn: (it: ReviewItem) => api.transition(it.summary.id, 'APPROVE'),
    onSuccess: (next, it) => {
      patchQueue(it.summary.id, next);
      refresh(it.summary.studentId);
      toast.show({ tone: 'success', title: 'Boletim aprovado', description: it.studentName });
    },
    onError: fail,
  });
  const giveBack = useMutation({
    mutationFn: ({ it, text }: { it: ReviewItem; text: string }) => api.transition(it.summary.id, 'RETURN', text),
    onSuccess: (_r, { it }) => {
      patchQueue(it.summary.id, null);
      refresh(it.summary.studentId);
      setReturning(null);
      setComment('');
      toast.show({ tone: 'info', title: 'Devolvido para correção', description: it.studentName });
    },
    onError: fail,
  });
  const publish = useMutation({
    mutationFn: (it: ReviewItem) => api.publish(it.summary.id, idempotencyKey.current),
    onSuccess: (v, it) => {
      patchQueue(it.summary.id, null);
      refresh(it.summary.studentId);
      setPublishing(null);
      toast.show({ tone: 'success', title: `Publicado — versão ${v.versionNumber}`, description: `${it.studentName}, SHA-256 ${shortHash(v.sha256)}` });
    },
    onError: fail,
  });

  const all = q.data ?? [];
  const count = (id: Step) => all.filter((it) => stepOf(it) === id).length;
  const shown = step ? all.filter((it) => stepOf(it) === step) : all;
  const groups = [...new Set(shown.map((it) => it.className))]
    .sort((a, b) => a.localeCompare(b, 'pt-BR', { numeric: true }))
    .map((name) => ({ name, items: shown.filter((it) => it.className === name).sort((a, b) => a.studentName.localeCompare(b.studentName, 'pt-BR')) }));

  return (
    <>
      <PageHeader compact title="Revisão e publicação" subtitle="Confira os boletins enviados pelos professores e publique os aprovados para as famílias." />
      {q.isPending && (
        <LoadingRegion label="Carregando fila de revisão">
          <Skeleton height={132} radius={10} />
          {Array.from({ length: 5 }, (_, i) => (
            <div key={i} className={s.skelRow}>
              <Skeleton width={40} height={40} radius={999} />
              <span>
                <Skeleton width="45%" height={14} />
                <Skeleton width="28%" height={12} />
              </span>
              <Skeleton width={88} height={34} radius={6} />
            </div>
          ))}
        </LoadingRegion>
      )}
      {q.isError && <QueryError error={q.error} onRetry={() => q.refetch()} />}
      {q.data?.length === 0 && <EmptyState illustration={<Star size={120} />} title="Tudo em dia" description="Não há boletins aguardando revisão ou publicação." />}

      {all.length > 0 && (
        <>
          <m.section className={s.hero} aria-labelledby="etapas" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={soft}>
            <Stamp className={s.heroArt} aria-hidden strokeWidth={1.2} />
            <h2 id="etapas" className={s.heroTitle}>
              {all.length === 1 ? '1 boletim espera por você' : `${all.length} boletins esperam por você`}
            </h2>
            <div className={s.steps} role="group" aria-label="Filtrar por etapa">
              {STEPS.map(({ id, n, label }, i) => (
                <span key={id} className={s.stepWrap}>
                  {i > 0 && <span className={s.stepArrow} aria-hidden />}
                  <button type="button" className={s.step} aria-pressed={step === id} onClick={() => setStep(step === id ? null : id)}>
                    {step === id && <m.span layoutId="review-step" className={s.stepPill} transition={tokens.spring.snappy} />}
                    <span className={s.stepN} aria-hidden>
                      {n}
                    </span>
                    <span className={s.stepLabel}>{label}</span>
                    <strong className={s.stepCount}>{count(id)}</strong>
                  </button>
                </span>
              ))}
            </div>
          </m.section>

          {shown.length === 0 && <p className={s.none}>Nenhum boletim nesta etapa agora.</p>}
          <div className="postit-mix">
          {groups.map((g) => (
            <section key={g.name} className={s.group} aria-labelledby={`grupo-${g.name}`}>
              <h3 id={`grupo-${g.name}`} className={s.groupTitle}>
                {g.name}
                <span>{g.items.length === 1 ? '1 boletim' : `${g.items.length} boletins`}</span>
              </h3>
              <ul className={s.list}>
                <AnimatePresence initial={false}>
                  {g.items.map((it) => (
                    <Row
                      key={it.summary.id}
                      it={it}
                      actions={availableActions(it.summary.state, actor.role)}
                      approving={approve.isPending && approve.variables?.summary.id === it.summary.id}
                      onApprove={() => approve.mutate(it)}
                      onReturn={() => setReturning(it)}
                      onPublish={() => {
                        idempotencyKey.current = crypto.randomUUID();
                        setPublishing(it);
                      }}
                    />
                  ))}
                </AnimatePresence>
              </ul>
            </section>
          ))}
          </div>
        </>
      )}

      <Modal
        isOpen={!!returning}
        onOpenChange={(o) => !o && setReturning(null)}
        title="Devolver para correção"
        description="O motivo fica registrado no histórico e o professor vê o que corrigir."
        footer={
          <>
            <Button variant="secondary" onPress={() => setReturning(null)}>
              Cancelar
            </Button>
            <Button isDisabled={!comment.trim()} isPending={giveBack.isPending} onPress={() => returning && giveBack.mutate({ it: returning, text: comment.trim() })}>
              Devolver
            </Button>
          </>
        }
      >
        {returning && <StudentNote it={returning} />}
        <div className={s.reasons} role="group" aria-label="Motivos frequentes (acrescentam uma linha ao texto)">
          {REASONS.map(({ label, text, icon: Icon }) => {
            const on = comment.split('\n').includes(`${text}.`);
            return (
              <button key={text} type="button" className={s.reason} aria-pressed={on} onClick={() => setComment((c) => toggleReason(c, text))}>
                {on ? <Check key="on" aria-hidden size={16} className={s.reasonCheck} /> : <Icon aria-hidden size={16} />}
                {label}
              </button>
            );
          })}
        </div>
        <TextArea className={s.notebook} label="Motivo da devolução" value={comment} onChange={setComment} maxLength={500} rows={5} isRequired />
      </Modal>

      <Modal
        isOpen={!!publishing}
        onOpenChange={(o) => !o && !publish.isPending && setPublishing(null)}
        title="Publicar boletim oficial"
        description="Confira o que acontece ao publicar este boletim."
        footer={
          <>
            <Button variant="secondary" isDisabled={publish.isPending} onPress={() => setPublishing(null)}>
              Cancelar
            </Button>
            <Button
              isPending={publish.isPending}
              icon={<Stamp aria-hidden size={16} />}
              onPress={() => {
                if (!publishing || publishLock.current) return;
                publishLock.current = true;
                publish.mutate(publishing, { onSettled: () => (publishLock.current = false) });
              }}
            >
              Publicar
            </Button>
          </>
        }
      >
        {publishing && <StudentNote it={publishing} />}
        <ul className={s.effects}>
          <li>
            <Lock aria-hidden size={18} />
            <span>
              Cria uma <strong>versão oficial imutável</strong>; correções depois só por retificação formal.
            </span>
          </li>
          <li>
            <Fingerprint aria-hidden size={18} />
            <span>Gera um código de integridade (SHA-256) para conferir que nada foi alterado.</span>
          </li>
          <li>
            <UserCheck aria-hidden size={18} />
            <span>Registra quem aprovou e quem publicou.</span>
          </li>
          <li>
            <BellRing aria-hidden size={18} />
            <span>A família passa a ver o boletim no portal.</span>
          </li>
        </ul>
      </Modal>
    </>
  );
}

/** Post-it com o boletim em questão, no topo dos diálogos de devolução e publicação. */
function StudentNote({ it }: { it: ReviewItem }) {
  return (
    <div className={s.note}>
      <Avatar name={it.studentName} seed={it.summary.studentId} size={40} />
      <span>
        <strong>{it.studentName}</strong>
        <small>
          {it.className}, {it.periodName}
        </small>
      </span>
    </div>
  );
}

function Row({
  it,
  actions,
  approving,
  onApprove,
  onReturn,
  onPublish,
}: {
  it: ReviewItem;
  actions: ReturnType<typeof availableActions>;
  approving: boolean;
  onApprove: () => void;
  onReturn: () => void;
  onPublish: () => void;
}) {
  const ui = stateUi[it.summary.state];
  // O carimbo só "bate" quando a etapa muda diante do usuário (ex.: ao aprovar), não ao abrir a lista.
  const [firstState] = useState(it.summary.state);
  return (
    <m.li layout="position" className={s.row} exit={{ opacity: 0, height: 0, paddingTop: 0, paddingBottom: 0, transition: soft }} transition={soft}>
      <Avatar name={it.studentName} seed={it.summary.studentId} size={40} />
      <span className={s.info}>
        <Link to={`/alunos/${it.summary.studentId}?aba=boletim`} className={s.name} viewTransition={viewTransitions}>
          {it.studentName}
        </Link>
        <span className={s.meta}>
          <m.span
            key={it.summary.state}
            className={cx(s.state, s[`tone-${ui.tone}`])}
            initial={it.summary.state === firstState ? false : { scale: 1.6, rotate: -10, opacity: 0 }}
            animate={{ scale: 1, rotate: 0, opacity: 1 }}
            transition={tokens.spring.snappy}
          >
            <ui.icon aria-hidden size={13} /> {ui.label}
          </m.span>
          <span className={s.when}>{formatRelative(it.summary.updatedAt)}</span>
        </span>
      </span>
      <span className={s.actions}>
        {actions.includes('RETURN') && (
          <Button variant="secondary" size="sm" collapseLabel icon={<RotateCcw aria-hidden size={16} />} onPress={onReturn}>
            Devolver
          </Button>
        )}
        {actions.includes('APPROVE') && (
          <Button size="sm" collapseLabel icon={<Check aria-hidden size={16} />} onPress={onApprove} isPending={approving}>
            Aprovar
          </Button>
        )}
        {actions.includes('PUBLISH') && (
          <Button size="sm" collapseLabel icon={<Stamp aria-hidden size={16} />} onPress={onPublish}>
            Publicar
          </Button>
        )}
      </span>
    </m.li>
  );
}
