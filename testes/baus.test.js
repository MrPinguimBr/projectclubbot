import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import test from 'node:test';
import { DIARIO, MEGA, RARIDADES, sortearBau } from '../src/baus.js';
import { ANA, BIA, DIA, STAFF, montar } from './apoio.js';

test('as chances somam 100, os prêmios sobem com a raridade e toda arte existe', () => {
  for (const tabela of [DIARIO, MEGA]) {
    assert.deepEqual(Object.keys(tabela), Object.keys(RARIDADES));
    const lista = Object.values(tabela);
    assert.equal(lista.reduce((n, b) => n + b.peso, 0), 100);
    lista.slice(1).forEach((b, i) => assert.ok(b.moedas[0] >= lista[i].moedas[1] && b.peso < lista[i].peso));
  }
  for (const id of Object.keys(RARIDADES)) for (const n of [`${id}-aberto`, `${id}-fechado`, `mega-${id}`, 'mega-aberto']) assert.ok(existsSync(new URL(`../src/render/baus/${n}.webp`, import.meta.url)), n);
});

test('o sorteio segue as chances e fica dentro das faixas', () => {
  const conta = {};
  for (let r = 0; r < 100; r++) { let n = 0; const b = sortearBau(DIARIO, () => (n++ ? 0 : r)); conta[b.raridade] = (conta[b.raridade] ?? 0) + 1; }
  assert.deepEqual(conta, { comum: 50, raro: 27, epico: 13, mitico: 6, lendario: 3, ultralendario: 1 });
  for (let k = 0; k < 3000; k++) {
    const b = sortearBau(MEGA, (n) => Math.floor(Math.random() * n));
    const { moedas, gemas } = MEGA[b.raridade];
    assert.ok(b.moedas >= moedas[0] && b.moedas <= moedas[1] && b.gemas >= gemas[0] && b.gemas <= gemas[1]);
  }
  assert.equal(sortearBau(DIARIO, (n) => n - 1).gemas, 8);
});

test('um baú por dia, mesmo com vários cliques, e o mega no quinto dia seguido', async (t) => {
  const { s, relogio } = await montar(t, { sortear: () => 0 }); // sempre comum, com 20 moedas e 1 gema
  const tres = await Promise.all([s.abrirBau(ANA), s.abrirBau(ANA), s.abrirBau(ANA)]);
  assert.equal(tres.filter(Boolean).length, 1);
  assert.deepEqual(await s.verCarteira(ANA), { moedas: 20, gemas: 1 });
  await assert.rejects(s.abrirMega(ANA, 0), /ainda não tem/);
  for (let d = 2; d <= 5; d++) {
    relogio.passar(DIA);
    const v = await s.verBau(ANA);
    assert.deepEqual([v.podeAbrir, v.feitos, v.megas, v.ultimo], [true, d - 1, 0, null]);
    assert.ok(await s.abrirBau(ANA));
  }
  assert.deepEqual([(await s.verBau(ANA)).feitos, (await s.verBau(ANA)).megas], [5, 1]);
  // O mega fica guardado, e a trilha recomeça.
  relogio.passar(DIA);
  assert.deepEqual([(await s.verBau(ANA)).feitos, (await s.verBau(ANA)).megas], [0, 1]);
  await s.abrirBau(ANA);
  assert.equal((await s.verBau(ANA)).feitos, 1);
  const dois = await Promise.all([s.abrirMega(ANA, 0), s.abrirMega(ANA, 0)]);
  assert.equal(dois.filter(Boolean).length, 1);
  assert.deepEqual(await s.verCarteira(ANA), { moedas: 6 * 20 + 120, gemas: 7 });
  await assert.rejects(s.abrirMega(ANA, 1), /ainda não tem/);
  assert.equal((await s.baixarDados(ANA)).baus[0].abertos, 6);
});

test('pular um dia recomeça a trilha; suspenso não abre', async (t) => {
  const { s, relogio } = await montar(t);
  await s.abrirBau(BIA); relogio.passar(DIA); await s.abrirBau(BIA);
  assert.equal((await s.verBau(BIA)).feitos, 2);
  relogio.passar(2 * DIA);
  assert.equal((await s.verBau(BIA)).feitos, 0);
  await s.abrirBau(BIA);
  assert.equal((await s.verBau(BIA)).feitos, 1);
  await s.suspender(STAFF, ANA, 1, 'teste');
  await assert.rejects(s.abrirBau(ANA), /sem poder/);
});
