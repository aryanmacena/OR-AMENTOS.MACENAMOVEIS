-- ============================================================
-- App de Orçamentos — Macena Móveis Planejados
-- Cole este arquivo inteiro no Supabase: SQL Editor > New query > Run
-- ============================================================

-- Tabela de materiais e configurações (uma linha só, id = 1)
create table if not exists public.configuracoes (
  id int primary key default 1 check (id = 1),
  dados jsonb not null default '{}'::jsonb,
  atualizado_em timestamptz not null default now()
);
insert into public.configuracoes (id, dados) values (1, '{}'::jsonb)
on conflict (id) do nothing;

-- Orçamentos
create table if not exists public.orcamentos (
  id uuid primary key default gen_random_uuid(),
  numero serial,
  titulo text not null,
  cliente_nome text default '',
  cliente_telefone text default '',
  cliente_endereco text default '',
  status text not null default 'rascunho',
  pecas jsonb not null default '[]'::jsonb,
  custos jsonb not null default '{}'::jsonb,
  condicoes jsonb not null default '{}'::jsonb,
  margem_percent numeric,
  desconto numeric default 0,
  valor_final numeric default 0,
  criado_por uuid default auth.uid(),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create index if not exists orcamentos_atualizado_idx on public.orcamentos (atualizado_em desc);

-- Segurança: só usuários logados (você e seu pai) acessam. Todos veem os mesmos orçamentos.
alter table public.configuracoes enable row level security;
alter table public.orcamentos enable row level security;

drop policy if exists "logados leem config" on public.configuracoes;
drop policy if exists "logados alteram config" on public.configuracoes;
create policy "logados leem config" on public.configuracoes for select to authenticated using (true);
create policy "logados alteram config" on public.configuracoes for update to authenticated using (true) with check (true);

drop policy if exists "logados tudo orcamentos" on public.orcamentos;
create policy "logados tudo orcamentos" on public.orcamentos for all to authenticated using (true) with check (true);

-- Fotos dos móveis (bucket público para as fotos aparecerem no PDF)
insert into storage.buckets (id, name, public)
values ('fotos', 'fotos', true)
on conflict (id) do nothing;

drop policy if exists "logados enviam fotos" on storage.objects;
drop policy if exists "logados apagam fotos" on storage.objects;
drop policy if exists "logados atualizam fotos" on storage.objects;
create policy "logados enviam fotos" on storage.objects for insert to authenticated with check (bucket_id = 'fotos');
create policy "logados atualizam fotos" on storage.objects for update to authenticated using (bucket_id = 'fotos');
create policy "logados apagam fotos" on storage.objects for delete to authenticated using (bucket_id = 'fotos');
