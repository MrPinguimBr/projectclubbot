import assert from 'node:assert/strict';
import test from 'node:test';
import { Collection } from 'discord.js';
import { criarContador } from '../src/discord/niveis.js';
import { lerNivel } from '../src/servicos/niveis.js';
import { ANA, BIA, CAIO, montar } from './apoio.js';

const pessoa = (id, bot = false) => ({ id, displayName: id === ANA ? 'Ana' : 'Outra', joinedAt: null, user: { bot }, displayAvatarURL: () => 'https://cdn.discordapp.com/a.png' });
const msg = (id, extra = {}) => ({ guildId: '1', author: { id, bot: false }, member: pessoa(id), channel: 'geral', ...extra });
const servidor = (...vozes) => ({ afkChannelId: 'afk', voiceStates: { cache: new Collection(vozes.map((v, i) => [String(i), { member: pessoa(v.id, v.bot), channel: `call ${v.channelId}`, ...v }])) } });

test('a conta dos níveis', () => {
  assert.deepEqual(lerNivel(0), { nivel: 0, noNivel: 0, precisa: 100 });
  assert.deepEqual(lerNivel(99).nivel, 0);
  assert.deepEqual(lerNivel(100), { nivel: 1, noNivel: 0, precisa: 155 });
  assert.equal(lerNivel(100 + 155 + 220).nivel, 3);
});

test('mensagens: uma por minuto dá XP, todas contam, bots não', async (t) => {
  const { s } = await montar(t);
  let agora = 1e9;
  const avisos = [];
  const c = criarContador({ s, config: { guildId: '1' }, avisar: async (...a) => avisos.push(a), agora: () => agora, sortear: () => 60 });
  for (let i = 0; i < 10; i++) c.mensagem(msg(ANA));
  c.mensagem(msg(BIA, { author: { id: BIA, bot: true } }));
  c.mensagem(msg(BIA, { guildId: '2' }));
  c.mensagem(msg(BIA, { webhookId: '1' }));
  await c.gravar();
  assert.deepEqual([(await s.verNivel(ANA)).xp, (await s.verNivel(ANA)).mensagens, (await s.verNivel(BIA)).xp], [60, 10, 0]);
  agora += 61_000;
  c.mensagem(msg(ANA));
  await c.gravar();
  assert.deepEqual(avisos, [['geral', ANA, 1, { moedas: 100, gemas: 0 }]]);
  await c.gravar();
  assert.equal(avisos.length, 1, 'avisa uma vez só');
  c.mensagem(msg('100000000000000077'));
  await c.gravar();
  assert.equal((await s.verNivel('100000000000000077')).mensagens, 1, 'quem nunca usou o bot também conta');
});

test('call: só conta com companhia, ouvindo e fora do canal de ausentes', async (t) => {
  const { s } = await montar(t);
  const c = criarContador({ s, config: { guildId: '1' }, avisar: async () => {} });
  const xp = async () => [(await s.verNivel(ANA)).minutos, (await s.verNivel(BIA)).minutos, (await s.verNivel(CAIO)).minutos];
  await c.gravar(servidor({ id: ANA, channelId: 'a' }));
  await c.gravar(servidor({ id: ANA, channelId: 'a' }, { id: '5', bot: true, channelId: 'a' }));
  await c.gravar(servidor({ id: ANA, channelId: 'a' }, { id: BIA, channelId: 'b' }));
  await c.gravar(servidor({ id: ANA, channelId: 'afk' }, { id: BIA, channelId: 'afk' }));
  await c.gravar(servidor({ id: ANA, channelId: 'a' }, { id: BIA, channelId: 'a', selfDeaf: true }));
  assert.deepEqual(await xp(), [0, 0, 0]);
  await c.gravar(servidor({ id: ANA, channelId: 'a' }, { id: BIA, channelId: 'a', selfMute: true }, { id: CAIO, channelId: 'a', selfDeaf: true }));
  assert.deepEqual(await xp(), [1, 1, 0]);
  assert.equal((await s.verNivel(ANA)).xp, 10);
});

test('ranking, quem saiu some, e desligar apaga e resiste a apagar os dados', async (t) => {
  const { s } = await montar(t);
  const ganho = (id, xp) => ({ ficha: { id, nome: `N${id.at(-1)}`, avatar: null, entrouEm: null }, xp, mensagens: 1, minutos: 0 });
  await s.somarXp([ganho(ANA, 500), ganho(BIA, 900), ganho(CAIO, 100)]);
  assert.deepEqual((await s.ranking()).map((l) => l.id), [BIA, ANA, CAIO]);
  assert.equal((await s.verNivel(CAIO)).posicao, 3);
  await s.saiu(BIA);
  assert.deepEqual((await s.ranking()).map((l) => l.id), [ANA, CAIO]);
  assert.equal(await s.alternarXp(ANA), false);
  await s.somarXp([ganho(ANA, 500)]);
  assert.deepEqual([(await s.verNivel(ANA)).xp, (await s.verNivel(ANA)).ligado], [0, false]);
  await s.apagarDados(ANA);
  assert.deepEqual(await s.somarXp([ganho(ANA, 500)]), []);
  assert.equal((await s.verNivel(ANA)).ligado, false);
  assert.equal(await s.alternarXp(ANA), true);
  assert.deepEqual(await s.somarXp([ganho(ANA, 500)]), [{ id: ANA, nivel: 3, premio: { moedas: 300, gemas: 0 } }]);
});

test('o contador leva para as missões só o que vale XP', async () => {
  const contados = [];
  const s = { somarXp: async () => [], contarMissoes: async (id, f) => contados.push([id, f]) };
  let agora = 1_000_000;
  const c = criarContador({ s, config: { guildId: '1' }, avisar: async () => {}, agora: () => agora });
  const msg = { guildId: '1', author: { id: '7', bot: false }, member: { id: '7', displayName: 'Ana', displayAvatarURL: () => null } };
  for (let k = 0; k < 5; k++) c.mensagem(msg);
  agora += 61_000;
  c.mensagem(msg);
  await c.gravar();
  await c.gravar();
  assert.deepEqual(contados, [['7', { mensagens: 2, call: 0 }]]);
});
