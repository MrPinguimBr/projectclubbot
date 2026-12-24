import assert from 'node:assert/strict';
import test from 'node:test';
import { Collection, PermissionsBitField } from 'discord.js';
import { criarEstrelas } from '../src/discord/estrelas.js';
import { FAIXAS, lerForma } from '../src/estrelas.js';
import { ANA, BIA, CAIO, STAFF, montar } from './apoio.js';

// Como no servidor, de baixo para cima.
const NOMES = ['(✩)', '(★)', '(★★)', '(★★★)', '(★★★★)', '(✩★★★)', '(✩✩★★★)', '(✩✩✩★★)', '(✩✩✩✩★)', '(✩✩✩✩✩)', '(✩✩✮✩✩)'];

function servidor(nomes = NOMES) {
  const cache = new Collection();
  const cargo = (id, name, d = {}) => { const c = { id, name, managed: false, editable: true, position: 1, ...d, permissions: new PermissionsBitField(d.permissions ?? []) }; cache.set(id, c); return c; };
  nomes.forEach((n, k) => cargo(`c${k + 1}`, n));
  cargo('p', 'Pinguim');
  const membros = new Collection();
  const g = { id: 'g', ownerId: STAFF, roles: { cache }, members: { me: { permissions: new PermissionsBitField(['ManageRoles']) }, fetch: async (id) => (id ? membros.get(id) : membros) } };
  const pessoa = (id, tem = []) => {
    const c = new Collection(tem.map((x) => [x, {}]));
    const m = { id, guild: g, pending: false, user: { bot: false }, passos: [], roles: { cache: c, add: async (x) => { m.passos.push(`+${x}`); c.set(x, {}); }, remove: async (x) => { m.passos.push(`-${x}`); c.delete(x); } } };
    membros.set(id, m);
    return m;
  };
  return { g, cargo, pessoa, tem: (m) => [...m.roles.cache.keys()].sort() };
}
const pedido = (g, sub, { cargo, nivel, permissoes = ['ManageRoles'] } = {}) => {
  const i = { user: { id: STAFF }, guild: g, memberPermissions: new PermissionsBitField(permissoes), falas: [], deferReply: async () => {}, editReply: async (m) => { i.falas.push(m.content); },
    member: {}, options: { getSubcommand: () => sub, getRole: () => cargo, getInteger: () => nivel } };
  return i;
};
const xpDo = (n) => { let x = 0; for (let k = 0; k < n; k++) x += 5 * k * k + 50 * k + 100; return x; };
const darNivel = (bd, id, n) => bd.q('insert into niveis (membro, xp, mensagens, minutos) values ($1, $2, 0, 0) on conflict (membro) do update set xp = $2', [id, xpDo(n)]);

test('reconhece os 11 desenhos, com qualquer estrela parecida, e nada além disso', () => {
  assert.deepEqual(NOMES.map(lerForma), FAIXAS.map((f) => f.forma));
  assert.deepEqual(FAIXAS.map((f) => lerForma(f.exemplo)), FAIXAS.map((f) => f.forma));
  assert.equal(lerForma('(✩✩✰✩✩)'), 'vvxvv');
  for (const n of ['Pinguim', '()', '', '★ Staff', '(★ VIP)']) assert.equal(lerForma(n), null, n);
});

test('cada nível recebe o cargo certo, e um só', async (t) => {
  const { s, bd } = await montar(t);
  const { g, pessoa, tem } = servidor();
  const e = criarEstrelas({ s });
  const ana = pessoa(ANA, ['p']);
  assert.equal(await e.subir(g, ANA, 3), null, 'desligado não dá nada');
  await e.comando(pedido(g, 'ligar'));
  assert.deepEqual(ana.passos, [], 'sem nível, sem estrela');
  const esperado = [[1, 1], [4, 1], [5, 2], [9, 2], [10, 3], [20, 3], [21, 4], [30, 4], [39, 4], [40, 5], [50, 5], [60, 6], [70, 6], [80, 7], [90, 7], [91, 8], [96, 9], [100, 10], [199, 10], [200, 11], [500, 11]];
  for (const [nivel, c] of esperado) { await e.subir(g, ANA, nivel); assert.deepEqual(tem(ana), [`c${c}`, 'p'].sort(), `nível ${nivel}`); }
  assert.deepEqual(ana.passos.slice(0, 3), ['+c1', '+c2', '-c1'], 'o novo entra antes de o antigo sair');
  assert.equal(await e.subir(g, ANA, 500), null, 'mesma faixa não anuncia de novo');
  // Quem sai e volta recupera; quem desliga o XP perde.
  await darNivel(bd, BIA, 12);
  const bia = pessoa(BIA);
  await e.voltar(bia);
  assert.deepEqual(tem(bia), ['c3']);
  await e.zerar(bia);
  assert.deepEqual(tem(bia), []);
});

test('ligar acerta quem já tem nível, sem rebaixar quem ganhou à mão nem tirar cargo de entrada', async (t) => {
  const { s, bd } = await montar(t);
  const { g, pessoa, tem } = servidor();
  await darNivel(bd, ANA, 21); await darNivel(bd, BIA, 5); await darNivel(bd, CAIO, 6);
  await s.definirEntrada(STAFF, ['c1']);
  const [ana, bia, caio] = [pessoa(ANA, ['c2', 'c3']), pessoa(BIA, ['c9']), pessoa(CAIO, ['c1'])];
  const i = pedido(g, 'ligar');
  await criarEstrelas({ s }).comando(i);
  assert.deepEqual([tem(ana), tem(bia), tem(caio)], [['c4'], ['c9'], ['c1', 'c2']]);
  assert.match(i.falas.at(-1), /<@&c11> nível 200 ou mais\n<@&c10> nível 100 a 199/);
  assert.match(i.falas.at(-1), /2 pessoas receberam.*\n1 pessoa tem um cargo acima/);
});

test('mudar o nível vale na hora e continua depois de ligar de novo; erros são explicados', async (t) => {
  const { s, bd } = await montar(t);
  const { g, cargo, pessoa, tem } = servidor(NOMES.filter((_, k) => k !== 8));
  const e = criarEstrelas({ s });
  const i = pedido(g, 'ligar');
  await e.comando(i);
  assert.match(i.falas.at(-1), /Não encontrei: \(☆☆☆☆★\), do nível 96/);
  await darNivel(bd, ANA, 85);
  const ana = pessoa(ANA);
  const oito = g.roles.cache.get('c8');
  await e.comando(pedido(g, 'nivel', { cargo: oito, nivel: 85 }));
  assert.deepEqual(tem(ana), ['c8']);
  await e.comando(pedido(g, 'ligar'));
  assert.equal((await s.lerEstrelas()).find((f) => f.cargo === 'c8').nivel, 85);
  await assert.rejects(e.comando(pedido(g, 'nivel', { cargo: oito, nivel: 100 })), /já é de/);
  await assert.rejects(e.comando(pedido(g, 'ligar', { permissoes: [] })), /Gerenciar cargos/);
  await assert.rejects(e.comando(pedido(g, 'nivel', { cargo: cargo('mau', 'x', { permissions: ['BanMembers'] }), nivel: 3 })), /poder de staff/);
  cargo('dobro', '(☆)');
  await assert.rejects(e.comando(pedido(g, 'ligar')), /mais de um cargo/);
  await assert.rejects(criarEstrelas({ s }).comando(pedido(servidor([]).g, 'ligar')), /Não encontrei nenhum/);
  await e.comando(pedido(g, 'desligar'));
  assert.deepEqual(await s.lerEstrelas(), []);
});
