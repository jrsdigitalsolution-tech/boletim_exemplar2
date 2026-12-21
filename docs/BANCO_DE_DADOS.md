# Banco de dados do Semear no Supabase — guia em português simples

> Etapa 1 de 2: estrutura (esquemas, tabelas, colunas, criptografia e trancamento).
> Etapa 2, a seguir: logins, papéis e permissões (as funções do esquema `api`).
> Decisão registrada no [ADR-0016](adr/0016-supabase-esquema-api-e-criptografia.md).
> O SQL está em [supabase/migrations/](../supabase/migrations/), em 7 arquivos que rodam em ordem.

## 1. A ideia em uma frase

Os dados ficam guardados em "gavetas" (esquemas) trancadas. A única porta aberta para o aplicativo é o esquema **`api`**, e cada função dessa porta confere quem está pedindo antes de entregar qualquer coisa. Dados sensíveis de crianças e famílias ficam **criptografados**, e a chave fica com você, no cofre do Supabase.

## 2. As gavetas (esquemas)

| Esquema | O que guarda | Aberto para o aplicativo? |
|---|---|---|
| `api` | A porta de entrada: só funções que verificam permissão | **Sim, é o único** |
| `escola` | Escola, anos letivos, etapas, trimestres, turmas, disciplinas, campos de experiência, níveis do Infantil, regras de nota | Não |
| `pessoas` | Alunos, responsáveis, usuários, papéis, matrículas, quem pode buscar a criança | Não |
| `sensivel` | Saúde, endereços, documentos, contatos, restrições judiciais, consentimentos — **criptografados** | Não |
| `frequencia` | Chamada diária e histórico de correções | Não |
| `boletim` | Boletins, notas, pareceres, revisão, versões publicadas e PDFs | Não |
| `auditoria` | Quem fez o quê e quando; quem abriu dado sensível | Não |
| `privado` | Funções internas (criptografia, gatilhos) | Não |

## 3. As tabelas, uma a uma

O Semear atende **uma escola só**: os dados dela ficam em `escola.instituicao` (uma linha, travada) e as outras tabelas não repetem isso. Toda tabela tem: `id` (identificador único), `criado_em`, `atualizado_em`, `atualizado_por` e `versao_linha` (o número que impede duas pessoas de salvarem por cima uma da outra). Cada coluna também tem uma explicação gravada no próprio banco (aparece no painel do Supabase).

### `escola`
| Tabela | O que é | Principais colunas |
|---|---|---|
| `instituicao` | A escola (uma linha só) | nome, nome_curto, codigo_inep, fuso_horario |
| `anos_letivos` | O ano (ex.: 2026) | ano, rotulo, inicia_em, termina_em, situacao |
| `etapas` | Infantil, Fundamental anos iniciais e finais | tipo, nome, ordem |
| `periodos_avaliativos` | Os 3 trimestres (um boletim por trimestre) | nome, ordem, inicia_em, termina_em, situacao (futuro, atual, encerrado) |
| `dias_sem_aula` | Feriados e recessos | data, motivo |
| `turmas` | Ex.: "Infantil 4 — Girassol" (ficha da turma em Cadastros) | nome, turno, etapa, ano letivo, ilustracao |
| `componentes_curriculares` | Matérias do Fundamental (ficha da matéria em Cadastros) | nome, tipos_de_etapa, ordem |
| `campos_experiencia` | Campos da BNCC do Infantil | codigo, nome, descricao |
| `indicadores_qualitativos` | Iniciando, Em evolução, Consolidando | rotulo, descricao, nivel |
| `regras_avaliativas` e `_versoes` | Como a nota é calculada | definicao (escala, média, recuperação), aprovada_em — **versão aprovada não muda** |
| `regras_por_etapa` | Qual regra vale para cada etapa no ano | ano, etapa, versão da regra |

### `pessoas`
| Tabela | O que é | Principais colunas |
|---|---|---|
| `usuarios` | Quem faz login | nome_exibicao (e-mail e senha ficam no Supabase Auth) |
| `vinculos` | Papel de cada usuário na escola | papel (gestor, coordenador, professor, responsavel), inicia_em, encerra_em |
| `turmas_do_profissional` | Turmas que cada professor(a) ou coordenador(a) atende | turma, funcao, componente |
| `equipe` | Ficha básica de quem trabalha na escola, com ou sem acesso ao sistema (secretaria, portaria, cozinha, limpeza) | nome_completo, funcao, celular_cifrado, email_cifrado, cpf_cifrado, admitido_em, desligado_em, conta e convite |
| `equipe_turmas` | Turmas escolhidas na ficha de professor(a) ou coordenação | equipe, turma |
| `alunos` | Aluno(a) | nome_completo, nome_social, data_nascimento, matricula, foto_caminho, foto_consentida_em |
| `matriculas` | Aluno numa turma | situacao, inicia_em, encerra_em (uma ativa por aluno) |
| `responsaveis` | Responsável | nome_completo, login do portal |
| `alunos_responsaveis` | Ligação aluno ↔ responsável | parentesco, acessa_portal, autorizado_a_buscar, contato_principal |
| `autorizados_a_buscar` | Outras pessoas que podem buscar | nome, parentesco, documento e telefone **criptografados**, valido_ate |
| `avisos_de_busca` | "Hoje quem busca é a Tia Marta" | data, quem busca, quem avisou |

### `sensivel` (tudo criptografado)
| Tabela | O que é | Colunas |
|---|---|---|
| `saude_alunos` | Alergia, condição de saúde, medicação, restrição alimentar, necessidade educacional | categoria (aberta, para o aviso "Atenção à saúde"), descricao_cifrada, cuidados_cifrados, origem |
| `enderecos` | Endereço do aluno ou responsável | logradouro, número, complemento, bairro, CEP e cidade **cifrados**; só a UF aberta |
| `documentos_pessoais` | CPF, RG, certidão, NIS, cartão SUS (só se a escola precisar) | numero_cifrado + numero_indice (impressão digital para busca sem abrir) |
| `contatos_responsaveis` | Celular, telefone, e-mail de contato | valor_cifrado + valor_indice |
| `restricoes_judiciais` | Decisões de guarda ou contato | tipo, descrição e processo **cifrados**, vigência |
| `consentimentos` | Foto, saúde, WhatsApp | finalidade, versão do termo, concedido_em, revogado_em |

### `frequencia`
| Tabela | O que é | Colunas |
|---|---|---|
| `chamadas` | Uma por turma e dia letivo | data, situacao (nao_iniciada, em_andamento, concluida), quem concluiu |
| `marcacoes` | Presença de cada aluno | marcacao (presente, falta, falta_justificada), motivo (atestado_apresentado, outro_motivo_informado — **sem texto livre**) |
| `correcoes` | Mudanças em chamadas já concluídas | antes, depois, quem, quando — gravada sozinha pelo banco e **não muda** |

### `boletim`
| Tabela | O que é | Colunas |
|---|---|---|
| `boletins` | Boletim de um aluno num trimestre | situacao (rascunho → publicado), parecer_geral, regra usada |
| `atividades` | Fundamental: atividades com pontos | rotulo, tipo (regular, recuperação), pontos_maximos, situacao (pendente, lançada, ausente, dispensada), pontos |
| `pareceres_componentes` | Parecer por disciplina | texto |
| `registros_infantil` | Infantil: nível e observação por campo | indicador, observacao |
| `historico_situacoes` | Enviar, devolver, aprovar, publicar... | ação, antes, depois, motivo, quem, quando — **não muda** |
| `comentarios_revisao` | Comentários da coordenação | texto, resolvido_em |
| `versoes_publicadas` | A fotografia oficial publicada | conteudo, sha256 (prova de que não foi alterado), quem publicou e aprovou — **não muda** |
| `documentos_pdf` | O PDF de cada versão | caminho no armazenamento privado, sha256, tamanho — **não muda** |
| `retificacoes` | Correção de boletim publicado | motivo, quem pediu, quem autorizou (pessoas diferentes) |
| `ciencias_responsaveis` | A família abriu e deu ciência | visualizado_em, ciente_em |

### `auditoria`
| Tabela | O que é |
|---|---|
| `eventos` | Histórico de alterações das telas. Cada evento carrega o hash do anterior: se alguém mexer por fora, a corrente quebra. **Não muda.** |
| `acessos_sensiveis` | Cada vez que alguém abre um dado sensível: quem, quando, qual e para quê. **Não muda.** |

### O que não vira coluna
- **Pendências, percentuais de frequência, médias, "faltas seguidas" e avisos do portal** são calculados a partir dos dados acima, nunca digitados. Assim não ficam desencontrados.
- **Fotos e PDFs** ficam no armazenamento privado do Supabase (Storage); o banco guarda só o caminho.
- **Senhas e e-mails de login** ficam no Supabase Auth.

## 4. Chaves de criptografia — você faz, ninguém vê

São duas chaves, criadas **por você** no painel do Supabase, em **SQL Editor**. O comando abaixo gera a chave aleatória dentro do próprio Supabase e a guarda no cofre (Vault): ninguém a digita, ninguém a vê, e ela não fica em nenhum arquivo do projeto.

```sql
select vault.create_secret(encode(extensions.gen_random_bytes(32), 'base64'), 'semear_chave_dados_sensiveis', 'Cifra saúde, endereços, documentos e contatos');
select vault.create_secret(encode(extensions.gen_random_bytes(32), 'base64'), 'semear_chave_indice_cego', 'Impressão digital para buscar CPF e contatos sem decifrar');
```

- **Para que servem:** a primeira tranca o conteúdo sensível; a segunda gera a "impressão digital" que permite achar um CPF repetido sem abrir nenhum.
- **Riscos:** se a chave for perdida, os dados cifrados **não voltam**. Se vazar junto com uma cópia do banco, os dados podem ser lidos. Por isso: faça cópia de segurança do Vault com acesso restrito, não exporte essas chaves e nunca as cole em mensagens.
- **Troca de chave** (rotação): fica para a etapa de operação, com rotina própria.

## 5. Como aplicar (você faz)

1. Crie as duas chaves (seção 4).
2. Rode os 11 arquivos de [supabase/migrations/](../supabase/migrations/) **em ordem**, pelo SQL Editor ou com `supabase db push` no seu computador.
3. Em **Project Settings → Data API → Exposed schemas**, deixe **somente `api`** (tire `public` e `graphql_public`). Se o GraphQL não for usado, desative-o.
4. A chave `service_role` passa por cima de todas as travas: guarde-a só em segredo de servidor ou do CI, **nunca** no aplicativo. O aplicativo usa só a chave pública (`anon`).

Por enquanto o esquema `api` tem só `quem_sou_eu`, que confere se a conta tem acesso. As funções de cadastro, chamada e boletim entram nas próximas etapas.

## 6. Proteções que o próprio banco garante

- No máximo 3 trimestres por ano e um só trimestre "atual" de cada vez.
- Boletim só muda em rascunho, em elaboração ou devolvido; publicado vira versão imutável.
- Infantil não aceita notas; Fundamental não aceita indicadores do Infantil.
- Ponto vazio nunca vira zero (`pendente` ≠ `lancada` com 0).
- Correção de chamada concluída é registrada sozinha, com antes e depois.
- Auditoria, correções, versões publicadas e PDFs não podem ser alterados nem apagados.
- Justificativa de falta sem texto livre; parecer e auditoria orientados a não conter saúde.

## 7. A validar (não decidido por nós)

- Base legal, termos de consentimento e prazos de guarda de cada dado (jurídico e escola).
- Quais documentos a escola realmente precisa (CPF do responsável? NIS?).
- Nomes dos níveis do Infantil e a regra de nota (coordenação pedagógica).
- Se a criptografia deve sair do banco para um servidor próprio (ver ADR-0016, "Alternativas").
- O esquema ainda **não foi executado** em nenhum PostgreSQL: só revisado. Antes de usar com qualquer dado, rode num projeto Supabase **de teste**, com dados fictícios.

## 8. Login, convites e arquivos (arquivos 8, 9 e 10)

**Quem entra:** só quem a gestão convidou.
- O convite guarda o e-mail cifrado e vale 14 dias.
- Mesmo que alguém tente criar conta por fora, o banco recusa duas vezes.

**Arquivos:**

| Gaveta (bucket) | O que guarda | Limite | Quem vê |
|---|---|---|---|
| `fotos-alunos` | Foto do aluno, só com consentimento | WebP ou JPEG, até 300 KB | Gestão e quem atende a turma |
| `boletins-pdf` | PDF de cada versão publicada | PDF, até 2 MB | Gestão, quem atende a turma e a família depois de publicado |

- As duas gavetas são privadas: não existe link público.
- O banco confere que a foto é do aluno do caminho e que o PDF é da versão certa.
- Os arquivos ficam no Storage, fora das tabelas, então não pesam no banco.

**O que você liga no painel do Supabase (eu não vejo nenhum valor):**

1. **Authentication → Hooks:**
   - *Before User Created*: função `privado.gancho_antes_de_criar_usuario`.
   - *Password Verification Attempt*: função `privado.gancho_tentativa_de_senha`. Depende do plano; se não aparecer, os limites do item 4 seguram.
2. **Authentication → Providers → Google:** ligue e cole o ID e o segredo do cliente que você criar no Google Cloud. O segredo fica só no painel do Supabase.
3. **Authentication → URL Configuration:** o endereço do site e, nas URLs de retorno, o endereço do site terminado em `/entrar`.
4. **Authentication → Rate Limits** e **Attack Protection:**
   - limites de login e de e-mail baixos;
   - CAPTCHA (Turnstile ou hCaptcha) ligado.
5. **No seu `.env` local** (na raiz do projeto, nunca versionado):
   - `VITE_SUPABASE_URL`;
   - `VITE_SUPABASE_ANON_KEY`, que é a chave **pública**.

   A `service_role` nunca vai para esse arquivo. Sem essas duas variáveis, o aplicativo abre em modo demonstração.

**Riscos:**
- Se o gancho de criação estiver desligado, o gatilho ainda recusa a conta, mas a pessoa vê uma mensagem genérica.
- A chave pública vazada não é perigosa sozinha: sem convite e sem papel, a conta não lê nada.
