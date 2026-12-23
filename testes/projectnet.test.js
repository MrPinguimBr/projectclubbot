import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { PermissionsBitField } from 'discord.js';
import { criarProjectNet } from '../src/discord/projectnet.js';
import { inspecionar } from '../src/imagens/index.js';
import { STAFF, montar } from './apoio.js';

const pasta = new URL('../src/projectnet/', import.meta.url);
const linhas = readFileSync(new URL('desenhos.tsv', pasta), 'utf8').trimEnd().split('\n').map((l) => l.split('\t'));

async function preparar(t, { pode = ['ViewChannel', 'SendMessages', 'EmbedLinks', 'AttachFiles'], send } = {}) {
  const base = await montar(t);
  const enviados = [];
  const canal = { id: '5', guild: { members: { me: {} } }, permissionsFor: () => new PermissionsBitField(pode), send: send ?? (async (m) => enviados.push(m)) };
  const net = criarProjectNet({ s: base.s, acharCanal: async (id) => { if (id !== '5') throw new Error('Unknown Channel'); return canal; } });
  return { ...base, net, enviados, canal };
}

test('manda de 30 em 30 minutos, sem repetir, e respeita desligar', async (t) => {
  const { s, net, enviados, relogio } = await preparar(t);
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
  assert.notDeepEqual(enviados[0].files[0].attachment, enviados[1].files[0].attachment);
  assert.equal(await s.desligarProjectNet(STAFF), true);
  assert.equal(await s.desligarProjectNet(STAFF), false);
  relogio.passar(3_600_000);
  await net.conferirHora();
  assert.equal(enviados.length, 2);
});

test('todos os desenhos abrem, têm margem branca e viram um embed válido', async (t) => {
  const { s, bd, net, enviados } = await preparar(t);
  assert.equal(readdirSync(new URL('desenhos/', pasta)).length, linhas.length);
  await bd.q(`insert into configuracao (chave, valor) values ('projectnet', '{"posicao":0}')`);
  for (let i = 0; i < linhas.length; i++) await net.enviar('5');
  for (const [i, m] of enviados.entries()) {
    const e = m.embeds[0].toJSON();
    assert.ok(e.title && e.description && e.footer.text, i);
    if (linhas[i][0]) assert.equal(e.url, `https://archiverse.pretendo.network/posts/${linhas[i][0]}`);
    if (linhas[i][1]) assert.match(e.description, /^Desenho de \*\*/);
    if (linhas[i][2]) assert.match(e.footer.text, /de 201[2-7]$/);
    const { largura, altura } = inspecionar(m.files[0].attachment);
    assert.deepEqual([largura, altura], [1000, 400]);
  }
  const c = createCanvas(1000, 400);
  c.getContext('2d').drawImage(await loadImage(enviados[0].files[0].attachment), 0, 0);
  assert.deepEqual([...c.getContext('2d').getImageData(5, 5, 1, 1).data], [255, 255, 255, 255]);
  assert.equal((await s.proximoDesenho()).id, linhas[0][0], 'no fim, recomeça');
});

test('uma posição guardada por versão antiga continua valendo', async (t) => {
  const { s, bd } = await preparar(t);
  await bd.q(`insert into configuracao (chave, valor) values ('projectnet', '{"posicao":19999}')`);
  assert.ok((await s.proximoDesenho()).imagem.length > 50);
});

test('diz o que falta no canal e não insiste depois de uma falha', async (t) => {
  const a = await preparar(t, { pode: ['ViewChannel', 'SendMessages', 'AttachFiles'] });
  assert.deepEqual(a.net.faltaNoCanal(a.canal), ['Inserir links']);
  await assert.rejects(a.net.enviar('5'), /Inserir links/);
  await assert.rejects(a.net.enviar('6'), /Não encontrei o canal/);
  let n = 0;
  const b = await preparar(t, { send: async () => { n++; throw new Error('fora do ar'); } });
  await b.s.ligarProjectNet(STAFF, '5');
  await assert.rejects(b.net.conferirHora(), /fora do ar/);
  await b.net.conferirHora();
  assert.equal(n, 1);
});
