-- `sequencia`: dias seguidos, de 1 a 5. `megas`: mega-baús ganhos e ainda fechados.
create table baus (
  membro text primary key references membros(id) on delete cascade,
  ultimo_dia text,
  sequencia integer not null default 0,
  abertos integer not null default 0,
  ultimo jsonb,
  megas integer not null default 0,
  megas_abertos integer not null default 0,
  ultimo_mega jsonb
);
