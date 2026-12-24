import { randomInt } from 'node:crypto';
import { ErroUsuario } from '../erros.js';
import * as j from '../jogos.js';

const NOVA = { tesouro: j.novoTesouro, palavra: j.novaPalavra, memoria: j.novaMemoria, blackjack: j.novoBlackjack };
const VER = { tesouro: j.verTesouro, palavra: j.verPalavra, memoria: j.verMemoria, blackjack: j.verBlackjack };

/** Partidas dos minigames. O segredo fica no banco; só `VER` decide o que sai daqui. */
export function criarServicosDosMinigames(bd, { um, membro, exigirAtivo, somar, hoje, sortear = randomInt }) {
  const ganhoDeHoje = (c) => (c?.jogos_dia === hoje() ? c.jogos_ganho : 0);
  const mostrar = (jogo, l, ganho) => ({
    jogo, numero: l.numero, ...VER[jogo](l.estado), premio: l.estado.premio, recebeu: l.estado.recebeu ?? 0, hoje: ganho, limite: j.LIMITE_POR_DIA,
  });

  async function verMinigames(id) {
    await membro(id);
    const c = await um(bd.q, 'select moedas, gemas, jogos_dia, jogos_ganho from carteiras where membro = $1', [id]);
    const partidas = await bd.q('select jogo, estado, jogadas, vitorias from partidas where membro = $1', [id]);
    const jogos = Object.fromEntries(Object.keys(j.JOGOS).map((jogo) => {
      const l = partidas.find((p) => p.jogo === jogo);
      return [jogo, { jogadas: l?.jogadas ?? 0, vitorias: l?.vitorias ?? 0, aberta: Boolean(l?.estado && !l.estado.fim) }];
    }));
    return { moedas: c?.moedas ?? 0, gemas: c?.gemas ?? 0, hoje: ganhoDeHoje(c), limite: j.LIMITE_POR_DIA, jogos };
  }

  /** Uma jogada por vez por pessoa: a carteira fica travada até o prêmio cair. */
  async function jogada(id, jogo, fn) {
    if (!Object.hasOwn(j.JOGOS, jogo)) throw new ErroUsuario('Esse jogo não existe. Abra /minigames de novo.');
    await exigirAtivo(id);
    return bd.tx(async (q) => {
      await q('insert into carteiras (membro) values ($1) on conflict do nothing', [id]);
      const c = await um(q, 'select * from carteiras where membro = $1 for update', [id]);
      await q('insert into partidas (membro, jogo) values ($1, $2) on conflict do nothing', [id, jogo]);
      const l = await um(q, 'select * from partidas where membro = $1 and jogo = $2', [id, jogo]);
      let ganho = ganhoDeHoje(c);
      const novo = fn(l);
      if (novo.estado === l.estado) return mostrar(jogo, l, ganho);
      const acabou = Boolean(novo.estado.fim);
      if (acabou && novo.estado.premio) {
        const recebeu = Math.max(0, Math.min(novo.estado.premio, j.LIMITE_POR_DIA - ganho));
        novo.estado = { ...novo.estado, recebeu };
        ganho += recebeu;
        if (recebeu) await somar(q, id, { moedas: recebeu });
        await q('update carteiras set jogos_dia = $2, jogos_ganho = $3 where membro = $1', [id, hoje(), ganho]);
      }
      await q('update partidas set numero = $3, estado = $4::jsonb, jogadas = jogadas + $5::int, vitorias = vitorias + $6::int where membro = $1 and jogo = $2',
        [id, jogo, novo.numero, JSON.stringify(novo.estado), acabou ? 1 : 0, novo.estado.fim === 'ganhou' ? 1 : 0]);
      return { ...mostrar(jogo, novo, ganho), acabouAgora: acabou };
    });
  }

  /** Continua a partida aberta; se não houver, começa outra. */
  const jogar = (id, jogo) => jogada(id, jogo, (l) => (l.estado && !l.estado.fim ? l : { numero: l.numero + 1, estado: NOVA[jogo](sortear, l.estado) }));

  /** `numero` vem do botão: o de uma partida antiga não mexe na atual. */
  const mover = (id, jogo, numero, fn) => jogada(id, jogo, (l) => {
    if (!l.estado || l.numero !== Number(numero)) throw new ErroUsuario('Essa partida já acabou. Abra /minigames para continuar.');
    return { numero: l.numero, estado: fn(l.estado) };
  });
  const cavar = (id, numero, casa) => mover(id, 'tesouro', numero, (e) => j.cavar(e, Number(casa)));
  const tentarLetra = (id, numero, letra) => mover(id, 'palavra', numero, (e) => j.tentar(e, letra));
  // `vez` é a jogada que a pessoa via: um clique repetido não esconde o par que acabou de aparecer.
  const virarCarta = (id, numero, casa, vez) => mover(id, 'memoria', numero, (e) => (e.vez === Number(vez) ? j.virar(e, Number(casa)) : e));
  // O botão diz quantas cartas a pessoa via: dois cliques rápidos pedem uma carta só.
  const pedirCarta = (id, numero, cartas) => mover(id, 'blackjack', numero, (e) => (e.eu.length === Number(cartas) ? j.pedir(e) : e));
  const pararCartas = (id, numero, cartas) => mover(id, 'blackjack', numero, (e) => (e.eu.length === Number(cartas) ? j.parar(e) : e));

  return { verMinigames, jogar, cavar, tentarLetra, virarCarta, pedirCarta, pararCartas };
}
