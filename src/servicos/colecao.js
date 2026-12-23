import { randomInt } from 'node:crypto';
import { ErroUsuario } from '../erros.js';
import { CONQUISTAS, FIGURINHAS, MAX_DESTAQUES, RARIDADES, figurinhasAtivas } from '../render/catalogo.js';

export const POR_PACOTE = 3;
export const REPETIDAS_POR_PACOTE = 5;

/** `sortear(n)` devolve um inteiro de 0 a n-1. */
export function sortearFigurinha(sortear = randomInt) {
  const ativas = figurinhasAtivas();
  // Raridade sem nenhuma figurinha ativa sai do sorteio, e as outras dividem a chance dela.
  const comItens = Object.keys(RARIDADES).filter((r) => RARIDADES[r].peso > 0 && ativas.some((f) => f.raridade === r));
  if (!comItens.length) throw new ErroUsuario('O álbum está sem figurinhas para sortear agora. Volte mais tarde.');
  let sorte = sortear(comItens.reduce((n, r) => n + RARIDADES[r].peso, 0));
  const raridade = comItens.find((r) => (sorte -= RARIDADES[r].peso) < 0);
  const opcoes = ativas.filter((f) => f.raridade === raridade);
  return opcoes[sortear(opcoes.length)].id;
}

/** Conquistas e álbum de figurinhas. `base` traz o que é comum aos serviços. */
export function criarColecao(bd, { agora, um, membro, exigirAtivo, avisar, hoje, sortear = randomInt }) {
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
    const ids = (await q('select id from figurinhas where membro = $1', [id])).map((l) => l.id).filter((x) => FIGURINHAS[x]);
    const ativas = figurinhasAtivas();
    return {
      ...n,
      figurinhas: ids.length,
      completou: ativas.length > 0 && ativas.every((f) => ids.includes(f.id)),
      lendarias: ids.filter((x) => FIGURINHAS[x].raridade === 'lendaria').length,
      diasNoServidor: n.entrou_em ? (agora() - new Date(n.entrou_em)) / 86_400_000 : 0,
    };
  };

  /** Dá as conquistas que a pessoa já merece, cada uma com um pacote. Devolve só as novas. */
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
      if (novas.length) await q('update membros set pacotes = pacotes + $2 where id = $1', [id, novas.length]);
      for (const c of novas) await avisar(q, id, `Conquista nova: ${CONQUISTAS[c].nome}! Você ganhou um pacote de figurinhas.`);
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

  async function lerAlbum(id) {
    const m = await membro(id);
    const linhas = await bd.q('select id, quantidade from figurinhas where membro = $1', [id]);
    const quantidades = Object.fromEntries(linhas.filter((l) => FIGURINHAS[l.id]).map((l) => [l.id, l.quantidade]));
    const diario = m.ultimo_pacote !== hoje();
    return {
      quantidades,
      diferentes: figurinhasAtivas().filter((f) => quantidades[f.id]).length,
      total: figurinhasAtivas().length,
      aposentadas: Object.keys(quantidades).length - figurinhasAtivas().filter((f) => quantidades[f.id]).length,
      repetidas: Object.values(quantidades).reduce((n, x) => n + x - 1, 0),
      diario,
      pacotes: m.pacotes + (diario ? 1 : 0),
    };
  }

  /** Usa primeiro o pacote do dia, que não acumula. */
  async function abrirPacote(id) {
    return bd.tx(async (q) => {
      const m = await um(q, 'select pacotes, ultimo_pacote from membros where id = $1 for update', [id]);
      if (m.ultimo_pacote !== hoje()) await q('update membros set ultimo_pacote = $2 where id = $1', [id, hoje()]);
      else if (m.pacotes > 0) await q('update membros set pacotes = pacotes - 1 where id = $1', [id]);
      else throw new ErroUsuario('Seus pacotes acabaram. Amanhã tem outro de graça, e cada conquista também dá um.');
      const saiu = [];
      for (let i = 0; i < POR_PACOTE; i++) {
        const f = sortearFigurinha(sortear);
        const l = await um(q, `insert into figurinhas (membro, id, quantidade, primeira_em) values ($1, $2, 1, $3)
          on conflict (membro, id) do update set quantidade = figurinhas.quantidade + 1 returning quantidade`, [id, f, agora()]);
        saiu.push({ id: f, nova: l.quantidade === 1 });
      }
      return saiu;
    });
  }

  /** Troca repetidas por um pacote, começando pelas que a pessoa mais tem. Nunca gasta a última. */
  async function trocarRepetidas(id) {
    await bd.tx(async (q) => {
      await q('select 1 from membros where id = $1 for update', [id]);
      const linhas = await q('select id, quantidade from figurinhas where membro = $1 and quantidade > 1', [id]);
      if (linhas.reduce((n, l) => n + l.quantidade - 1, 0) < REPETIDAS_POR_PACOTE) {
        throw new ErroUsuario(`Você precisa de ${REPETIDAS_POR_PACOTE} repetidas para trocar por um pacote.`);
      }
      for (let i = 0; i < REPETIDAS_POR_PACOTE; i++) {
        const maior = linhas.reduce((a, b) => (b.quantidade > a.quantidade ? b : a));
        maior.quantidade--;
      }
      for (const l of linhas) await q('update figurinhas set quantidade = $3 where membro = $1 and id = $2', [id, l.id, l.quantidade]);
      await q('update membros set pacotes = pacotes + 1 where id = $1', [id]);
    });
  }

  return { conferirConquistas, listarConquistas, destacarConquistas, lerAlbum, abrirPacote, trocarRepetidas };
}
