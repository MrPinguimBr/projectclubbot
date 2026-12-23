import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { PermissionsBitField } from 'discord.js';
import { criarProjectNet } from '../src/discord/projectnet.js';
import { STAFF, montar } from './apoio.js';

const desenho = createCanvas(320, 120).toBuffer('image/png'); // transparente, como os originais
const TUDO = ['ViewChannel', 'SendMessages', 'EmbedLinks', 'AttachFiles'];

async function preparar(t, { buscar = async () => new Response(desenho), pode = TUDO } = {}) {
  const base = await montar(t);
  const enviados = [];
  const pedidos = [];
  const canal = { id: '5', guild: { members: { me: {} } }, permissionsFor: () => new PermissionsBitField(pode), send: async (m) => enviados.push(m) };
  const net = criarProjectNet({ s: base.s, acharCanal: async (id) => { if (id !== '5') throw new Error('Unknown Channel'); return canal; }, buscar: async (u, o) => { pedidos.push(u); return buscar(u, o); } });
  return { ...base, net, enviados, pedidos, canal };
}

test('manda de 30 em 30 minutos, sem repetir, e respeita desligar', async (t) => {
  const { s, net, enviados, pedidos, relogio } = await preparar(t);
  await net.conferirHora();
  assert.equal(enviados.length, 0, 'desligado não manda');
  await s.ligarProjectNet(STAFF, '5');
  await net.conferirHora();
  await net.conferirHora();
  assert.equal(enviados.length, 1);
  relogio.passar(29 * 60_000);
  await net.conferirHora();
  assert.equal(enviados.length, 1);
  relogio.passar(60_000);
  await net.conferirHora();
  assert.equal(enviados.length, 2);
  assert.notEqual(pedidos[0], pedidos[1]);
  assert.ok(pedidos.every((u) => u.startsWith('https://web.archive.org/web/')));
  assert.equal(await s.desligarProjectNet(STAFF), true);
  assert.equal(await s.desligarProjectNet(STAFF), false);
  relogio.passar(3_600_000);
  await net.conferirHora();
  assert.equal(enviados.length, 2);
});

test('o embed cita autor, comunidade e link, e a imagem tem fundo branco', async (t) => {
  const { s, net, enviados } = await preparar(t);
  await s.ligarProjectNet(STAFF, '5');
  await net.enviar('5');
  const e = enviados[0].embeds[0].toJSON();
  assert.match(e.url, /^https:\/\/archiverse\.pretendo\.network\/posts\/[\w-]+$/);
  assert.match(e.description, /Desenho de \*\*.+\*\*/);
  assert.match(e.footer.text, /de 201[2-7]/);
  const img = await loadImage(enviados[0].files[0].attachment);
  assert.deepEqual([img.width, img.height], [1000, 400]);
  const c = createCanvas(1000, 400); c.getContext('2d').drawImage(img, 0, 0);
  assert.deepEqual([...c.getContext('2d').getImageData(500, 200, 1, 1).data], [255, 255, 255, 255]);
});

test('pula imagem que falta, e desiste sem travar quando nada responde', async (t) => {
  let n = 0;
  const a = await preparar(t, { buscar: async () => (n++ < 2 ? new Response('', { status: 404 }) : new Response(n === 3 ? 'não é imagem' : desenho)) });
  await a.s.ligarProjectNet(STAFF, '5');
  await a.net.enviar('5');
  assert.deepEqual([a.pedidos.length, a.enviados.length], [4, 1]);

  const b = await preparar(t, { buscar: async () => new Response('', { status: 404 }) });
  await b.s.ligarProjectNet(STAFF, '5');
  await assert.rejects(b.net.conferirHora(), /não abriram/);
  assert.equal(b.pedidos.length, 5);
  await b.net.conferirHora();
  assert.equal(b.pedidos.length, 5, 'espera antes de insistir');
  await assert.rejects(b.net.enviar('6'), /Não encontrei o canal/);
});

test('se o arquivo recusa ou cai, diz o motivo e não insiste', async (t) => {
  const erro = (code, name = 'TypeError') => async () => { throw Object.assign(new Error('fetch failed'), { name, cause: { code } }); };
  const casos = [
    [async () => new Response('', { status: 429, headers: { 'retry-after': '7200' } }), /429, muitos acessos/, true],
    [erro('ECONNREFUSED'), /recusou a conexão/, true],
    [async () => new Response('', { status: 503 }), /problemas \(erro 503\)/, false],
    [erro('', 'TimeoutError'), /demorou demais/, false],
    [erro('ENOTFOUND'), /ENOTFOUND/, false],
  ];
  for (const [buscar, texto, recusou] of casos) {
    const { s, net, pedidos } = await preparar(t, { buscar });
    await s.ligarProjectNet(STAFF, '5');
    await assert.rejects(net.enviar('5'), texto);
    assert.equal(pedidos.length, 1, 'um pedido só');
    await net.conferirHora();
    assert.equal(pedidos.length, 1);
    await assert.rejects(net.enviar('5'), recusou ? /não piorar o bloqueio/ : texto);
    assert.equal(pedidos.length, recusou ? 1 : 2, 'comando manual também respeita a recusa');
  }
});

test('diz qual permissão falta', async (t) => {
  const { net, canal, s } = await preparar(t, { pode: ['ViewChannel', 'SendMessages', 'AttachFiles'] });
  assert.deepEqual(net.faltaNoCanal(canal), ['Inserir links']);
  await s.ligarProjectNet(STAFF, '5');
  await assert.rejects(net.enviar('5'), /Inserir links/);
});

test('a lista está inteira e dá a volta no fim', async (t) => {
  const linhas = readFileSync(new URL('../src/projectnet/posts.tsv', import.meta.url), 'utf8').trimEnd().split('\n').map((l) => l.split('\t'));
  assert.ok(linhas.length > 19_000);
  assert.ok(linhas.every((l) => l.length === 5 && l[0] && l[2] && l[4] && l[4].length < 200 && Number(l[3]) > 1.3e9));
  assert.equal(new Set(linhas.map((l) => l[0])).size, linhas.length);
  const { s, bd } = await montar(t);
  await bd.q(`insert into configuracao (chave, valor) values ('projectnet', '{"posicao":${linhas.length - 1}}')`);
  assert.equal((await s.proximoDesenho()).id, linhas.at(-1)[0]);
  assert.equal((await s.proximoDesenho()).id, linhas[0][0]);
});
