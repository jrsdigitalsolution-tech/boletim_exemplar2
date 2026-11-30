import { useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router';
import { Check, FileCheck2, RotateCcw } from 'lucide-react';
import { availableActions } from '@semear/contracts';
import { Star } from '@semear/illustrations';
import { Avatar, Button, Card, EmptyState, LoadingRegion, Modal, Skeleton, StatusPill, TextArea, useToast } from '@semear/ui';
import { api, qk, type ReviewItem } from '../../lib/api';
import { formatRelative, shortHash } from '../../lib/format';
import { useDocumentTitle, useIsMobile } from '../../lib/hooks';
import { stateUi } from '../../lib/report-card-ui';
import { PageHeader, QueryError, Stagger } from '../../components/Page';
import { StatusAvatar } from '../../components/StatusAvatar';
import { useSession } from '../../app/session';
import s from './Review.module.css';
import { viewTransitions } from '../../lib/view-transitions';

export function ReviewPage() {
  useDocumentTitle('Revisão');
  const qc = useQueryClient();
  const toast = useToast();
  const isMobile = useIsMobile();
  const { actor } = useSession();
  const q = useQuery({ queryKey: qk.reviewQueue, queryFn: api.listReviewQueue });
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
      toast.show({ tone: 'success', title: `Publicado — versão ${v.versionNumber}`, description: `${it.studentName} · SHA-256 ${shortHash(v.sha256)}` });
    },
    onError: fail,
  });

  return (
    <>
      <PageHeader title="Revisão e publicação" subtitle="Boletins aguardando revisão ou aprovados para publicação." />
      {q.isPending && (
        <LoadingRegion label="Carregando fila de revisão">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} height={76} radius={16} />
          ))}
        </LoadingRegion>
      )}
      {q.isError && <QueryError error={q.error} onRetry={() => q.refetch()} />}
      {q.data?.length === 0 && <EmptyState illustration={<Star size={120} />} title="Tudo em dia" description="Não há boletins aguardando revisão ou publicação." />}
      {q.data && q.data.length > 0 && (
        <>
          {isMobile && (
            <h2 className={s.section}>
              Na fila <span>{q.data.length}</span>
            </h2>
          )}
          <Stagger as="ul" className={s.list}>
            {q.data.map((it) => {
              const ui = stateUi[it.summary.state];
              const actions = availableActions(it.summary.state, actor.role);
              return (
                <Card key={it.summary.id} className={s.item}>
                  {/* Celular: status como selo no avatar; desktop: etiqueta com texto. */}
                  {isMobile ? (
                    <StatusAvatar name={it.studentName} seed={it.summary.studentId} tone={ui.tone} icon={ui.icon} label={ui.label} />
                  ) : (
                    <Avatar name={it.studentName} seed={it.summary.studentId} size={40} />
                  )}
                  <div className={s.info}>
                    <Link to={`/alunos/${it.summary.studentId}?aba=boletim`} className={s.name} viewTransition={viewTransitions}>
                      {it.studentName}
                    </Link>
                    <span className={s.meta}>
                      {isMobile ? `${it.className} · ${ui.label} · ${formatRelative(it.summary.updatedAt)}` : `${it.className} · ${it.periodName} · atualizado ${formatRelative(it.summary.updatedAt)}`}
                    </span>
                  </div>
                  {!isMobile && (
                    <StatusPill tone={ui.tone} icon={ui.icon}>
                      {ui.label}
                    </StatusPill>
                  )}
                  <div className={s.actions}>
                    {actions.includes('RETURN') && (
                      <Button variant="secondary" size="sm" collapseLabel icon={<RotateCcw aria-hidden size={16} />} onPress={() => setReturning(it)}>
                        Devolver
                      </Button>
                    )}
                    {actions.includes('APPROVE') && (
                      <Button
                        size="sm"
                        collapseLabel
                        icon={<Check aria-hidden size={16} />}
                        onPress={() => approve.mutate(it)}
                        isPending={approve.isPending && approve.variables?.summary.id === it.summary.id}
                      >
                        Aprovar
                      </Button>
                    )}
                    {actions.includes('PUBLISH') && (
                      <Button
                        size="sm"
                        collapseLabel
                        icon={<FileCheck2 aria-hidden size={16} />}
                        onPress={() => {
                          idempotencyKey.current = crypto.randomUUID();
                          setPublishing(it);
                        }}
                      >
                        Publicar
                      </Button>
                    )}
                  </div>
                </Card>
              );
            })}
          </Stagger>
        </>
      )}

      <Modal
        isOpen={!!returning}
        onOpenChange={(o) => !o && setReturning(null)}
        title="Devolver para correção"
        description={returning ? `Boletim de ${returning.studentName}. O motivo fica registrado no histórico.` : undefined}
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
        <TextArea label="Motivo da devolução" value={comment} onChange={setComment} maxLength={500} isRequired />
      </Modal>

      <Modal
        isOpen={!!publishing}
        onOpenChange={(o) => !o && !publish.isPending && setPublishing(null)}
        title="Publicar boletim oficial"
        description={publishing ? `${publishing.studentName} · ${publishing.periodName}` : undefined}
        footer={
          <>
            <Button variant="secondary" isDisabled={publish.isPending} onPress={() => setPublishing(null)}>
              Cancelar
            </Button>
            <Button
              isPending={publish.isPending}
              onPress={() => {
                if (!publishing || publishLock.current) return;
                publishLock.current = true;
                publish.mutate(publishing, { onSettled: () => (publishLock.current = false) });
              }}
            >
              Confirmar publicação
            </Button>
          </>
        }
      >
        <p className={s.warn}>
          A publicação cria uma <strong>versão oficial imutável</strong>, com hash SHA-256 e registro de quem aprovou e publicou. Depois dela, correções só
          acontecem por retificação formal.
        </p>
      </Modal>
    </>
  );
}
