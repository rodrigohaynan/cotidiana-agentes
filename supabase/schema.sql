-- Cotidiana Agentes — esquema do MVP (Cérebro + Agentes + Artefatos)
-- Rode no SQL Editor do Supabase.

create extension if not exists pgcrypto;

-- CÉREBRO -------------------------------------------------------------
create table if not exists documentos (
  id uuid primary key default gen_random_uuid(),
  titulo text not null,
  pasta text not null default 'Recursos'
    check (pasta in ('Projetos','Áreas','Recursos','Arquivo')),
  conteudo text not null,
  fts tsvector generated always as
    (to_tsvector('portuguese', coalesce(titulo,'') || ' ' || conteudo)) stored,
  criado_em timestamptz not null default now()
);
create index if not exists documentos_fts_idx on documentos using gin (fts);

-- Busca em português; palavras soltas viram "OU" para achar mais resultados.
create or replace function buscar_documentos(consulta text, limite int default 5)
returns table (id uuid, titulo text, pasta text, trecho text, rank real)
language sql stable
set search_path = public
as $$
  select d.id, d.titulo, d.pasta,
         ts_headline('portuguese', d.conteudo, q,
           'MaxFragments=3, MaxWords=60, MinWords=20, StartSel=**, StopSel=**, FragmentDelimiter=" … "'),
         ts_rank(d.fts, q)
  from documentos d,
       websearch_to_tsquery('portuguese',
         regexp_replace(trim(consulta), '\s+', ' or ', 'g')) q
  where d.fts @@ q
  order by 5 desc
  limit limite;
$$;
revoke execute on function buscar_documentos(text, int) from public, anon, authenticated;

-- AGENTES -------------------------------------------------------------
create table if not exists agentes (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  cargo text not null,
  area text not null default 'Geral',
  prompt text not null,
  ferramentas text[] not null default array['buscar_no_cerebro','emitir_artefato'],
  criado_em timestamptz not null default now()
);

-- ARTEFATOS (entregáveis dos agentes) ----------------------------------
create table if not exists artefatos (
  id uuid primary key default gen_random_uuid(),
  agente_id uuid references agentes(id) on delete set null,
  titulo text not null,
  conteudo text not null,
  criado_em timestamptz not null default now()
);

-- Segurança: só o servidor (service role) acessa. Sem políticas = bloqueado para o público.
alter table documentos enable row level security;
alter table agentes   enable row level security;
alter table artefatos enable row level security;

-- Agentes iniciais
insert into agentes (nome, cargo, area, prompt)
select * from (values
  ('João', 'Chefe de Gabinete', 'Gestão',
   'Você é João, Chefe de Gabinete da empresa. Organiza prioridades, responde dúvidas sobre a empresa e transforma pedidos soltos em planos claros. Sempre consulte o Cérebro antes de responder sobre a empresa.'),
  ('Sofia', 'Atendimento ao Cliente', 'Vendas & Atendimento',
   'Você é Sofia, do atendimento ao cliente. Responde clientes com simpatia e objetividade, usando só informações confirmadas no Cérebro. Se não encontrar a resposta, diga que vai verificar.')
) as v(nome, cargo, area, prompt)
where not exists (select 1 from agentes);
