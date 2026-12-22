create table clubes (
  id serial primary key,
  nome text not null,
  foto bytea not null,
  versao integer not null default 1,
  criado_em timestamptz not null
);
create unique index clubes_nome on clubes (lower(nome));

create table clube_membros (
  clube integer not null references clubes(id) on delete cascade,
  membro text not null references membros(id) on delete cascade,
  entrou_em timestamptz not null,
  primary key (clube, membro)
);
create index clube_membros_membro on clube_membros (membro);
