import { ErroUsuario } from '../erros.js';
import { GANHOS } from '../loja.js';
import { CONQUISTAS, MAX_DESTAQUES } from '../render/catalogo.js';

/** Conquistas. O segundo argumento traz o que é comum aos serviços. */
export function criarColecao(bd, { agora, um, membro, exigirAtivo, avisar, somar }) {
  /** Os números que decidem as conquistas. */
  const numerosDe = async (q, id) => {
    const n = await um(q, `select
      p.publicado is not null as publicou,
      p.publicado->>'piclog' is not null as piclog,
      exists (select 1 from clube_membros where membro = m.id) as clube,
      (select count(*)::int from recados where autor = m.id) as "recadosFeitos",
      (select count(*)::int from recados where dono = m.id) as "recadosRecebidos",
      (select count(*)::int from top8 where dono = m.id) as amigos,
      (select count(*)::int from top8 where amigo = m.id) as "amigoDe",
      (select count(*)::int from depoimentos where autor = m.id and aceito) as "depoimentosFeitos",
      (select count(*)::int from depoimentos where dono = m.id and aceito) as "depoimentosRecebidos",
      m.visitas_total as visitas, m.entrou_em
      from membros m left join perfis p on p.membro = m.id where m.id = $1 and m.saiu_em is null`, [id]);
    if (!n) return null;
    return {
      ...n,
      diasNoServidor: n.entrou_em ? (agora() - new Date(n.entrou_em)) / 86_400_000 : 0,
    };
  };

  /** Dá as conquistas que a pessoa já merece, uma vez só. Devolve só as novas. */
  async function conferirConquistas(id) {
    const n = await numerosDe(bd.q, id);
    if (!n) return [];
    const tem = new Set((await bd.q('select id from conquistas where membro = $1', [id])).map((l) => l.id));
    const merece = Object.keys(CONQUISTAS).filter((c) => !tem.has(c) && CONQUISTAS[c].ganhou(n));
    if (!merece.length) return [];
    return bd.tx(async (q) => {
      const novas = (await q(
        `insert into conquistas (membro, id, ganha_em) select $1, x, $3 from unnest($2::text[]) x
         on conflict do nothing returning id`, [id, merece, agora()])).map((l) => l.id);
      for (const c of novas) await avisar(q, id, `Conquista nova: ${CONQUISTAS[c].nome}!`);
      if (novas.length) await somar(q, id, { gemas: novas.length * GANHOS.gemasPorConquista });
      return novas;
    });
  }

  async function listarConquistas(id) {
    await membro(id);
    const linhas = (await bd.q('select id, destaque from conquistas where membro = $1 order by ganha_em, id', [id])).filter((l) => CONQUISTAS[l.id]);
    return {
      ganhas: linhas.map((l) => l.id),
      destaques: linhas.filter((l) => l.destaque !== null).sort((a, b) => a.destaque - b.destaque).map((l) => l.id),
    };
  }

  async function destacarConquistas(id, escolhidas) {
    await exigirAtivo(id);
    const ids = [...new Set(escolhidas)];
    if (ids.length > MAX_DESTAQUES) throw new ErroUsuario(`Dá para destacar até ${MAX_DESTAQUES} conquistas.`);
    const { ganhas } = await listarConquistas(id);
    if (ids.some((c) => !ganhas.includes(c))) throw new ErroUsuario('Você só pode destacar conquistas que já ganhou.');
    await bd.q('update conquistas set destaque = array_position($2::text[], id) where membro = $1', [id, ids]);
  }

  return { conferirConquistas, listarConquistas, destacarConquistas };
}
