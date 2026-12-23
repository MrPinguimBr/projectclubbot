import { ErroUsuario } from '../erros.js';
import { GANHOS, PRECOS, nomeDoItem, premioDeNivel, quantia } from '../loja.js';
import { lerNivel } from './niveis.js';

const MAX_POR_VEZ = 100_000;
const TETO = 1_000_000_000;

/** Moedas, gemas e compras de cada pessoa. */
export function criarServicosDaCarteira(bd, { um, membro, avisar, registrar, exigirAtivo, agora, hoje }) {
  const verCarteira = async (id) => (await um(bd.q, 'select moedas, gemas from carteiras where membro = $1', [id])) ?? { moedas: 0, gemas: 0 };

  const somar = (q, id, { moedas = 0, gemas = 0 }) => q(`insert into carteiras (membro, moedas, gemas) values ($1, greatest(0, $2::int), greatest(0, $3::int))
    on conflict (membro) do update set moedas = least($4::int, greatest(0, carteiras.moedas + $2::int)), gemas = least($4::int, greatest(0, carteiras.gemas + $3::int))`, [id, moedas, gemas, TETO]);

  /** Abre a carteira travada, para dois cliques juntos não gastarem o mesmo saldo. */
  const comTrava = (id, fn) => bd.tx(async (q) => {
    await q('insert into carteiras (membro) values ($1) on conflict do nothing', [id]);
    return fn(q, await um(q, 'select * from carteiras where membro = $1 for update', [id]));
  });

  /** A staff dá, ou tira com número negativo. O saldo nunca fica abaixo de zero. */
  async function mudarCarteira(staff, id, { moedas = 0, gemas = 0 }) {
    if (![moedas, gemas].every((n) => Number.isInteger(n) && Math.abs(n) <= MAX_POR_VEZ) || (!moedas && !gemas)) {
      throw new ErroUsuario(`Escolha um número inteiro de moedas ou gemas, até ${MAX_POR_VEZ.toLocaleString('pt-BR')}.`);
    }
    await membro(id);
    await somar(bd.q, id, { moedas, gemas });
    const ganhou = quantia({ moedas: Math.max(0, moedas), gemas: Math.max(0, gemas) });
    if (ganhou) await avisar(bd.q, id, `Você ganhou ${ganhou} da staff!`);
    await registrar(staff, 'mudou a carteira', id, `Moedas: ${moedas}, gemas: ${gemas}`);
  }

  /** Paga os níveis que ainda não foram pagos. Devolve { moedas, gemas } ou null. */
  const pagarNiveis = (id, nivel) => comTrava(id, async (q, c) => {
    if (nivel <= c.nivel_pago) return null;
    const premio = premioDeNivel(c.nivel_pago, nivel);
    await somar(q, id, premio);
    await q('update carteiras set nivel_pago = $2 where membro = $1', [id, nivel]);
    return premio;
  });

  /** Quem subiu antes de a loja existir recebe ao abrir. */
  async function abrirLoja(id) {
    await membro(id);
    const xp = (await um(bd.q, 'select xp from niveis where membro = $1', [id]))?.xp ?? 0;
    const atrasado = await pagarNiveis(id, lerNivel(xp).nivel);
    const c = await um(bd.q, 'select * from carteiras where membro = $1', [id]);
    return { moedas: c.moedas, gemas: c.gemas, bonus: c.bonus_dia !== hoje(), compras: await comprasDe(id), atrasado };
  }

  async function pegarBonus(id) {
    await exigirAtivo(id);
    await comTrava(id, async (q, c) => {
      if (c.bonus_dia === hoje()) throw new ErroUsuario('Você já pegou o bônus de hoje. Amanhã tem mais.');
      await somar(q, id, { moedas: GANHOS.bonusDoDia });
      await q('update carteiras set bonus_dia = $2 where membro = $1', [id, hoje()]);
    });
  }

  const comprasDe = async (id) => (await bd.q('select item from compras where membro = $1 order by comprado_em, item', [id])).map((l) => l.item);

  async function comprar(id, item) {
    await exigirAtivo(id);
    if (!Object.hasOwn(PRECOS, item)) throw new ErroUsuario('Isso não está mais à venda. Abra /loja de novo.');
    const { moedas = 0, gemas = 0 } = PRECOS[item];
    await comTrava(id, async (q, c) => {
      if (await um(q, 'select 1 from compras where membro = $1 and item = $2', [id, item])) throw new ErroUsuario('Isso já é seu.');
      const falta = quantia({ moedas: Math.max(0, moedas - c.moedas), gemas: Math.max(0, gemas - c.gemas) });
      if (falta) throw new ErroUsuario(`Ainda falta: ${falta}. Suba de nível, ganhe conquistas e pegue o bônus do dia em /loja.`);
      await q('update carteiras set moedas = moedas - $2::int, gemas = gemas - $3::int where membro = $1', [id, moedas, gemas]);
      await q('insert into compras (membro, item, moedas, gemas, comprado_em) values ($1, $2, $3, $4, $5)', [id, item, moedas, gemas, agora()]);
    });
  }

  /** O que não tem preço é de todo mundo. */
  async function exigirItem(id, item, q = bd.q) {
    if (!Object.hasOwn(PRECOS, item) || await um(q, 'select 1 from compras where membro = $1 and item = $2', [id, item])) return;
    throw new ErroUsuario(`${nomeDoItem(item)} está à venda por ${quantia(PRECOS[item])}. Compre em /loja.`);
  }

  return { verCarteira, mudarCarteira, somar, pagarNiveis, abrirLoja, pegarBonus, comprasDe, comprar, exigirItem };
}
