import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';
import { loadImage } from '@napi-rs/canvas';
import { ChannelType, PermissionFlagsBits, PermissionsBitField } from 'discord.js';
import { TEXTO_PADRAO, montarTexto } from '../src/boasvindas.js';
import { criarStaff, leConteudo, lerPonto } from '../src/discord/staff.js';
import { desenharBoasVindas } from '../src/render/boasvindas.js';
import { usarFonteDoTitulo } from '../src/render/fontes.js';
import { ANA, BIA, STAFF, montar } from './apoio.js';

const GUILD = '300000000000000001';
const CARGO = '200000000000000001';

async function palco(t, { pode = PermissionsBitField.All } = {}) {
  const { s } = await montar(t);
  let hora = 1e9;
  const canal = { id: '77', type: ChannelType.GuildText, enviadas: [], permissionsFor: () => new PermissionsBitField(pode), send: async (m) => { canal.enviadas.push(m); return { id: '1' }; } };
  const guild = { id: GUILD, name: 'Project Club™', memberCount: 57, rulesChannelId: '88', ownerId: STAFF, members: { me: 'eu' }, channels: { fetch: async (id) => (id === canal.id ? canal : null) } };
  const pessoa = (id, extra = {}) => ({ id, guild, user: { bot: false }, displayName: `Nome ${id.at(-1)}`, displayAvatarURL: () => 'https://cdn.discordapp.com/a.png',
    roles: { cache: new Map(id === STAFF ? [[CARGO, 1]] : []) }, permissions: new PermissionsBitField(), ...extra });
  Object.assign(guild.channels, { cache: new Map([[canal.id, canal], ['78', { id: '78', type: ChannelType.GuildVoice }]]) });
  guild.roles = { cache: new Map([['200000000000000050', { id: '200000000000000050', name: '(★★)' }]]) };
  const nomes = [];
  const staff = criarStaff({ s, config: { guildId: GUILD, staffRoleId: CARGO }, agora: () => hora, galeria: { boasVindas: async ({ nome }) => { nomes.push(nome); return Buffer.from('img'); } } });
  const respostas = [];
  const telas = [];
  const falar = (quem, content, marcados = []) => staff.mensagem({ guildId: GUILD, guild, channel: canal, content, author: { id: quem, bot: false }, member: pessoa(quem), mentions: { members: new Map(marcados.map((m) => [m.id, m])) }, reply: async (m) => { respostas.push(m.content); telas.push(m); return { edit: async (x) => { respostas.push(x.content); } }; } });
  return { s, staff, canal, guild, pessoa, nomes, respostas, telas, falar, passar: (ms) => { hora += ms; } };
}
const textoDe = (m) => m.components[0].toJSON().components.filter((c) => c.type === 10).map((c) => c.content).join('\n');

test('só reconhece comando no começo da mensagem', () => {
  assert.deepEqual(lerPonto('.boasvindas ligar'), { nome: 'boasvindas', resto: 'ligar', bruto: 'ligar' });
  assert.deepEqual(lerPonto('<@123> .Boas-Vindas  <@9>'), { nome: 'boasvindas', resto: '<@9>', bruto: '<@9>' });
  for (const x of ['', '.', '...', 'oi .painel', '. painel', '.5 real', 'site.com']) assert.equal(lerPonto(x), null, x);
});

test('pergunta ao Discord antes de pedir para ler mensagens', async () => {
  const com = (flags) => leConteudo('x', { rest: { get: async () => ({ flags }) } });
  assert.deepEqual([await com(1 << 18), await com(1 << 19), await com(1 << 15), await com(undefined)], [true, true, false, false]);
  assert.equal(await leConteudo('x', { rest: { get: async () => { throw new Error('fora do ar'); } } }), false);
});

test('comandos com ponto: a staff usa, os outros são ignorados', async (t) => {
  const { s, falar, canal, respostas, nomes, pessoa } = await palco(t);
  for (const x of ['.painel', '.boasvindas', '.boasvindas ligar']) await falar(ANA, x);
  await falar(STAFF, '.constructor'); await falar(STAFF, '.naoexiste');
  assert.deepEqual([canal.enviadas.length, respostas.length], [0, 0]);
  await falar(STAFF, '.painel');
  assert.match(textoDe(canal.enviadas[0]), /Painel da staff[\s\S]*desligadas/);
  assert.equal('attachments' in canal.enviadas[0], false);
  await falar(STAFF, '.boasvindas');
  await falar(STAFF, '<@1> .boas-vindas <@2>', [pessoa('1', { user: { bot: true } }), pessoa(BIA)]);
  assert.deepEqual(nomes, ['Nome 9', 'Nome 2']);
  assert.deepEqual(canal.enviadas[2].allowedMentions, { parse: [], users: [BIA] });
  assert.match(textoDe(canal.enviadas[2]), new RegExp(`Project Club™.*<@${BIA}>[\\s\\S]*nº 57`));
  await falar(STAFF, '.boasvindas fulano');
  assert.match(respostas.at(-1), /Use/);
  await falar(STAFF, '.boasvindas ligar');
  assert.equal((await s.lerBoasVindas()).canal, canal.id);
  await falar(STAFF, '.boasvindas desligar');
  assert.equal((await s.lerBoasVindas()).canal, null);
});

test('quem entra é recebido uma vez, só com as boas-vindas ligadas', async (t) => {
  const { s, staff, canal, pessoa, passar, guild } = await palco(t);
  assert.equal(await staff.receber(pessoa(ANA)), false);
  await s.definirCanalDasBoasVindas(STAFF, canal.id);
  await s.definirTextoDasBoasVindas(STAFF, 'Oi {pessoa}! Leia {regras} {outra}');
  assert.deepEqual(await s.lerBoasVindas(), { canal: canal.id, texto: 'Oi {pessoa}! Leia {regras} {outra}' });
  assert.equal(await staff.receber(pessoa(ANA, { user: { bot: true } })), false);
  assert.equal(await staff.receber(pessoa(ANA)), true);
  assert.equal(textoDe(canal.enviadas[0]), `Oi <@${ANA}>! Leia <#88> {outra}`);
  assert.equal(await staff.receber(pessoa(ANA)), false, 'sair e voltar não repete');
  passar(601_000);
  assert.equal(await staff.receber(pessoa(ANA)), true);
  guild.channels.fetch = async () => null;
  await assert.rejects(staff.receber(pessoa(BIA)), /apagado/);
  await s.definirTextoDasBoasVindas(STAFF, '  ');
  assert.equal((await s.lerBoasVindas()).texto, null);
  assert.equal(montarTexto(null, {}).includes('{'), false);
  assert.ok(TEXTO_PADRAO.includes('{pessoa}'));
});

test('sem permissão no canal, diz o que falta e não liga', async (t) => {
  const { s, falar, respostas } = await palco(t, { pode: [PermissionFlagsBits.ViewChannel] });
  await falar(STAFF, '.boasvindas ligar');
  assert.match(respostas[0], /Enviar mensagens, Anexar arquivos/);
  assert.equal((await s.lerBoasVindas()).canal, null);
});

test('o cartão sai com nome comprido, sem foto e com fonte trocada; arquivo ruim é recusado', async () => {
  const tamanho = async (x) => { const { width, height } = await loadImage(await desenharBoasVindas(x)); return [width, height]; };
  for (const nome of ['', 'W'.repeat(32), '👩‍👩‍👧 نص']) assert.deepEqual(await tamanho({ nome, avatar: null }), [1613, 862]);
  assert.deepEqual(await tamanho({ nome: 'Ana', avatar: Buffer.from('nada') }), [1613, 862]);
  assert.equal(usarFonteDoTitulo(Buffer.from('isto não é uma fonte')), false);
  const pasta = createRequire(import.meta.url).resolve('@fontsource/pacifico/package.json').replace('package.json', 'files/');
  assert.equal(usarFonteDoTitulo(readFileSync(`${pasta}pacifico-latin-400-normal.woff2`)), true);
  assert.deepEqual(await tamanho({ nome: 'Ana', avatar: null }), [1613, 862]);
});

test('os comandos do "/" funcionam com ponto, com as mesmas opções', async (t) => {
  const { staff, falar, respostas, telas, canal } = await palco(t);
  const feitos = [];
  const barra = (nome) => async (i) => {
    await i.deferReply();
    const o = i.options;
    feitos.push([nome, o.getSubcommand(), o.getChannel('canal')?.id, o.getRole('cargo')?.name, o.getInteger('nivel') ?? o.getInteger('dias'), o.getUser('membro')?.id, o.getString('motivo'), i.user.id]);
    await i.editReply({ content: 'começou' }); await i.editReply({ content: 'acabou' });
  };
  staff.usarBarras(Object.fromEntries(['suporte', 'clubnet', 'entrada', 'estrelas', 'mod'].map((n) => [n, barra(n)])));
  const _ = undefined;
  const casos = [
    ['.suporte ligar', ['suporte', 'ligar', _, _, null, _, null]], ['.suporte ligar <#77>', ['suporte', 'ligar', '77', _, null, _, null]], ['.suporte desligar', ['suporte', 'desligar', _, _, null, _, null]],
    ['.clubnet ligar', ['clubnet', 'ligar', canal.id, _, null, _, null]], ['.ClubNet agora', ['clubnet', 'agora', _, _, null, _, null]],
    ['.entrada conferir', ['entrada', 'conferir', _, _, null, _, null]], ['.estrelas lista', ['estrelas', 'lista', _, _, null, _, null]],
    ['.estrelas nível (★★) 12', ['estrelas', 'nivel', _, '(★★)', 12, _, null]], ['.estrelas nivel <@&200000000000000050> 9', ['estrelas', 'nivel', _, '(★★)', 9, _, null]],
    [`.suspender <@${ANA}> 7 Ofendeu Alguém`, ['mod', 'suspender', _, _, 7, ANA, 'Ofendeu Alguém']], [`.suspender ${ANA} 0 dias spam`, ['mod', 'suspender', _, _, 0, ANA, 'spam']],
    [`.liberar <@${ANA}> Pediu desculpas`, ['mod', 'liberar', _, _, null, ANA, 'Pediu desculpas']],
  ];
  for (const [frase, esperado] of casos) { await falar(STAFF, frase); assert.deepEqual(feitos.pop(), [...esperado, STAFF], frase); assert.deepEqual(respostas.splice(0), ['começou', 'acabou']); }
  for (const frase of ['.suporte', '.clubnet voar', '.entrada', '.estrelas nivel (★★)', '.estrelas nivel fulano 3', `.suspender <@${ANA}>`, '.liberar fulano', '.clubnet ligar <#78>', '.jornal apagar']) {
    await falar(STAFF, frase);
    assert.match(respostas.pop(), /Use `|canal de texto/, frase);
  }
  await falar(ANA, '.suporte ligar'); await falar(ANA, '.jornal');
  assert.deepEqual([feitos.length, respostas.length], [0, 0]);
  const botao = async (frase) => { await falar(STAFF, frase); return telas.at(-1).components[0].toJSON().components[0].custom_id; };
  assert.deepEqual([await botao('.jornal'), await botao('.jornal corrigir 3'), await botao('.suporte lista'), await botao('.palavras'), await botao('.registro'), await botao('.entrada ligar')],
    ['jor:criar', 'jor:corrigir:3', 'sta:atendimentos', 'sta:palavras', 'sta:registro', 'sta:entrar']);
});
