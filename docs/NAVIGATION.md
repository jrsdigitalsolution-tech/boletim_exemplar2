# Mapa de navegação

Hierarquia do módulo: **Instituição → Ano letivo → Etapa → Turma → Aluno → Boletim.**
O contexto de instituição vem da sessão (nunca da URL); o ano letivo selecionado fica em parâmetro de busca (`?ano=`), visível e compartilhável internamente sem expor dados.

## Rotas — área da escola (gestor, coordenação, professor)

```
/entrar                                   Login (+ MFA)
/                                         → redireciona para /painel (gestor/coord.) ou /turmas (professor)
/painel                                   Dashboard do gestor (filtros: ano, etapa, turma, período)
/turmas                                   Turmas agrupadas por etapa (Infantil · Anos iniciais · Anos finais)
/turmas/:turmaId                          Alunos da turma (cards | lista), busca, filtros, paginação   ┐ abas "Alunos | Chamada"
/turmas/:turmaId/chamada?data=AAAA-MM-DD  Chamada diária (padrão: hoje); faixa da semana; correção    ┘ (ADR-0012)
/turmas/:turmaId/boletins/:periodoId      Editor do boletim da turma (navegação aluno↔componente)
/alunos/:alunoId                          Perfil do aluno
    ?aba=visao-geral | boletim | anual | presenca | evolucao | historico | documentos
    (computador: abas; celular: menu de seções e cada seção como subpágina, "voltar" retorna ao menu)
/alunos/:alunoId/boletins/:boletimId      Boletim (visualização, pré-visualização PDF, histórico de versões)
/revisao                                  Fila de revisão (coordenação)
/pendencias                               Pendências do usuário
/configuracoes/escola                     Identidade visual, nomenclaturas, etapas
/configuracoes/ano-letivo                 Anos e períodos avaliativos
/configuracoes/regras                     Regras avaliativas (versões, aprovação)
/configuracoes/pessoas                    Professores, alunos, responsáveis, vínculos
/configuracoes/permissoes                 Perfis e escopos
/auditoria                                Registros autorizados
```

## Rotas — portal dos responsáveis

```
/familia                                  Seleção do aluno (se mais de um vínculo)
/familia/:alunoId                         Boletins publicados, evolução, documentos
/familia/:alunoId/boletins/:versaoId      Visualização + download PDF + registrar ciência
/familia/solicitacoes                     Solicitar correção (canal institucional)
```

## Layout

- **Desktop (≥ 1024 px):** sidebar fixa recolhível (ícone + rótulo), topbar com seletor de ano letivo, busca e perfil.
- **Tablet (768–1023):** sidebar em modo trilho (ícones com tooltip).
- **Mobile (< 768):** barra inferior com 4 destinos principais + menu "Mais"; editor em modo de etapa única por aluno.
- Breadcrumbs em todas as páginas profundas; atalho `Ctrl/⌘+K` para busca de turmas/alunos (dentro do escopo).

## Fluxos principais

1. **Professor preenche:** Turmas → Turma → "Preencher boletins" → editor (aluno 1 … n, autosave) → "Enviar para revisão".
1a. **Professor faz a chamada:** Turmas → "Chamada de hoje" → marca cada aluno (autosave) → "Concluir chamada". Dias anteriores do período: faixa da semana → "Corrigir chamada".
2. **Coordenação revisa:** Revisão → boletim → comentar/devolver ou aprovar.
3. **Gestor publica:** Painel → indicador "Aprovados não publicados" → lista → publicar em lote (cada item transacional e idempotente) → notificações (se habilitadas).
4. **Responsável consulta:** notificação sem conteúdo → login → boletim → PDF → "Li e estou ciente".
4a. **Portal das famílias (protótipo, `/familia`):** Início (filhos, atalhos, últimos avisos) · Boletim do ano (`/familia/:aluno/boletim`) · Frequência (`/familia/:aluno/frequencia`) · Avisos (`/familia/avisos`). Celular: barra inferior flutuante; computador: barra superior. Troca entre irmãos mantém a seção atual.
5. **Retificação:** boletim publicado → "Solicitar retificação" (motivo) → autorização → nova versão vinculada → responsáveis notificados.
