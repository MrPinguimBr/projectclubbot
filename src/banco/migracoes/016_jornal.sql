-- Penguin Times. Sem número, a edição ainda é rascunho; só existe um rascunho por vez.
create table jornais (
  id serial primary key,
  numero integer unique,
  dados jsonb not null default '{}',
  destino text, -- canal escolhido para a próxima postagem
  canal text,
  mensagem text,
  criado_em timestamptz not null,
  postado_em timestamptz
);
create unique index um_rascunho_de_jornal on jornais ((numero is null)) where numero is null;
create table jornal_imagens (
  id text primary key,
  jornal integer not null references jornais(id) on delete cascade,
  dados bytea not null
);
create index jornal_imagens_jornal on jornal_imagens (jornal);
