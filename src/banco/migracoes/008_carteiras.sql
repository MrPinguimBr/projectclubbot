create table carteiras (
  membro text primary key references membros(id) on delete cascade,
  moedas integer not null default 0 check (moedas >= 0),
  gemas integer not null default 0 check (gemas >= 0)
);
