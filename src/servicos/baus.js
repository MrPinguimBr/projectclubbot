import { randomInt } from 'node:crypto';
import { DIARIO, MEGA, SEQUENCIA, sortearBau } from '../baus.js';
import { ErroUsuario } from '../erros.js';
import { somarDias } from '../missoes.js';

export function criarServicosDosBaus(bd, { um, membro, exigirAtivo, somar, hoje, sortear = randomInt }) {
  const VAZIO = { ultimo_dia: null, sequencia: 0, ultimo: null, megas: 0, megas_abertos: 0, ultimo_mega: null };
  /** Em que ponto da trilha a pessoa está. Pular um dia volta ao começo; depois do quinto, começa outra. */
  const feitos = (l) => (l.ultimo_dia === hoje() ? l.sequencia : l.ultimo_dia === somarDias(hoje(), -1) && l.sequencia < SEQUENCIA ? l.sequencia : 0);

  async function verBau(id) {
    await membro(id);
    const l = (await um(bd.q, 'select * from baus where membro = $1', [id])) ?? VAZIO;
    const c = (await um(bd.q, 'select moedas, gemas from carteiras where membro = $1', [id])) ?? { moedas: 0, gemas: 0 };
    return {
      moedas: c.moedas, gemas: c.gemas, podeAbrir: l.ultimo_dia !== hoje(), feitos: feitos(l), ultimo: l.ultimo_dia === hoje() ? l.ultimo : null,
      megas: l.megas, megasAbertos: l.megas_abertos, vira: new Date(`${somarDias(hoje(), 1)}T00:00:00-03:00`),
    };
  }

  /** Uma abertura por vez por pessoa. `fn` devolve o baú sorteado e o que muda na linha, ou null se já foi aberto. */
  const abrir = async (id, fn) => {
    await exigirAtivo(id);
    return bd.tx(async (q) => {
      await q('insert into baus (membro) values ($1) on conflict do nothing', [id]);
      const l = await um(q, 'select * from baus where membro = $1 for update', [id]);
      const bau = await fn(q, l);
      if (bau) await somar(q, id, { moedas: bau.moedas, gemas: bau.gemas });
      return bau;
    });
  };

  /** Devolve o baú aberto agora, ou null se o de hoje já tinha sido aberto. */
  const abrirBau = (id) => abrir(id, async (q, l) => {
    if (l.ultimo_dia === hoje()) return null;
    const sequencia = feitos(l) + 1;
    const bau = sortearBau(DIARIO, sortear);
    await q('update baus set ultimo_dia = $2, sequencia = $3, abertos = abertos + 1, ultimo = $4::jsonb, megas = megas + $5::int where membro = $1',
      [id, hoje(), sequencia, JSON.stringify(bau), sequencia === SEQUENCIA ? 1 : 0]);
    return bau;
  });

  /** `abertos` vem do botão: dois cliques no mesmo botão abrem um só. */
  const abrirMega = (id, abertos) => abrir(id, async (q, l) => {
    if (l.megas_abertos !== Number(abertos)) return null;
    if (!l.megas) throw new ErroUsuario(`Você ainda não tem um mega-baú. Abra o baú diário ${SEQUENCIA} dias seguidos.`);
    const bau = sortearBau(MEGA, sortear);
    await q('update baus set megas = megas - 1, megas_abertos = megas_abertos + 1, ultimo_mega = $2::jsonb where membro = $1', [id, JSON.stringify(bau)]);
    return bau;
  });
  return { verBau, abrirBau, abrirMega };
}
