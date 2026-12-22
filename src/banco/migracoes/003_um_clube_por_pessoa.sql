-- Quem já estava em mais de um fica no primeiro em que entrou.
delete from clube_membros a using clube_membros b
  where a.membro = b.membro and (b.entrou_em, b.clube) < (a.entrou_em, a.clube);
drop index clube_membros_membro;
create unique index clube_membros_membro on clube_membros (membro);
