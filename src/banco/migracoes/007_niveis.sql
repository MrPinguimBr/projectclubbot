create table niveis (
  membro text primary key references membros(id) on delete cascade,
  xp integer not null default 0 check (xp >= 0),
  mensagens integer not null default 0,
  minutos integer not null default 0
);
create index niveis_xp on niveis (xp desc);
-- Quem desligou o XP. Sem ligação com membros, para valer mesmo depois de apagar os dados.
create table sem_xp (membro text primary key);
