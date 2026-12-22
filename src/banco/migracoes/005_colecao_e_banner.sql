alter table membros add column banner_url text;
-- Todo mundo começa com um pacote de boas-vindas, além do diário.
alter table membros add column pacotes integer not null default 1 check (pacotes >= 0);
alter table membros add column ultimo_pacote text;

create table conquistas (
  membro text not null references membros(id) on delete cascade,
  id text not null,
  destaque integer,
  ganha_em timestamptz not null,
  primary key (membro, id)
);

create table figurinhas (
  membro text not null references membros(id) on delete cascade,
  id text not null,
  quantidade integer not null check (quantidade > 0),
  primeira_em timestamptz not null,
  primary key (membro, id)
);
