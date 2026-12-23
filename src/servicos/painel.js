import { limparTexto } from '../perfil.js';

/** O que só o painel usa: listas para a staff. */
export function criarServicosDoPainel(bd, { um, agora }) {
  const resumo = async () => um(bd.q, `select
    (select count(*)::int from membros where saiu_em is null) as membros,
    (select count(*)::int from perfis p join membros m on m.id = p.membro where p.publicado is not null and m.saiu_em is null) as perfis,
    (select count(*)::int from recados) as recados,
    (select count(*)::int from imagens where status = 'pendente' and avisada) as imagens,
    (select count(*)::int from denuncias where status = 'aberta') as denuncias`);

  /** Só entram na fila as imagens que a pessoa já publicou no perfil. */
  const imagensPendentes = () => bd.q(`select i.id, i.dono, m.nome, i.criado_em from imagens i join membros m on m.id = i.dono
    where i.status = 'pendente' and i.avisada order by i.criado_em limit 50`);
  const verImagem = async (id) => {
    const l = await um(bd.q, 'select dados from imagens where id = $1 and avisada', [id]);
    return l && Buffer.from(l.dados);
  };
  const denunciasAbertas = () => bd.q(`select d.id, d.tipo, d.acusado, a.nome as acusado_nome, d.denunciante, b.nome as denunciante_nome, d.motivo, d.conteudo, d.criado_em
    from denuncias d left join membros a on a.id = d.acusado left join membros b on b.id = d.denunciante where d.status = 'aberta' order by d.id limit 50`);
  const suspensos = () => bd.q(`select s.membro, m.nome, s.ate, s.motivo, s.criado_em from suspensoes s left join membros m on m.id = s.membro
    where s.ate is null or s.ate > $1 order by s.criado_em desc limit 100`, [agora()]);

  const buscarMembros = (texto) => {
    const t = limparTexto(texto, 40).replace(/[\\%_]/g, '\\$&');
    return bd.q(`select m.id, m.nome, m.avatar_url, m.visitas_total as visitas, c.nome as clube,
        (select count(*)::int from conquistas where membro = m.id) as conquistas,
        coalesce(w.moedas, 0) as moedas, coalesce(w.gemas, 0) as gemas,
        exists (select 1 from suspensoes s where s.membro = m.id and (s.ate is null or s.ate > $2)) as suspenso
      from membros m left join clube_membros x on x.membro = m.id left join clubes c on c.id = x.clube left join carteiras w on w.membro = m.id
      where m.saiu_em is null and ($1 = '' or m.nome ilike '%' || $1 || '%' or m.id = $1) order by lower(m.nome) limit 40`, [t, agora()]);
  };

  const registroCompleto = () => bd.q(`select r.id, r.acao, r.motivo, r.criado_em, coalesce(s.nome, r.staff) as staff, case when r.alvo = 'servidor' then null else coalesce(m.nome, r.alvo) end as alvo
    from registro_staff r left join membros s on s.id = r.staff left join membros m on m.id = r.alvo order by r.id desc limit 100`);

  return { resumo, imagensPendentes, verImagem, denunciasAbertas, suspensos, buscarMembros, registroCompleto };
}
