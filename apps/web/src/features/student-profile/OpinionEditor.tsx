import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { OPINION_MAX, type ReportCardSummary } from '@semear/contracts';
import { Button, Modal, SaveIndicator, TextArea, useToast } from '@semear/ui';
import { api, qk, type ReportCardDetail } from '../../lib/api';
import { formatDateTime, formatTime } from '../../lib/format';
import { useAutosave } from '../../lib/useAutosave';
import { InfoTip } from '../../components/InfoTip';
import { useIsMobile } from '../../lib/hooks';
import s from './StudentProfile.module.css';

const OPINION_HINT = 'Texto apresentado às famílias após a publicação. Evite informações de saúde ou dados sensíveis.';

/**
 * Parecer pedagógico editável no perfil do aluno (só para quem pode editar o boletim, em estado editável).
 * Grava pelo mesmo salvamento do editor (rascunho com controle de versão): sem sobrescrita silenciosa,
 * pendências reenviadas ao voltar a conexão e salvamento imediato ao sair da seção.
 */
export function OpinionEditor({ detail }: { detail: ReportCardDetail }) {
  const qc = useQueryClient();
  const toast = useToast();
  const isMobile = useIsMobile();
  const key = qk.reportCard(detail.student.id, detail.period.id);
  const [text, setText] = useState(detail.draft.generalOpinion);

  /** Cache coerente com o servidor: a folha abaixo mostra o parecer salvo; listas e perfil se atualizam. */
  const store = (summary: ReportCardSummary, draft = qc.getQueryData<ReportCardDetail>(key)?.draft) => {
    qc.setQueryData<ReportCardDetail>(key, (d) => (d && draft ? { ...d, summary, draft } : d));
    void qc.invalidateQueries({ queryKey: qk.student(detail.student.id) });
    void qc.invalidateQueries({ queryKey: qk.annualReport(detail.student.id) });
    void qc.invalidateQueries({ queryKey: ['students', summary.classId] });
  };

  const autosave = useAutosave<string, ReportCardSummary>({
    initialRowVersion: detail.summary.rowVersion,
    // Só o parecer muda: o restante do rascunho vem da versão mais recente conhecida do servidor.
    save: async (opinion, rv) => {
      const draft = { ...(qc.getQueryData<ReportCardDetail>(key)?.draft ?? detail.draft), generalOpinion: opinion };
      const next = await api.saveDraft(detail.summary.id, draft, rv);
      store(next, draft);
      return next;
    },
  });

  // Sair da seção não descarta o que foi digitado: salva na hora e avisa se não conseguir.
  const { flush, hasUnsaved } = autosave;
  useEffect(
    () => () =>
      void flush().then(
        (ok) => !ok && toast.show({ tone: 'warning', title: 'Parecer não salvo', description: 'Abra o boletim de novo para conferir e salvar o texto.' }),
      ),
    [flush], // eslint-disable-line react-hooks/exhaustive-deps
  );
  useEffect(() => {
    if (!hasUnsaved) return;
    const h = (e: BeforeUnloadEvent) => e.preventDefault();
    addEventListener('beforeunload', h);
    return () => removeEventListener('beforeunload', h);
  }, [hasUnsaved]);

  const conflict = autosave.conflict;
  return (
    <div className={s.opinionEditor}>
      <TextArea
        label="Parecer pedagógico geral"
        description={isMobile ? undefined : OPINION_HINT}
        value={text}
        onChange={(v) => {
          setText(v);
          if (v.length <= OPINION_MAX) autosave.schedule(v); // texto acima do limite não é enviado (o servidor recusaria)
        }}
        maxLength={OPINION_MAX}
        error={text.length > OPINION_MAX ? `Use no máximo ${OPINION_MAX} caracteres.` : undefined}
        rows={5}
      />
      <div className={s.opinionFoot}>
        <InfoTip title="Quem vê o parecer">{OPINION_HINT}</InfoTip>
        {autosave.status !== 'idle' && <SaveIndicator status={autosave.status} lastSavedAt={autosave.lastSavedAt ? formatTime(autosave.lastSavedAt) : null} />}
      </div>
      <Modal
        isOpen={!!conflict}
        onOpenChange={() => {}}
        isDismissable={false}
        role="alertdialog"
        title="O boletim foi alterado por outra pessoa"
        description={conflict && `${conflict.server.summary.updatedByName} salvou uma versão em ${formatDateTime(conflict.server.summary.updatedAt)}. Nada foi sobrescrito.`}
        footer={
          conflict && (
            <>
              <Button
                variant="secondary"
                onPress={() => {
                  autosave.resolveConflict('use-server');
                  setText(conflict.server.draft.generalOpinion);
                  store(conflict.server.summary, conflict.server.draft);
                }}
              >
                Usar a versão salva
              </Button>
              <Button
                onPress={() => {
                  store(conflict.server.summary, conflict.server.draft); // seu parecer entra sobre o restante salvo pela outra pessoa
                  autosave.resolveConflict('keep-mine');
                }}
              >
                Manter meu parecer
              </Button>
            </>
          )
        }
      >
        <div className={s.conflict}>
          <section>
            <h3>Versão salva por outra pessoa</h3>
            <p>{conflict?.server.draft.generalOpinion || '—'}</p>
          </section>
          <section>
            <h3>Seu texto (nesta tela)</h3>
            <p>{conflict?.local || '—'}</p>
          </section>
        </div>
      </Modal>
    </div>
  );
}
