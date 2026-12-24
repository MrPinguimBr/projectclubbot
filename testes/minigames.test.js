import assert from 'node:assert/strict';
import test from 'node:test';
import * as j from '../src/jogos.js';
import { ANA, BIA, DIA, STAFF, montar } from './apoio.js';

const C = (figura, naipe = 0) => ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'].indexOf(figura) + naipe * 13;
const mesa = (eu, mesa, compra = []) => ({ eu: eu.map((f) => C(f)), mesa: mesa.map((f) => C(f, 1)), baralho: compra.map((f) => C(f, 2)).reverse(), fim: null, premio: 0 });

test('blackjack: somas, ás, estouro, empate e 21 de cara', () => {
  assert.deepEqual([['A', 'K'], ['A', 'A'], ['A', '9', 'A'], ['K', 'Q', 'A'], ['5', '6']].map((m) => j.somaDaMao(m.map((f) => C(f)))), [21, 12, 21, 21, 11]);
  const fim = (e) => [e.fim, e.premio];
  assert.deepEqual(fim(j.parar(mesa(['K', '9'], ['K', '8']))), ['ganhou', 10]);
  assert.deepEqual(fim(j.parar(mesa(['K', '8'], ['Q', '8']))), ['empate', 0]);
  assert.deepEqual(fim(j.parar(mesa(['K', '2'], ['K', '6'], ['K']))), ['ganhou', 10], 'o Robbie estoura');
  assert.deepEqual(fim(j.pedir(mesa(['K', '6'], ['K', '6'], ['K']))), ['estourou', 0]);
  assert.deepEqual(fim(j.pedir(mesa(['K', '6'], ['K', '7'], ['5']))), ['ganhou', 10], 'com 21, para sozinho');
  assert.deepEqual(j.parar(mesa(['K', '5'], ['2', '2'], ['A', '2', 'K'])).mesa.length, 4, 'compra até 17');
  assert.deepEqual(fim(j.parar(mesa(['K', '5', '6'], ['A', 'K']))), ['perdeu', 0], '21 de cara vence 21 comum');
});

test('todo baralho tem 52 cartas diferentes, e a carta virada não aparece', () => {
  for (let k = 0; k < 200; k++) {
    const e = j.novoBlackjack((n) => Math.floor(Math.random() * n));
    assert.equal(new Set([...e.eu, ...e.mesa, ...e.baralho]).size, 52);
    const v = j.verBlackjack(e);
    assert.equal(v.mesa[1] === null, !e.fim);
    assert.ok(!('baralho' in v));
  }
});

test('tesouro: pistas, prêmio por pá e segredo guardado até o fim', () => {
  let e = j.novoTesouro(() => 12);
  for (const [casa, p] of [[13, 'pelando'], [14, 'quente'], [0, 'morno']]) { e = j.cavar(e, casa); assert.equal(j.verTesouro(e).cavadas.at(-1).pista, p); }
  assert.equal(j.pista(0, 24), 'frio');
  assert.equal(j.verTesouro(e).bau, null);
  for (const ruim of [13, -1, 25, NaN, 1.5]) assert.equal(j.cavar(e, ruim), e, 'casa inválida ou repetida não gasta pá');
  assert.deepEqual([j.cavar(e, 12).fim, j.cavar(e, 12).premio], ['ganhou', 15]);
  assert.equal(j.verTesouro(j.cavar(e, 1)).bau, 12);
  assert.equal(j.cavar(j.novoTesouro(() => 12), 12).premio, 24);
});

test('partida: continua, paga uma vez só e respeita o limite do dia', async (t) => {
  const { s, relogio } = await montar(t, { sortear: () => 12 });
  const a = await s.jogar(ANA, 'tesouro');
  await s.cavar(ANA, a.numero, 0);
  assert.equal((await s.jogar(ANA, 'tesouro')).cavadas.length, 1, 'reabrir continua');
  assert.equal((await s.verMinigames(ANA)).jogos.tesouro.aberta, true);
  assert.ok(!JSON.stringify(await s.baixarDados(ANA)).includes('"bau"'));
  const juntos = await Promise.all([1, 2, 3].map(() => s.cavar(ANA, a.numero, 12)));
  assert.ok(juntos.every((v) => v.recebeu === 21));
  assert.equal((await s.verCarteira(ANA)).moedas, 21, 'três cliques, um prêmio');
  const ganhar = async () => s.cavar(ANA, (await s.jogar(ANA, 'tesouro')).numero, 12);
  assert.deepEqual([(await ganhar()).recebeu, (await ganhar()).recebeu, (await ganhar()).recebeu], [24, 15, 0]);
  assert.equal((await s.verCarteira(ANA)).moedas, j.LIMITE_POR_DIA);
  await assert.rejects(s.cavar(ANA, a.numero, 3), /já acabou/, 'botão de partida antiga');
  await assert.rejects(s.cavar(BIA, 1, 3), /já acabou/);
  await assert.rejects(s.jogar(ANA, 'constructor'), /não existe/);
  relogio.passar(DIA);
  assert.equal((await s.verMinigames(ANA)).hoje, 0);
  assert.equal((await ganhar()).recebeu, 24);
  assert.deepEqual((await s.verMinigames(ANA)).jogos.tesouro, { jogadas: 5, vitorias: 5, aberta: false });
});

test('dois cliques em Pedir carta trazem uma carta só; suspenso não joga', async (t) => {
  // Sem embaralhar: K e Q para a pessoa, J e 10 para o Robbie.
  const { s } = await montar(t, { sortear: (n) => n - 1 });
  const v = await s.jogar(ANA, 'blackjack');
  assert.deepEqual([v.soma, v.somaDaMesa, v.mesa[1]], [20, 10, null]);
  const dois = await Promise.all([s.pedirCarta(ANA, v.numero, 2), s.pedirCarta(ANA, v.numero, 2)]);
  assert.ok(dois.every((x) => x.eu.length === 3 && x.fim === 'estourou'));
  const w = await s.jogar(ANA, 'blackjack');
  assert.equal((await s.pararCartas(ANA, w.numero, 2)).fim, 'empate');
  assert.equal((await s.verCarteira(ANA)).moedas, 0);
  await s.suspender(STAFF, ANA, 1, 'teste');
  await assert.rejects(s.jogar(ANA, 'blackjack'), /sem poder/);
});
