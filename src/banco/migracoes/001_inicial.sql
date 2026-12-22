create table membros (
  id text primary key,
  nome text not null,
  avatar_url text,
  entrou_em timestamptz,
  saiu_em timestamptz,
  visitantes_ligado boolean not null default false,
  dm_ligada boolean not null default false,
  ultima_dm timestamptz,
  visitas_total integer not null default 0
);

create table perfis (
  membro text primary key references membros(id) on delete cascade,
  publicado jsonb,
  anterior jsonb,
  rascunho jsonb,
  rascunho_em timestamptz
);

create table imagens (
  id text primary key,
  dono text not null references membros(id) on delete cascade,
  dados bytea not null,
  status text not null check (status in ('pendente', 'aprovada')),
  avisada boolean not null default false,
  criado_em timestamptz not null
);

create table recados (
  id serial primary key,
  dono text not null references membros(id) on delete cascade,
  autor text not null references membros(id) on delete cascade,
  texto text not null,
  criado_em timestamptz not null
);
create index recados_dono on recados (dono, id desc);

-- Conta envios mesmo que o recado seja apagado, para o limite não ser driblado.
create table envios (
  dono text not null references membros(id) on delete cascade,
  autor text not null references membros(id) on delete cascade,
  criado_em timestamptz not null
);
create index envios_autor on envios (autor, criado_em);

create table depoimentos (
  id serial primary key,
  dono text not null references membros(id) on delete cascade,
  autor text not null references membros(id) on delete cascade,
  texto text not null,
  aceito boolean not null default false,
  destaque boolean not null default false,
  criado_em timestamptz not null,
  unique (dono, autor)
);

create table top8 (
  dono text not null references membros(id) on delete cascade,
  amigo text not null references membros(id) on delete cascade,
  posicao integer not null,
  primary key (dono, amigo)
);

create table visitas (
  dono text not null references membros(id) on delete cascade,
  visitante text not null references membros(id) on delete cascade,
  dia text not null,
  criado_em timestamptz not null,
  primary key (dono, visitante, dia)
);

-- "bloqueado" não aponta para membros: apagar os próprios dados não pode
-- servir para escapar de um bloqueio.
create table bloqueios (
  dono text not null references membros(id) on delete cascade,
  bloqueado text not null,
  primary key (dono, bloqueado)
);

create table avisos (
  id serial primary key,
  membro text not null references membros(id) on delete cascade,
  texto text not null,
  enviado boolean not null default false,
  criado_em timestamptz not null
);

-- As tabelas da staff não apontam para membros: continuam valendo depois
-- que alguém apaga os próprios dados.
create table denuncias (
  id serial primary key,
  tipo text not null check (tipo in ('recado', 'depoimento', 'perfil')),
  alvo text not null,
  acusado text not null,
  denunciante text not null,
  motivo text not null,
  conteudo text not null,
  status text not null default 'aberta',
  criado_em timestamptz not null
);

create table suspensoes (
  membro text primary key,
  ate timestamptz,
  motivo text not null,
  criado_em timestamptz not null
);

create table registro_staff (
  id serial primary key,
  staff text not null,
  acao text not null,
  alvo text not null,
  motivo text not null,
  criado_em timestamptz not null
);

create table configuracao (
  chave text primary key,
  valor jsonb not null
);
