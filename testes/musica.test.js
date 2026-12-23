import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { createReadStream, readFileSync } from 'node:fs';
import { Readable } from 'node:stream';
import { buffer } from 'node:stream/consumers';
import test from 'node:test';
import { ChannelType, Collection, PermissionsBitField } from 'discord.js';
import { criarControleDeMusica, relogio, telaFila, telaJukebox } from '../src/discord/jukebox.js';
import { criarFontes } from '../src/musica/fontes.js';
import { criarJukebox } from '../src/musica/jukebox.js';
import { Mp3ParaPcm } from '../src/musica/som.js';

const TOM = new URL('./apoio/tom.mp3', import.meta.url);
const espera = (ms) => new Promise((ok) => { setTimeout(ok, ms); });
async function ate(fn, ms = 5000) { const fim = Date.now() + ms; while (!fn()) { if (Date.now() > fim) throw new Error(`não aconteceu a tempo: ${fn}`); await espera(20); } }
const faixa = (titulo, extra = {}) => ({ id: titulo, titulo, artista: 'Banda', duracao: 200, capa: null, link: null, fonte: 'Audius', pedidoPor: '1', abrir: async () => createReadStream(TOM), ...extra });

/** Uma call de mentira que recebe os pacotes de som de verdade. */
function call() {
  const c = Object.assign(new EventEmitter(), { state: { status: 'ready' }, pacotes: 0 });
  c.prepareAudioPacket = (p) => { if (p.length > 3) c.pacotes++; };
  c.dispatchAudio = () => true;
  c.setSpeaking = () => {};
  c.onSubscriptionRemoved = () => {};
  c.subscribe = (player) => player.subscribe(c);
  c.destroy = () => { const antes = c.state; c.state = { status: 'destroyed' }; c.emit('stateChange', antes, c.state); };
  return c;
}
const sala = (id = '7') => ({ id, guild: { id: '1' } });

test('MP3 vira 48 kHz estéreo, na afinação e na duração certas, mesmo em pedaços', async () => {
  const mp3 = readFileSync(TOM);
  const pedacos = [];
  for (let i = 0; i < mp3.length; i += 700) pedacos.push(mp3.subarray(i, i + 700));
  const pcm = await buffer(Readable.from(pedacos).pipe(new Mp3ParaPcm()));
  const n = pcm.length / 4;
  assert.ok(Math.abs(n / 48_000 - 1.5) < 0.1, `${n / 48_000} s`);
  let voltas = 0;
  let salto = 0;
  for (let i = 1; i < n; i++) {
    const [a, b] = [pcm.readInt16LE((i - 1) * 4), pcm.readInt16LE(i * 4)];
    if (a < 0 && b >= 0) voltas++;
    salto = Math.max(salto, Math.abs(a - b));
    assert.equal(b, pcm.readInt16LE(i * 4 + 2));
  }
  assert.ok(Math.abs(voltas / 1.5 - 440) < 12, `${voltas / 1.5} Hz`);
  assert.ok(salto < 1500, `estalo entre pedaços: ${salto}`);
  await assert.rejects(buffer(Readable.from([Buffer.from('isto não é música')]).pipe(new Mp3ParaPcm())), /não é um MP3/);
});

test('toca a fila até o fim, pulando o que não abre', async () => {
  const c = call();
  const motivos = [];
  const j = criarJukebox({ entrar: async () => c, mudou: (m) => motivos.push(m) });
  assert.equal(await j.adicionar(sala(), faixa('A')), 0);
  assert.equal(await j.adicionar(sala(), faixa('ruim', { abrir: async () => { throw new Error('404'); } })), 1);
  assert.equal(await j.adicionar(sala(), faixa('não é mp3', { abrir: async () => Readable.from([Buffer.from('xx')]) })), 2);
  assert.equal(await j.adicionar(sala(), faixa('B')), 3);
  await assert.rejects(j.adicionar(sala('8'), faixa('C')), /Já estou tocando em <#7>/);
  assert.equal(j.estado().atual.titulo, 'A');
  await ate(() => j.estado().atual?.titulo === 'B');
  assert.ok(c.pacotes > 60, `${c.pacotes} pacotes de som`);
  await ate(() => motivos.at(-1) === 'fim');
  assert.equal(j.estado().atual, null);
  assert.equal(await j.adicionar(sala(), faixa('D')), 0, 'volta a tocar na mesma call');
  j.parar();
  assert.equal(c.state.status, 'destroyed');
});

test('pausar, pular, volume, repetir e parar', async () => {
  const c = call();
  const j = criarJukebox({ entrar: async () => c });
  assert.throws(() => j.pular(), /nada tocando/);
  await j.adicionar(sala(), faixa('A'));
  await j.adicionar(sala(), faixa('B'));
  await ate(() => c.pacotes > 5);
  j.alternar();
  assert.equal(j.estado().pausada, true);
  const n = c.pacotes;
  await espera(150);
  assert.ok(c.pacotes - n < 3);
  j.alternar();
  assert.equal(j.estado().pausada, false);
  j.mudarVolume(50);
  assert.equal(j.estado().volume, 50);
  assert.throws(() => j.mudarVolume(500), /0 a 150/);
  j.trocarRepeticao();
  assert.equal(j.estado().repetir, 'música');
  await espera(1900);
  assert.equal(j.estado().atual.titulo, 'A', 'repetiu a mesma');
  j.pular();
  await ate(() => j.estado().atual?.titulo === 'B');
  j.trocarRepeticao();
  j.pular();
  await ate(() => j.estado().atual === null || j.estado().fila.length === 0);
  await ate(() => j.estado().atual?.titulo === 'B');
  j.parar();
  assert.deepEqual([j.estado().atual, j.estado().fila.length, j.estado().repetir], [null, 0, 'nada']);
});

test('parar enquanto carrega não deixa música fantasma, e dá para pedir de novo', async () => {
  let abrir;
  const calls = [];
  const j = criarJukebox({ entrar: async () => { calls.push(call()); return calls.at(-1); } });
  const primeira = j.adicionar(sala(), faixa('lenta', { abrir: () => new Promise((ok) => { abrir = () => ok(createReadStream(TOM)); }) }));
  await ate(() => abrir);
  j.parar();
  const segunda = j.adicionar(sala(), faixa('nova'));
  abrir();
  await primeira;
  await segunda;
  await ate(() => j.estado().atual?.titulo === 'nova');
  await ate(() => calls[1].pacotes > 3);
  assert.equal(calls[0].pacotes, 0);
  j.parar();
});

const doAudius = (id, extra = {}) => ({ id, title: `Música ${id}`, duration: 100, user: { name: 'Artista' }, permalink: `/a/${id}`, artwork: { '480x480': 'https://x.y/c.jpg' }, is_streamable: true, access: { stream: true }, ...extra });

test('Audius: busca, sugestão, link e o que não dá para tocar', async () => {
  const pedidos = [];
  const f = criarFontes({ buscar: async (u) => {
    pedidos.push(u);
    if (u.includes('/search')) return Response.json({ data: u.includes('query=nada') ? [] : [doAudius('presa', { access: { stream: false } }), doAudius('longa', { duration: 9999 }), doAudius('ok')] });
    if (u.includes('/resolve') || u.includes('/tracks/ok?')) return Response.json({ data: doAudius('ok') });
    if (u.includes('/stream')) return new Response(readFileSync(TOM));
    return new Response('', { status: 404 });
  } });
  const m = await f.escolher('Lofi');
  assert.deepEqual([m.id, m.titulo, m.link, m.capa], ['ok', 'Música ok', 'https://audius.co/a/ok', 'https://x.y/c.jpg']);
  await f.procurar('lofi');
  assert.equal(pedidos.length, 1, 'a mesma busca não repete o pedido');
  assert.equal((await buffer(await m.abrir())).length, readFileSync(TOM).length);
  assert.equal((await f.escolher('audius:ok')).id, 'ok');
  assert.equal((await f.escolher('https://audius.co/a/ok')).id, 'ok');
  await assert.rejects(f.escolher('audius:sumiu'), /não está mais/);
  await assert.rejects(f.escolher('nada'), /Não achei/);
  for (const u of ['https://music.youtube.com/watch?v=1', 'https://youtu.be/1', 'https://www.youtube.com/watch?v=1']) await assert.rejects(f.escolher(u), /YouTube não deixa/);
  for (const u of ['https://audius.co.mau.example/a', 'https://127.0.0.1/a.mp3', 'http://']) await assert.rejects(f.escolher(u), /Só abro links do Audius/);
  assert.throws(() => f.doArquivo({ url: 'https://mau.example/a.mp3', name: 'a.mp3', size: 1 }), /direto no comando/);
  assert.throws(() => f.doArquivo({ url: 'https://cdn.discordapp.com/a.exe', name: 'a.exe', size: 1 }), /MP3/);
  assert.throws(() => f.doArquivo({ url: 'https://cdn.discordapp.com/a.mp3', name: 'a.mp3', size: 1e9 }), /25 MB/);
  assert.equal(f.doArquivo({ id: 1, url: 'https://cdn.discordapp.com/a.mp3', name: 'minha_demo.mp3', size: 9 }).titulo, 'minha demo');
});

test('as telas cabem no Discord com a fila cheia e nomes longos', () => {
  const longa = faixa('*'.repeat(120), { artista: '['.repeat(80), link: `https://audius.co/${'a'.repeat(150)}`, capa: 'https://x.y/c.jpg' });
  const e = { atual: longa, fila: Array(50).fill(longa), volume: 100, repetir: 'nada', pausada: false, segundos: 500 };
  assert.ok(telaFila(e).embeds[0].toJSON().description.length <= 4096);
  const tela = telaJukebox(e);
  assert.ok(tela.embeds[0].toJSON().description.length <= 4096);
  assert.match(tela.embeds[0].toJSON().fields.at(-1).value, /^3:20 ▰{20} 3:20$/);
  tela.components.forEach((c) => c.toJSON());
  assert.deepEqual([relogio(0), relogio(202), relogio(3661), relogio(null)], ['0:00', '3:22', '1:01:01', '?']);
});

/** Junta a tela de verdade com um tocador e um canal de mentira. */
function palco() {
  const mensagens = [];
  const canal = (id) => ({ id, permissionsFor: () => new PermissionsBitField(['ViewChannel', 'SendMessages', 'EmbedLinks']), send: async (t) => {
    const m = { canal: id, tela: t, edicoes: 0, apagada: false, edit: async (n) => { m.tela = n; m.edicoes++; }, delete: async () => { m.apagada = true; } };
    mensagens.push(m);
    return m;
  } });
  const voz = (id, pode = ['ViewChannel', 'Connect', 'Speak']) => ({ id, type: ChannelType.GuildVoice, guild: { id: '1' }, permissionsFor: () => new PermissionsBitField(pode), members: new Collection([['1', { user: { bot: false } }]]) });
  const calls = [];
  const c = criarControleDeMusica({
    s: { exigirAtivo: async () => {} }, intervalo: 60, criar: (o) => criarJukebox({ ...o, entrar: async () => { calls.push(call()); return calls.at(-1); } }),
    fontes: { escolher: async (t) => faixa(t), doArquivo: () => faixa('arquivo'), procurar: async () => [faixa('x'.repeat(150))] },
  });
  const agir = async (onde, { texto, sala: v, valores } = {}) => {
    const saidas = [];
    const i = {
      user: { id: '1' }, guild: { members: { me: {} } }, channel: canal('texto'), member: { voice: { channel: v ?? null, channelId: v?.id ?? null } }, values: valores,
      options: { getString: () => texto, getAttachment: () => null, getFocused: () => texto },
      deferReply: async () => {}, deferUpdate: async () => {}, editReply: async (m) => saidas.push(m), reply: async (m) => saidas.push(m), respond: async (m) => saidas.push(m),
    };
    await onde(i);
    return saidas.at(-1);
  };
  return { c, agir, mensagens, voz, calls };
}

test('a jukebox aparece no chat, se atualiza e só obedece quem está na call', async () => {
  const { c, agir, mensagens, voz, calls } = palco();
  await assert.rejects(agir(c.comandos.tocar, { texto: 'A' }), /Entre em uma call/);
  await assert.rejects(agir(c.comandos.tocar, { texto: 'A', sala: voz('7', ['ViewChannel', 'Connect']) }), /Falar/);
  await assert.rejects(agir(c.comandos.tocar, { sala: voz('7') }), /Escreva o nome/);
  const r = await agir(c.comandos.tocar, { texto: 'A', sala: voz('7') });
  assert.match(r.embeds[0].toJSON().title, /Adicionado à fila/);
  await ate(() => mensagens.length === 1);
  await ate(() => mensagens[0].edicoes > 1);
  assert.match(mensagens[0].tela.embeds[0].toJSON().title, /Tocando agora/);

  await agir(c.comandos.tocar, { texto: 'B', sala: voz('7') });
  await ate(() => /1 música/.test(JSON.stringify(mensagens[0].tela.embeds[0])));
  await assert.rejects(agir(c.rotas.pular, {}), /Entre em <#7>/);
  await assert.rejects(agir(c.rotas.parar, { sala: voz('8') }), /Entre em <#7>/);
  await agir(c.rotas.alternar, { sala: voz('7') });
  await ate(() => /Pausada/.test(mensagens[0].tela.embeds[0].toJSON().title));
  await agir(c.rotas.nivel, { sala: voz('7'), valores: ['25'] });
  await ate(() => /25%/.test(JSON.stringify(mensagens[0].tela.embeds[0])));
  assert.equal((await agir(c.rotas.volume, { sala: voz('7') })).components.length, 1);
  assert.match((await agir(c.rotas.fila)).embeds[0].toJSON().description, /1\. \*\*B/);

  await agir(c.rotas.pular, { sala: voz('7') });
  await ate(() => mensagens.length === 2 && mensagens[0].apagada);
  await agir(c.comandos.jukebox, { sala: voz('7') });
  await ate(() => mensagens.length === 3 && mensagens[1].apagada);
  await agir(c.rotas.parar, { sala: voz('7') });
  await ate(() => /acabou/.test(mensagens[2].tela.embeds[0].toJSON().title));
  assert.equal(mensagens[2].tela.components.length, 0);
  assert.equal(calls[0].state.status, 'destroyed');
  const [sug] = await agir(c.sugerir, { texto: 'lofi' });
  assert.ok(sug.name.length <= 100);
});
