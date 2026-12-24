import assert from 'node:assert/strict';
import test from 'node:test';
import { Collection, PermissionsBitField } from 'discord.js';
import { criarEntrada } from '../src/discord/entrada.js';
import { ANA, STAFF, montar } from './apoio.js';

function servidor() {
  const cargos = new Collection();
  const cargo = (id, d = {}) => { const c = { id, managed: false, editable: true, position: 1, ...d, permissions: new PermissionsBitField(d.permissions ?? ['SendMessages']) }; cargos.set(id, c); return c; };
  const membros = new Collection();
  const g = { id: 'g', ownerId: STAFF, roles: { cache: cargos }, members: { me: { permissions: new PermissionsBitField(['ManageRoles']) }, fetch: async () => membros } };
  const pessoa = (id, { tem = [], bot = false, pending = false, erro } = {}) => {
    const cache = new Collection(tem.map((x) => [x, {}]));
    const m = { id, guild: g, pending, user: { bot }, pedidos: 0, roles: { cache, add: async (c) => { m.pedidos++; if (erro) throw erro; cache.set(c, {}); } } };
    membros.set(id, m);
    return m;
  };
  return { g, cargo, pessoa, tem: (m) => [...m.roles.cache.keys()].sort() };
}
function pedido(g, sub, cargos = {}, { quem = STAFF, permissoes = ['ManageRoles'], posicao = 9 } = {}) {
  const i = { user: { id: quem }, guild: g, memberPermissions: new PermissionsBitField(permissoes), falas: [], deferReply: async () => {}, editReply: async (m) => { i.falas.push(m.content); },
    member: { roles: { highest: { comparePositionTo: (c) => posicao - c.position } } }, options: { getSubcommand: () => sub, getRole: (k) => cargos[k] ?? null } };
  return i;
}

test('liga, dá só para quem falta e depois para quem entra', async (t) => {
  const { s } = await montar(t);
  const { g, cargo, pessoa, tem } = servidor();
  const [pinguim, divisoria] = [cargo('p'), cargo('d')];
  const [sem, meio, completo, bot, esperando] = [pessoa('1', { tem: ['x'] }), pessoa('2', { tem: ['p'] }), pessoa('3', { tem: ['p', 'd'] }), pessoa('4', { bot: true }), pessoa('5', { pending: true })];
  const e = criarEntrada({ s });
  await e.receber(sem);
  assert.equal(sem.pedidos, 0, 'desligado não dá nada');
  const i = pedido(g, 'ligar', { pinguim, divisoria });
  await e.comando(i);
  assert.deepEqual([tem(sem), tem(meio), tem(completo)], [['d', 'p', 'x'], ['d', 'p'], ['d', 'p']]);
  assert.deepEqual([meio.pedidos, completo.pedidos, bot.pedidos, esperando.pedidos], [1, 0, 0, 0]);
  assert.match(i.falas.at(-1), /Dei para 2 pessoas que não tinham\.\n1 pessoa ainda não aceitou/);
  const nova = pessoa('6');
  await criarEntrada({ s }).receber(nova); // depois de reiniciar
  assert.deepEqual(tem(nova), ['d', 'p']);
  await e.receber(esperando);
  assert.equal(esperando.pedidos, 0);
  esperando.pending = false;
  await e.receber(esperando);
  assert.deepEqual(tem(esperando), ['d', 'p']);
  const j = pedido(g, 'conferir');
  await e.comando(j);
  assert.match(j.falas.at(-1), /Todo mundo que já está aqui tem/);
  await e.comando(pedido(g, 'desligar'));
  const outra = pessoa('7');
  await e.receber(outra);
  assert.equal(outra.pedidos, 0);
});

test('recusa cargo perigoso, fora do alcance e quem não gerencia cargos', async (t) => {
  const { s } = await montar(t);
  const { g, cargo } = servidor();
  const e = criarEntrada({ s });
  const bom = cargo('p');
  for (const [d, erro] of [[{ permissions: ['BanMembers'] }, /poder de staff/], [{ permissions: ['Administrator'] }, /poder de staff/], [{ managed: true }, /integração/], [{ editable: false }, /acima do meu/]]) {
    await assert.rejects(e.comando(pedido(g, 'ligar', { pinguim: bom, divisoria: cargo('ruim', d) })), erro);
  }
  await assert.rejects(e.comando(pedido(g, 'ligar', { pinguim: cargo('g') })), /everyone/);
  await assert.rejects(e.comando(pedido(g, 'ligar', { pinguim: bom }, { permissoes: [] })), /Gerenciar cargos/);
  await assert.rejects(e.comando(pedido(g, 'ligar', { pinguim: bom }, { quem: ANA, posicao: 1 })), /acima do seu/);
  await assert.rejects(e.comando(pedido(g, 'conferir')), /Nenhum cargo/);
  assert.deepEqual(await s.lerEntrada(), []);
});

test('uma falha não para as outras, e cargo que ganhou poder depois não é mais dado', async (t) => {
  const { s } = await montar(t);
  const { g, cargo, pessoa, tem } = servidor();
  const p = cargo('p');
  pessoa('1', { erro: new Error('Discord fora do ar') });
  pessoa('2', { erro: Object.assign(new Error('Unknown Member'), { code: 10007 }) });
  const boa = pessoa('3');
  const e = criarEntrada({ s });
  await s.definirEntrada(STAFF, ['p', 'apagado']);
  assert.deepEqual(await e.conferir(g), { deu: 1, falhou: 1, esperando: 0 });
  assert.deepEqual(tem(boa), ['p']);
  const dois = await Promise.allSettled([e.conferir(g), e.conferir(g)]);
  assert.equal(dois.filter((x) => x.status === 'rejected').length, 1);
  p.permissions = new PermissionsBitField(['ManageGuild']);
  const nova = pessoa('4');
  await e.receber(nova);
  assert.equal(nova.pedidos, 0);
});
