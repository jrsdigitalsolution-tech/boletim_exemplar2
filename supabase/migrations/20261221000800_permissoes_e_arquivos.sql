-- =============================================================================
-- Semear — 8: quem pode ver o quê (funções de permissão) e armazenamento de arquivos
--   * fotos-alunos  -> foto de identificação, SÓ para a equipe (gestão e professores da turma).
--                      Famílias não veem. Só existe com consentimento registrado.
--   * boletins-pdf  -> PDF de cada versão publicada; gerado só pelo servidor, nunca apagado.
-- Ambos privados: não há link público; o aplicativo pede um link temporário.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Funções de permissão. Respondem só "sim" ou "não" sobre o usuário logado.
-- -----------------------------------------------------------------------------
create or replace function privado.tem_papel(p_papel text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
      from pessoas.vinculos v
      join pessoas.usuarios u on u.id = v.usuario_id
     where v.usuario_id = auth.uid()
       and v.papel = p_papel
       and v.inicia_em <= current_date
       and (v.encerra_em is null or v.encerra_em >= current_date)
       and u.desativado_em is null
  )
$$;
comment on function privado.tem_papel(text) is 'O usuário logado tem este papel ativo (gestor, coordenador, professor, responsavel)?';

create or replace function privado.eh_gestao()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$ select privado.tem_papel('gestor') $$;
comment on function privado.eh_gestao() is 'O usuário logado é da gestão escolar?';

create or replace function privado.atende_aluno(p_aluno uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
      from pessoas.matriculas m
      join pessoas.turmas_do_profissional tp on tp.turma_id = m.turma_id
      join pessoas.vinculos v on v.id = tp.vinculo_id
      join pessoas.usuarios u on u.id = v.usuario_id
     where m.aluno_id = p_aluno
       and m.situacao = 'ativa'
       and v.usuario_id = auth.uid()
       and v.papel in ('professor', 'coordenador')
       and (v.encerra_em is null or v.encerra_em >= current_date)
       and tp.inicia_em <= current_date
       and (tp.encerra_em is null or tp.encerra_em >= current_date)
       and u.desativado_em is null
  )
$$;
comment on function privado.atende_aluno(uuid) is 'O usuário logado é professor(a) ou coordenador(a) da turma atual deste aluno?';

create or replace function privado.responsavel_com_acesso(p_aluno uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
      from pessoas.alunos_responsaveis ar
      join pessoas.responsaveis r on r.id = ar.responsavel_id
     where ar.aluno_id = p_aluno
       and ar.acessa_portal
       and ar.encerrado_em is null
       and r.usuario_id = auth.uid()
       and r.arquivado_em is null
       and privado.tem_papel('responsavel')
       and not exists (
         select 1 from sensivel.restricoes_judiciais rj
          where rj.aluno_id = p_aluno
            and rj.responsavel_id = r.id
            and rj.tipo = 'sem_acesso_ao_portal'
            and rj.revogado_em is null
            and rj.vigente_desde <= current_date
            and (rj.vigente_ate is null or rj.vigente_ate >= current_date)
       )
  )
$$;
comment on function privado.responsavel_com_acesso(uuid) is 'O usuário logado é responsável com acesso ao portal deste aluno, sem restrição judicial vigente?';

create or replace function privado.pode_ver_boletim(p_boletim uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from boletim.boletins b
     where b.id = p_boletim
       and (privado.eh_gestao()
            or privado.atende_aluno(b.aluno_id)
            or (privado.responsavel_com_acesso(b.aluno_id)
                and exists (select 1 from boletim.versoes_publicadas vp where vp.boletim_id = b.id)))
  )
$$;
comment on function privado.pode_ver_boletim(uuid) is 'Equipe do aluno vê sempre; família só depois de publicado.';

create or replace function privado.consentiu_foto(p_aluno uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from sensivel.consentimentos c
     where c.aluno_id = p_aluno and c.finalidade = 'foto_do_aluno' and c.revogado_em is null
  )
$$;
comment on function privado.consentiu_foto(uuid) is 'Há consentimento vigente de um responsável para a foto deste aluno?';

-- As políticas de arquivo rodam como o usuário logado: ele precisa poder CHAMAR estas
-- funções (que só respondem sim/não). Nenhuma outra função do esquema privado é liberada.
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    grant usage on schema privado to authenticated;
    grant execute on function privado.tem_papel(text), privado.eh_gestao(), privado.atende_aluno(uuid),
      privado.responsavel_com_acesso(uuid), privado.pode_ver_boletim(uuid), privado.consentiu_foto(uuid) to authenticated;
  end if;
end $$;

-- -----------------------------------------------------------------------------
-- Buckets (Supabase Storage). Limites de tamanho e de tipo valem no servidor:
-- um arquivo maior ou de outro tipo é recusado, mesmo que o aplicativo falhe.
-- -----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('fotos-alunos', 'fotos-alunos', false, 307200, array['image/webp', 'image/jpeg']),
  ('boletins-pdf', 'boletins-pdf', false, 2097152, array['application/pdf'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Fotos: caminho "alunos/<id do aluno>/<id da foto>.webp". O CASE garante que o caminho é
-- validado antes de qualquer conversão (caminho estranho = acesso negado, sem erro).
create policy "fotos: equipe do aluno vê"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'fotos-alunos'
    and case when name ~ '^alunos/[0-9a-f-]{36}/[0-9a-f-]{36}\.(webp|jpg)$'
             then privado.eh_gestao() or privado.atende_aluno(split_part(name, '/', 2)::uuid)
             else false end
  );

create policy "fotos: gestão envia com consentimento"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'fotos-alunos'
    and case when name ~ '^alunos/[0-9a-f-]{36}/[0-9a-f-]{36}\.(webp|jpg)$'
             then privado.eh_gestao() and privado.consentiu_foto(split_part(name, '/', 2)::uuid)
             else false end
  );

create policy "fotos: gestão substitui"
  on storage.objects for update to authenticated
  using (bucket_id = 'fotos-alunos' and privado.eh_gestao())
  with check (
    bucket_id = 'fotos-alunos'
    and case when name ~ '^alunos/[0-9a-f-]{36}/[0-9a-f-]{36}\.(webp|jpg)$'
             then privado.eh_gestao() and privado.consentiu_foto(split_part(name, '/', 2)::uuid)
             else false end
  );

-- Apagar foto: gestão (ex.: consentimento revogado ou aluno desligado).
create policy "fotos: gestão apaga"
  on storage.objects for delete to authenticated
  using (bucket_id = 'fotos-alunos' and privado.eh_gestao());

-- PDFs: caminho "boletins/<id do boletim>/<id da versão>.pdf". Só leitura para usuários;
-- quem grava é o servidor (chave service_role, que fica só com o servidor). Não há
-- política de UPDATE nem DELETE: um PDF publicado não muda nem some.
create policy "pdf: quem pode ver o boletim baixa"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'boletins-pdf'
    and case when name ~ '^boletins/[0-9a-f-]{36}/[0-9a-f-]{36}\.pdf$'
             then privado.pode_ver_boletim(split_part(name, '/', 2)::uuid)
             else false end
  );

-- Vínculo arquivo <-> banco: o caminho registrado precisa ser o do próprio aluno/boletim.
alter table pessoas.alunos add constraint foto_do_proprio_aluno
  check (foto_caminho is null or split_part(foto_caminho, '/', 2) = id::text);
alter table boletim.documentos_pdf add constraint pdf_da_propria_versao
  check (split_part(split_part(caminho_storage, '/', 3), '.', 1) = versao_id::text);

create or replace function privado.conferir_caminho_pdf()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not exists (select 1 from boletim.versoes_publicadas v
                  where v.id = new.versao_id and split_part(new.caminho_storage, '/', 2) = v.boletim_id::text) then
    raise exception 'O caminho do PDF não pertence ao boletim desta versão' using errcode = '23514';
  end if;
  return new;
end $$;
create trigger caminho_confere before insert on boletim.documentos_pdf for each row execute function privado.conferir_caminho_pdf();
