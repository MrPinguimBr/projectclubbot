-- `periodo`: 'd:' e o dia, ou 's:' e a segunda-feira da semana.
create table missoes_progresso (
  membro text not null references membros(id) on delete cascade,
  periodo text not null,
  metrica text not null,
  valor integer not null default 0,
  primary key (membro, periodo, metrica)
);
create index missoes_progresso_periodo on missoes_progresso (periodo, metrica);
-- Uma linha por prêmio pago: é o que impede pagar duas vezes.
create table missoes_premios (
  membro text not null references membros(id) on delete cascade,
  periodo text not null,
  missao text not null,
  ganho_em timestamptz not null,
  primary key (membro, periodo, missao)
);
create table missoes_comunidade (
  semana text primary key,
  metrica text not null,
  meta integer not null,
  cumprida_em timestamptz
);
