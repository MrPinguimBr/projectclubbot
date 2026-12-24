import assert from 'node:assert/strict';
import test from 'node:test';
import * as m from '../src/missoes.js';
import { ANA, BIA, CAIO, DIA, montar } from './apoio.js';

const HOJE = '2026-12-22'; // terça; a missão da comunidade desta semana é de mensagens
const fechar = (lista) => Object.fromEntries(lista.map((x) => [x.metrica, x.alvo]));

test('por um ano: 5 diárias e 4 semanais diferentes, possíveis e com moedas', () => {
  const vistas = new Set();
  for (let k = 0; k < 365; k++) {
    const dia = m.somarDias(HOJE, k);
    const [d, s] = [m.diariasDe(dia), m.semanaisDe(dia)];
    assert.deepEqual([d.length, new Set(d.map((x) => x.metrica)).size, s.length, new Set(s.map((x) => x.metrica)).size], [5, 5, 4, 4]);
    for (const x of [...d, ...s]) { assert.ok(x.moedas > 0 && x.alvo > 0 && x.texto.length <= 30, x.texto); vistas.add(x.metrica); }
    assert.equal(new Date(`${m.segundaDe(dia)}T00:00:00Z`).getUTCDay(), 1);
    assert.deepEqual(m.semanaisDe(m.segundaDe(dia)), s, 'as semanais não mudam no meio da semana');
  }
  assert.equal(vistas.size, Object.keys(m.TEXTOS).length, 'toda missão aparece alguma vez');
});

test('diárias: paga uma vez, dá a gema ao fechar e muda no outro dia', async (t) => {
  const { s, relogio } = await montar(t);
  const lista = m.diariasDe(HOJE);
  const moedas = lista.reduce((n, x) => n + x.moedas, 0);
  await s.contarMissoes(ANA, { jogos: 1 });
  assert.equal((await s.verMissoes(ANA)).diarias.lista.find((x) => x.metrica === 'jogos').valor, 1);
  assert.equal((await s.verCarteira(ANA)).moedas, 0);
  // Todas terminam ao mesmo tempo, e cada uma vem repetida.
  await Promise.all(lista.flatMap((x) => [s.contarMissoes(ANA, { [x.metrica]: x.alvo }), s.contarMissoes(ANA, { [x.metrica]: x.alvo })]));
  assert.deepEqual(await s.verCarteira(ANA), { moedas, gemas: 1 });
  const v = await s.verMissoes(ANA);
  assert.ok(v.diarias.fechou && v.diarias.lista.every((x) => x.feita && x.valor === x.alvo));
  assert.equal(v.semanais.lista.find((x) => x.metrica === 'diarias').valor, 1);
  assert.equal(s.pegarNovidades(ANA).length, 6);
  assert.equal(s.pegarNovidades(ANA).length, 0);
  assert.deepEqual(await s.verCarteira(BIA), { moedas: 0, gemas: 0 });
  relogio.passar(DIA);
  assert.ok((await s.verMissoes(ANA)).diarias.lista.every((x) => x.valor === 0 && !x.feita));
});

test('semanais: fecham com 2 gemas, contando os dias de diárias completas', async (t) => {
  const { s, relogio } = await montar(t);
  relogio.passar(-DIA); // segunda-feira
  for (let k = 0; k < 4; k++) { await s.contarMissoes(ANA, fechar(m.diariasDe(m.somarDias('2026-12-21', k)))); relogio.passar(DIA); }
  const falta = fechar(m.semanaisDe(HOJE).filter((x) => x.metrica !== 'diarias'));
  await s.contarMissoes(ANA, falta);
  const v = await s.verMissoes(ANA);
  assert.equal(v.semanais.fechou, true);
  assert.equal(v.gemas, 4 + 2);
  assert.match((await s.listarAvisos(ANA))[0].texto, /missões da semana/);
});

test('comunidade: ninguém cumpre sozinho; quem ajudou ganha, inclusive depois', async (t) => {
  const { s, bd, relogio } = await montar(t);
  const DUDA = '100000000000000004', ENZO = '100000000000000005';
  for (const id of [DUDA, ENZO]) await s.garantirMembro({ id, nome: id });
  const gemas = async (id) => (await s.verMissoes(id)).comunidade.recebeu;
  await s.contarMissoes(ANA, { mensagens: 5000 });
  let k = (await s.verMissoes(ANA)).comunidade;
  assert.deepEqual([k.meta, k.total, k.cumprida, k.minha], [300, 75, false, 5000]);
  await s.contarMissoes(ENZO, { mensagens: 5 });
  await Promise.all([BIA, CAIO, DUDA].map((id) => s.contarMissoes(id, { mensagens: 80 })));
  k = (await s.verMissoes(ENZO)).comunidade;
  assert.deepEqual([k.total, k.cumprida, k.recebeu, k.pessoas], [300, true, false, 5]);
  for (const id of [ANA, BIA, CAIO, DUDA]) assert.equal(await gemas(id), true, id);
  await Promise.all([s.contarMissoes(ENZO, { mensagens: 5 }), s.contarMissoes(ENZO, { mensagens: 1 })]);
  assert.equal(await gemas(ENZO), true, 'chegou ao mínimo depois e ganhou');
  assert.equal((await bd.q("select count(*)::int as n from missoes_premios where missao = 'comunidade'"))[0].n, 5);
  relogio.passar(7 * DIA);
  assert.equal((await s.verMissoes(ANA)).comunidade.meta, m.metaDaComunidade(m.comunitariaDe('2026-12-29'), 5));
  relogio.passar(40 * DIA);
  await s.faxina();
  assert.equal((await bd.q('select count(*)::int as n from missoes_progresso'))[0].n, 0);
});

test('com o XP desligado, mensagens e call não contam; o resto conta', async (t) => {
  const { s } = await montar(t);
  await s.alternarXp(ANA);
  await s.contarMissoes(ANA, { mensagens: 50, call: 50, jogos: 50 });
  const v = await s.verMissoes(ANA);
  assert.equal(v.semXp, true);
  assert.deepEqual(v.diarias.lista.filter((x) => x.feita).map((x) => x.metrica), ['jogos']);
  assert.equal(v.comunidade.total, 0);
  assert.equal((await s.baixarDados(ANA)).missoes.length, 2);
});
