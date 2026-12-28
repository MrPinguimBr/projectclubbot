-- Arquivos que o dono envia para o bot e que não podem ficar no GitHub, como a fonte das boas-vindas.
create table arquivos (
  nome text primary key,
  dados bytea not null
);
