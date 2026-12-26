import assert from 'node:assert/strict';
import test from 'node:test';
import { Collection, PermissionsBitField } from 'discord.js';
import { CORES } from '../src/cores.js';
import { PRECOS } from '../src/loja.js';
import { criarCores } from '../src/discord/cores.js';
import { ANA, montar } from './apoio.js';

function novo({ pode = true, features = [] } = {}) {
  const lista = new Collection();
  let n = 0;
  const cargo = (d) => { const r = { id: `c${++n}`, managed: false, editable: true, position: 1, hexColor: '#f0476a', ...d, permissions: new PermissionsBitField(d.permissions ?? []) }; lista.set(r.id, r); return r; };
  const criados = [];
  return {
    lista, cargo, criados, features, members: { me: { permissions: new PermissionsBitField(pode ? ['ManageRoles'] : []) } },
    roles: { fetch: async () => lista, create: async (d) => { criados.push(d); await null; return cargo(d); } },
  };
}
function pessoa(g, valor) {
  const cache = new Collection();
  const passos = [];
  const i = { user: { id: ANA }, guild: g, values: [valor], saidas: [], deferReply: async () => {}, deferUpdate: async () => {}, editReply: async (m) => { m.components.forEach((c) => c.toJSON()); i.saidas.push(m.embeds[0].toJSON().description); },
    member: { roles: { cache, add: async (c) => { passos.push(`+${c.name}`); cache.set(c.id, c); }, remove: async (c) => { passos.push(`-${c.name}`); cache.delete(c.id); } } }, passos };
  return i;
}

test('cria os 16 cargos uma vez, sem permissão, e refaz o que for apagado', async (t) => {
  const { s } = await montar(t);
  const c = criarCores({ s });
  const g = novo();
  await Promise.all([c.prepararCargos(g), c.prepararCargos(g), c.prepararCargos(g)]);
  assert.equal(g.criados.length, 16);
  assert.ok(g.criados.every((d) => d.permissions.length === 0 && !d.hoist && !d.mentionable && d.colors.primaryColor && !d.colors.secondaryColor));
  g.lista.delete((await s.lerCargosDeCor()).uva);
  assert.equal((await c.prepararCargos(g)).mudou, true);
  assert.equal(g.criados.length, 17);
  assert.equal((await c.prepararCargos(g)).mudou, false);
  await s.guardarCargosDeCor({});
  await criarCores({ s }).prepararCargos(g);
  assert.equal(g.criados.length, 17, 'reaproveita os que já existem');
});

test('não adota um cargo de mesmo nome que dê poder', async (t) => {
  const { s } = await montar(t);
  const g = novo({ features: ['ENHANCED_ROLE_COLORS'] });
  const falso = g.cargo({ name: `${CORES.uva.emoji} ${CORES.uva.nome}`, permissions: ['Administrator'] });
  const { cargos } = await criarCores({ s }).prepararCargos(g);
  assert.notEqual(cargos.uva.id, falso.id);
  assert.ok(g.criados[0].colors.secondaryColor, 'degradê quando o servidor tem');
});

test('escolher, trocar e tirar: uma cor por vez', async (t) => {
  const { s } = await montar(t);
  const c = criarCores({ s });
  const i = pessoa(novo(), 'cereja');
  await c.abrir(i);
  await c.escolher(i);
  assert.match(i.saidas.at(-1), /agora é \*\*Cereja/);
  i.values = ['oceano'];
  await c.escolher(i);
  assert.deepEqual(i.passos, ['+🍒 Cereja', '+🌊 Oceano', '-🍒 Cereja']);
  assert.match(i.saidas.at(-1), /← a sua/);
  const vip = i.guild.cargo({ name: 'VIP', position: 9 });
  i.member.roles.cache.set(vip.id, vip);
  i.values = ['uva'];
  await c.escolher(i);
  assert.match(i.saidas.at(-1), new RegExp(`continua na cor de <@&${vip.id}>`));
  i.values = ['ouro'];
  await assert.rejects(c.escolher(i), /à venda por 2 gemas/);
  await s.mudarCarteira(ANA, ANA, { gemas: 2 });
  await s.comprar(ANA, 'cor:ouro');
  await c.escolher(i);
  assert.equal(i.passos.at(-2), '+🏆 Ouro');
  i.values = ['nenhuma'];
  await c.escolher(i);
  assert.deepEqual([...i.member.roles.cache.keys()], [vip.id], 'só mexe nos cargos de cor');
  i.values = ['constructor'];
  await assert.rejects(c.escolher(i), /não existe/);
});

test('explica o que falta: permissão ou posição do cargo', async (t) => {
  const { s } = await montar(t);
  const c = criarCores({ s });
  await assert.rejects(c.abrir(pessoa(novo({ pode: false }), 'uva')), /Gerenciar cargos/);
  const g = novo();
  await c.prepararCargos(g);
  g.lista.forEach((r) => { r.editable = false; });
  await assert.rejects(c.escolher(pessoa(g, 'uva')), /acima do meu cargo/);
});

test('cor nova vai para junto das que já existem, e uma falha ao mover não atrapalha', async (t) => {
  const { s } = await montar(t);
  const g = novo();
  const c = criarCores({ s });
  const { cargos } = await c.prepararCargos(g);
  for (const r of Object.values(cargos)) r.position = 8;
  const movidos = [];
  const criar = g.roles.create;
  g.roles.create = async (d) => { const r = await criar(d); r.setPosition = async (p) => { movidos.push([r.name, p]); if (r.name.includes('Noel')) throw new Error('sem permissão'); r.position = p; }; return r; };
  for (const id of ['noel', 'pinheiro', 'panetone']) g.lista.delete(cargos[id].id);
  const depois = await c.prepararCargos(g);
  assert.deepEqual(movidos, [['🎅 Noel', 8], ['🎄 Pinheiro', 8], ['🍞 Panetone', 8]]);
  assert.ok(depois.cargos.noel && depois.cargos.panetone.position === 8);
});

test('toda cor de época está à venda, e o menu do Discord comporta todas', () => {
  for (const [id, c] of Object.entries(CORES)) if (c.epoca) assert.ok(PRECOS[`cor:${id}`], id);
  assert.ok(Object.keys(CORES).length + 1 <= 25);
});

test('cor que saiu do bot: apaga só o cargo dela, e tenta de novo se não conseguir', async (t) => {
  const { s } = await montar(t);
  const g = novo();
  const c = criarCores({ s });
  await c.prepararCargos(g);
  const apagados = [];
  const velho = (name, d) => { const r = g.cargo({ name, ...d }); r.delete = async () => { apagados.push(name); g.lista.delete(r.id); }; return r; };
  const [zumbi, alto, poder, alheio] = [velho('🧟 Zumbi'), velho('👻 Fantasma', { editable: false }), velho('Staff', { permissions: ['BanMembers'] }), velho('🎃 Abóbora')];
  await s.guardarCargosDeCor({ ...await s.lerCargosDeCor(), zumbi: zumbi.id, fantasma: alto.id, x: poder.id });
  assert.equal((await c.prepararCargos(g)).mudou, true);
  assert.deepEqual(apagados, ['🧟 Zumbi']);
  assert.ok(g.lista.has(poder.id) && g.lista.has(alheio.id), 'não mexe em cargo com poder nem no que não é dele');
  alto.editable = true;
  await c.prepararCargos(g);
  assert.deepEqual(apagados, ['🧟 Zumbi', '👻 Fantasma']);
  assert.deepEqual(Object.keys(await s.lerCargosDeCor()).sort(), Object.keys(CORES).sort());
});
