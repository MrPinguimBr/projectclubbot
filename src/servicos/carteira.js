import { ErroUsuario } from '../erros.js';

const MAX_POR_VEZ = 100_000;
const TETO = 1_000_000_000;

/** Moedas e gemas de cada pessoa. */
export function criarServicosDaCarteira(bd, { um, membro, avisar, registrar }) {
  const verCarteira = async (id) => (await um(bd.q, 'select moedas, gemas from carteiras where membro = $1', [id])) ?? { moedas: 0, gemas: 0 };

  /** A staff dá, ou tira com número negativo. O saldo nunca fica abaixo de zero. */
  async function mudarCarteira(staff, id, { moedas = 0, gemas = 0 }) {
    if (![moedas, gemas].every((n) => Number.isInteger(n) && Math.abs(n) <= MAX_POR_VEZ) || (!moedas && !gemas)) {
      throw new ErroUsuario(`Escolha um número inteiro de moedas ou gemas, até ${MAX_POR_VEZ.toLocaleString('pt-BR')}.`);
    }
    await membro(id);
    await bd.q(`insert into carteiras (membro, moedas, gemas) values ($1, greatest(0, $2::int), greatest(0, $3::int))
      on conflict (membro) do update set moedas = least($4::int, greatest(0, carteiras.moedas + $2::int)), gemas = least($4::int, greatest(0, carteiras.gemas + $3::int))`, [id, moedas, gemas, TETO]);
    const conta = (n, um_, varios) => `${n.toLocaleString('pt-BR')} ${n === 1 ? um_ : varios}`;
    const ganhou = [moedas > 0 && conta(moedas, 'moeda', 'moedas'), gemas > 0 && conta(gemas, 'gema', 'gemas')].filter(Boolean);
    if (ganhou.length) await avisar(bd.q, id, `Você ganhou ${ganhou.join(' e ')} da staff!`);
    await registrar(staff, 'mudou a carteira', id, `Moedas: ${moedas}, gemas: ${gemas}`);
  }
  return { verCarteira, mudarCarteira };
}
