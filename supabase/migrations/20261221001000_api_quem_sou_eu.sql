-- =============================================================================
-- Semear — 10: primeira função da porta "api": teste de conexão e de login
-- Devolve só o nome e os papéis de quem está logado. Serve para conferir, de ponta a
-- ponta, que o login funciona, que a api responde e que o limite de uso está ativo.
-- =============================================================================
create or replace function api.quem_sou_eu()
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  resposta jsonb;
begin
  perform privado.limitar('api.quem_sou_eu', 30);
  select jsonb_build_object(
           'nome', u.nome_exibicao,
           'papeis', coalesce((select jsonb_agg(v.papel order by v.papel)
                                 from pessoas.vinculos v
                                where v.usuario_id = u.id
                                  and v.inicia_em <= current_date
                                  and (v.encerra_em is null or v.encerra_em >= current_date)), '[]'::jsonb))
    into resposta
    from pessoas.usuarios u
   where u.id = auth.uid() and u.desativado_em is null;
  if resposta is null then
    raise exception 'Conta sem acesso ao Semear' using errcode = 'PT403';
  end if;
  return resposta;
end $$;
comment on function api.quem_sou_eu() is 'Nome e papéis do usuário logado. Teste de conexão; limite de 30 chamadas por minuto.';

revoke execute on function api.quem_sou_eu() from public;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke execute on function api.quem_sou_eu() from anon;
  end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    grant execute on function api.quem_sou_eu() to authenticated;
  end if;
end $$;
