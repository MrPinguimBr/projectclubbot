-- As cores de Halloween saíram da loja. Quem comprou recebe de volta o que pagou.
update carteiras c set moedas = c.moedas + t.moedas, gemas = c.gemas + t.gemas
  from (select membro, sum(moedas)::int as moedas, sum(gemas)::int as gemas from compras where item in ('cor:abobora', 'cor:fantasma', 'cor:zumbi') group by membro) t
  where t.membro = c.membro;
insert into avisos (membro, texto, criado_em)
  select membro, 'As cores de Halloween saíram da loja. Devolvi ' || sum(moedas) || ' moedas para você.', now()
  from compras where item in ('cor:abobora', 'cor:fantasma', 'cor:zumbi') group by membro;
delete from compras where item in ('cor:abobora', 'cor:fantasma', 'cor:zumbi');
