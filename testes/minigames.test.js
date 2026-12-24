import assert from 'node:assert/strict';
import test from 'node:test';
import * as j from '../src/jogos.js';
import { PALAVRAS } from '../src/palavras.js';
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

test('palavras: todas cabem, sem repetir, e dão para escrever com os botões', () => {
  const todas = Object.values(PALAVRAS).flat();
  assert.equal(new Set(todas).size, todas.length);
  for (const p of todas) {
    assert.ok([...p].length >= 5 && [...p].length <= 11, p);
    assert.ok([...j.semAcento(p)].every((l) => j.LETRAS.includes(l)), p);
  }
});

test('palavra secreta: acentos, balões e segredo', () => {
  let e = { palavra: 'refrão', dica: 'Música', tentadas: '', fim: null, premio: 0 };
  assert.ok(!JSON.stringify(j.verPalavra(e)).includes('REFR'));
  e = j.tentar(j.tentar(e, 'A'), 'Z');
  assert.deepEqual(j.verPalavra(e).casas, [null, null, null, null, 'Ã', null]);
  assert.equal(j.verPalavra(e).baloes, 5);
  for (const ruim of ['A', 'K', '', 'AB', undefined, 'á']) assert.equal(j.tentar(e, ruim), e);
  const ganhou = [...'REFO'].reduce(j.tentar, e);
  assert.deepEqual([ganhou.fim, ganhou.premio], ['ganhou', 15]);
  const perdeu = [...'BCDGH'].reduce(j.tentar, e);
  assert.equal(perdeu.fim, 'perdeu');
  assert.deepEqual(j.verPalavra(perdeu).faltaram, [true, true, true, true, false, true]);
  assert.notEqual(j.novaPalavra(() => 0, j.novaPalavra(() => 0)).palavra, j.novaPalavra(() => 0).palavra);
});

test('memória: pares, erros, segredo e fim', () => {
  const nova = () => j.novaMemoria((n) => n - 1); // sem embaralhar: 0 e 1 são par, 2 e 3 também...
  let e = j.virar(nova(), 0);
  assert.equal(j.verMemoria(e).cartas.filter(Boolean).length, 1);
  assert.equal(j.virar(e, 0), e, 'a mesma carta duas vezes não conta');
  e = j.virar(e, 2);
  assert.deepEqual([e.erros, j.verMemoria(e).cartas.filter(Boolean).length], [1, 2]);
  e = j.virar(e, 2);
  assert.deepEqual(e.viradas, [2], 'a próxima jogada esconde o par errado');
  e = j.virar(e, 3);
  assert.deepEqual([e.achadas, e.viradas], [[2, 3], []]);
  for (const ruim of [2, -1, 16, NaN]) assert.equal(j.virar(e, ruim), e);
  for (const n of [0, 1, ...Array.from({ length: 12 }, (_, i) => i + 4)]) e = j.virar(e, n);
  assert.deepEqual([e.fim, e.premio], ['ganhou', 17]);
  let r = nova();
  for (let k = 0; k < j.ERROS_MEMORIA; k++) { assert.equal(r.fim, null); r = j.virar(j.virar(r, 0), 2); }
  assert.equal(r.fim, 'perdeu');
  assert.ok(j.verMemoria(r).cartas.every(Boolean));
});

test('memória e palavra: cliques repetidos contam uma vez, e o prêmio cai na carteira', async (t) => {
  const { s } = await montar(t, { sortear: (n) => n - 1 });
  const v = await s.jogar(ANA, 'memoria');
  await s.virarCarta(ANA, v.numero, 0, 0);
  const dois = await Promise.all([s.virarCarta(ANA, v.numero, 2, 1), s.virarCarta(ANA, v.numero, 2, 1)]);
  assert.ok(dois.every((x) => x.restam === 7 && x.viradas.length === 2));
  let vez = 2, fim;
  for (let n = 0; n < 16; n++) fim = await s.virarCarta(ANA, v.numero, n, vez++);
  assert.deepEqual([fim.fim, fim.recebeu], ['ganhou', 17]);
  const p = await s.jogar(ANA, 'palavra');
  assert.ok(!('palavra' in p));
  assert.ok(p.casas.every((l) => l === null));
  for (const l of 'PRACA') fim = await s.tentarLetra(ANA, p.numero, l);
  assert.deepEqual([fim.fim, fim.casas.join(''), fim.recebeu], ['ganhou', 'PRAÇA', 16]);
  assert.equal((await s.verCarteira(ANA)).moedas, 33);
});
