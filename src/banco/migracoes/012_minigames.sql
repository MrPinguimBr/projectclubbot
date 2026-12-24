-- Uma partida por pessoa em cada jogo. `estado` tem o segredo da partida (baú, baralho): não mostrar.
create table partidas (
  membro text not null references membros(id) on delete cascade,
  jogo text not null,
  numero integer not null default 0,
  estado jsonb,
  jogadas integer not null default 0,
  vitorias integer not null default 0,
  primary key (membro, jogo)
);
-- Quanto a pessoa já ganhou nos minigames no dia.
alter table carteiras add column jogos_dia text;
alter table carteiras add column jogos_ganho integer not null default 0;
