-- nivel_pago: até que nível a pessoa já recebeu o prêmio. Desligar e ligar o XP não paga de novo.
alter table carteiras add column nivel_pago integer not null default 0;
alter table carteiras add column bonus_dia text;

create table compras (
  membro text not null references membros(id) on delete cascade,
  item text not null,
  moedas integer not null,
  gemas integer not null,
  comprado_em timestamptz not null,
  primary key (membro, item)
);

-- Quem já tinha conquistas recebe uma gema por cada. As do álbum, que não existe mais, ficam de fora.
insert into carteiras (membro, gemas)
  select membro, count(*)::int from conquistas where id not in ('colecionador', 'sortudo', 'albumcheio') group by membro
  on conflict (membro) do update set gemas = carteiras.gemas + excluded.gemas;
