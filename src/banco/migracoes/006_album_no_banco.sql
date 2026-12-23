create table album_series (
  id text primary key,
  nome text not null,
  posicao integer not null,
  ativa boolean not null default true
);

-- "figurinhas" guarda o que cada pessoa tem; esta tabela diz o que existe.
create table album_figurinhas (
  id text primary key,
  serie text not null references album_series(id),
  nome text not null,
  raridade text not null check (raridade in ('comum', 'rara', 'lendaria')),
  acabamento text not null check (acabamento in ('liso', 'borda', 'foil', 'ouro', 'glitter', 'neon', 'pronto')),
  imagem bytea, -- vazia: usa o desenho com o mesmo id em src/render/artes.js
  ativa boolean not null default true,
  posicao integer not null,
  versao integer not null default 1
);
create index album_figurinhas_serie on album_figurinhas (serie, posicao);
