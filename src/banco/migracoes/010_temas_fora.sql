-- Locadora 1996 e Biblioteca antiga saíram: quem comprou recebe de volta o que pagou.
insert into avisos (membro, texto, criado_em)
  select membro, 'Um tema que você comprou saiu da loja. Você recebeu ' || sum(moedas) || ' moedas de volta.', now()
  from compras where item in ('tema:locadora', 'tema:biblioteca') group by membro;
update carteiras set moedas = carteiras.moedas + v.moedas, gemas = carteiras.gemas + v.gemas
  from (select membro, sum(moedas)::int as moedas, sum(gemas)::int as gemas from compras
    where item in ('tema:locadora', 'tema:biblioteca') group by membro) v
  where carteiras.membro = v.membro;
delete from compras where item in ('tema:locadora', 'tema:biblioteca');
