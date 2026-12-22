import assert from 'node:assert/strict';
import test from 'node:test';
import { MessageFlags, MessageFlagsBitField, PermissionsBitField } from 'discord.js';
import { createCanvas } from '@napi-rs/canvas';
import { COMANDOS } from '../src/discord/comandos.js';
import { criarGaleria } from '../src/discord/galeria.js';
import { criarInteracoes } from '../src/discord/interacoes.js';
import { seguro } from '../src/discord/telas.js';
import { ANA, BIA, STAFF, montar } from './apoio.js';

const CARGO = '200000000000000001';
const GUILD = '300000000000000001';

async function palco(t, extra = {}) {
  const base = await montar(t);
  const paraStaff = [];
  const tratar = criarInteracoes({
    s: base.s, galeria: criarGaleria(base.s, { buscar: async () => { throw new Error('sem rede'); }, desenhar: async () => Buffer.from('png'), ...extra }),
    config: { guildId: GUILD, staffRoleId: CARGO }, avisarStaff: async (m) => paraStaff.push(conferir(m)), ...extra,
  });
  /** Simula um clique, formulário ou comando e devolve tudo o que o bot respondeu. */
  async function agir(quem, { id, valores, campos, comando, membro, arquivo, etiqueta, publica = false, sub, opcoes = {}, membros, banner = null }) {
    const saidas = [];
    const pessoa = (uid) => ({ id: uid, displayName: { [ANA]: 'Ana', [BIA]: 'Bia' }[uid] ?? 'Staff', user: { bot: false }, joinedAt: new Date('2025-01-01'), displayAvatarURL: () => 'https://cdn.discordapp.com/a.png' });
    const i = {
      customId: id, commandName: comando, values: valores, guildId: GUILD, guild: { ownerId: STAFF }, user: { id: quem }, deferred: false, replied: false,
      member: { ...pessoa(quem), roles: { cache: new Map(quem === STAFF ? [[CARGO, 1]] : []) } }, memberPermissions: new PermissionsBitField(),
      members: new Map((membros ?? []).map((m) => [m, pessoa(m)])), users: new Map(),
      message: id ? { flags: new MessageFlagsBitField(publica ? 0 : MessageFlags.Ephemeral), content: 'original' } : undefined,
      options: { getMember: () => (membro ? pessoa(membro) : null), getUser: () => (membro ? { id: membro } : null), getSubcommand: () => sub, getString: (k) => opcoes[k], getInteger: (k) => opcoes[k] },
      fields: { getTextInputValue: (k) => campos[k] ?? '', getUploadedFiles: (k) => ({ first: () => (k === 'etiqueta' ? etiqueta : arquivo) }) },
      inCachedGuild: () => true, isRepliable: () => true, isChatInputCommand: () => Boolean(comando), isUserContextMenuCommand: () => false,
      isMessageComponent: () => Boolean(id) && !campos && !arquivo, isModalSubmit: () => Boolean(campos || arquivo),
      deferReply: async (o) => { assert.ok(!i.deferred); i.deferred = true; saidas.push({ tipo: 'espera', so_eu: Boolean(o?.flags) }); },
      deferUpdate: async () => { assert.ok(!i.deferred); i.deferred = true; },
      showModal: async (m) => { assert.ok(!i.deferred, 'formulário depois de responder falha no Discord'); i.replied = true; saidas.push({ tipo: 'form', ...m.toJSON() }); },
      reply: async (m) => { assert.ok(!i.deferred); i.replied = true; saidas.push({ tipo: 'reply', ...conferir(m) }); },
      editReply: async (m) => { assert.ok(i.deferred); saidas.push({ tipo: 'edit', ...conferir(m) }); },
      client: { users: { fetch: async () => ({ bannerURL: () => banner }) } },
      followUp: async (m) => { assert.ok(saidas.length || i.message, 'aviso antes da tela ocuparia o lugar dela'); saidas.push({ tipo: 'extra', ...conferir(m) }); },
    };
    await tratar(i);
    return saidas;
  }
  return { ...base, agir, paraStaff };
}

/** Confere os limites do Discord. O toJSON do discord.js valida o resto. */
function conferir(m) {
  assert.ok((m.content ?? '').length <= 2000);
  assert.ok((m.components ?? []).length <= 5, 'no máximo 5 linhas');
  const components = (m.components ?? []).map((c) => c.toJSON());
  const ids = components.flatMap((c) => c.components.map((x) => x.custom_id)).filter(Boolean);
  assert.equal(new Set(ids).size, ids.length, `botões repetidos: ${ids}`);
  assert.ok(ids.every((x) => x.length <= 100));
  return { ...m, components };
}
/** A última resposta, sem contar o aviso de conquista, que vem à parte. */
const ehPremio = (r) => r.content?.startsWith('🏅');
const ultimo = (s) => s.filter((r) => !ehPremio(r)).at(-1);

test('os comandos são válidos e sem nomes repetidos', () => {
  assert.equal(new Set(COMANDOS.map((c) => c.name)).size, 12);
});

test('texto de membro não vira link disfarçado nem marcação', () => {
  assert.doesNotMatch(seguro('[clique](https://mal.com)'), /^\[clique\]\(/);
  assert.match(seguro('<@123> # oi'), /^\\</);
});

test('ver perfil conta a visita, e Mais muda para o dono', async (t) => {
  const { agir, s } = await palco(t);
  const r = await agir(BIA, { comando: 'perfil', membro: ANA });
  assert.equal(ultimo(r).files.length, 1);
  assert.equal((await s.dadosDoDesenho(ANA)).visitas, 1);
  const dela = ultimo(await agir(ANA, { id: `per:mais:${ANA}`, publica: true }));
  const outra = ultimo(await agir(BIA, { id: `per:mais:${ANA}`, publica: true }));
  assert.equal(dela.components[0].components[0].label, 'Editar perfil');
  assert.equal(outra.components[0].components[0].label, 'Escrever recado');
});

test('todas as abas e formulários do editor abrem', async (t) => {
  const { agir } = await palco(t);
  assert.match(ultimo(await agir(ANA, { comando: 'editar' })).content, /seu perfil agora/);
  for (const aba of ['tema', 'fundo', 'cores', 'caixas', 'fontes', 'foto', 'banner', 'piclog', 'textos', 'blocos', 'adesivos']) assert.equal(ultimo(await agir(ANA, { id: 'ed:aba', valores: [aba] })).tipo, 'edit', aba);
  for (const f of ['frases', 'sobre', 'cores', 'corfundo', 'fundo', 'foto', 'banner', 'piclog']) assert.equal(ultimo(await agir(ANA, { id: `ed:form:${f}` })).tipo, 'form', f);
});

test('cada controle do editor muda o rascunho certo', async (t) => {
  const { agir, s } = await palco(t);
  const casos = [
    [{ id: 'ed:tema', valores: ['zine'] }, (p) => p.tema, 'zine'], [{ id: 'ed:banner:nenhum' }, (p) => p.banner.tipo, 'nenhum'], [{ id: 'ed:formato', valores: ['ficha'] }, (p) => p.formato, 'ficha'], [{ id: 'ed:fundo', valores: ['p-listras'] }, (p) => p.fundo.padrao, 'listras'],
    [{ id: 'ed:fundo', valores: ['cor'] }, (p) => p.fundo.tipo, 'cor'], [{ id: 'ed:paleta', valores: ['uva'] }, (p) => p.cores.caixa, '#2a1546'],
    [{ id: 'ed:opacidade', valores: ['0.6'] }, (p) => p.caixa.opacidade, 0.6], [{ id: 'ed:borda', valores: ['dupla-14'] }, (p) => `${p.caixa.borda}${p.caixa.raio}`, 'dupla14'],
    [{ id: 'ed:titulo', valores: ['barra'] }, (p) => p.caixa.titulo, 'barra'], [{ id: 'ed:fontetitulo', valores: ['arcade'] }, (p) => p.fonteTitulo, 'arcade'],
    [{ id: 'ed:fontetexto', valores: ['lora'] }, (p) => p.fonteTexto, 'lora'], [{ id: 'ed:moldura', valores: ['selo'] }, (p) => p.moldura, 'selo'],
    [{ id: 'ed:mostrar:links' }, (p) => p.blocos.find((b) => b.id === 'links').visivel, false], [{ id: 'ed:coluna:sobre' }, (p) => p.blocos.find((b) => b.id === 'sobre').coluna, 2],
    [{ id: 'ed:mover:jogando:-1' }, (p) => p.blocos.findIndex((b) => b.id === 'jogando') < p.blocos.findIndex((b) => b.id === 'ouvindo'), true],
    [{ id: 'ed:adesivo:meio', valores: ['cd'] }, (p) => p.adesivos.find((a) => a.pos === 'meio')?.id, 'cd'], [{ id: 'ed:adesivo:meio', valores: ['nenhum'] }, (p) => p.adesivos.some((a) => a.pos === 'meio'), false],
    [{ id: 'ed:salvarfrases', campos: { nome: 'Nova', humor: 'ok' } }, (p) => p.nome + p.humor, 'Novaok'], [{ id: 'ed:salvarsobre', campos: { sobre: 'a\nb', links: 'X | https://a.co' } }, (p) => p.sobre + p.links[0].rotulo, 'a\nbX'],
    [{ id: 'ed:salvarcores', campos: { texto: '#111', titulo: '#222222', caixa: 'fff', borda: '#000', destaque: '#f00' } }, (p) => p.cores.caixa, '#ffffff'],
    [{ id: 'ed:salvarcorfundo', campos: { cor: '#123456', cor2: '#654321' } }, (p) => p.fundo.cor, '#123456'],
  ];
  for (const [acao, ler, esperado] of casos) {
    const r = ultimo(await agir(ANA, acao));
    assert.equal(r.tipo, 'edit', `${acao.id}: ${r.content}`);
    assert.equal(ler((await s.rascunho(ANA)).perfil), esperado, acao.id);
  }
  assert.match(ultimo(await agir(ANA, { id: 'ed:salvar' })).content, /Publicado/);
  assert.equal((await s.perfil(ANA)).nome, 'Nova');
});

test('erro no formulário avisa sem estragar o rascunho', async (t) => {
  const { agir, s } = await palco(t);
  const r = await agir(ANA, { id: 'ed:salvarcores', campos: { texto: 'azul' } });
  assert.deepEqual([r.length, r[0].tipo], [1, 'extra']);
  assert.match(r[0].content, /não é uma cor/);
  assert.equal((await s.rascunho(ANA)).mudou, false);
});

test('enviar foto: baixa, trata, publica e mostra à staff', async (t) => {
  const png = createCanvas(300, 200).toBuffer('image/png');
  const { agir, paraStaff, s } = await palco(t, { buscar: async () => new Response(png) });
  await agir(ANA, { id: 'ed:enviarfoto', arquivo: { size: png.length, url: 'https://cdn.discordapp.com/x.png' } });
  await agir(ANA, { id: 'ed:salvar' });
  assert.equal(paraStaff.length, 1);
  const remover = paraStaff[0].components[0].components.find((b) => b.label === 'Remover').custom_id;
  assert.match(ultimo(await agir(BIA, { id: remover })).content, /Só a staff/);
  assert.ok((await s.dadosDoDesenho(ANA)).foto);
  await agir(STAFF, { id: remover });
  assert.equal((await s.dadosDoDesenho(ANA)).foto, null);
});

test('recado, denúncia e suspensão do começo ao fim', async (t) => {
  const { agir, paraStaff, s } = await palco(t);
  assert.equal((await agir(BIA, { comando: 'recado', membro: ANA }))[0].custom_id, `rec:enviar:${ANA}`);
  assert.match(ultimo(await agir(BIA, { id: `rec:enviar:${ANA}`, campos: { texto: 'chato' } })).content, /enviado/);
  const lista = ultimo(await agir(ANA, { id: `rec:ver:${ANA}:0`, publica: true }));
  const valor = lista.components[1].components[0].options[0].value;
  const item = ultimo(await agir(ANA, { id: 'rec:item', valores: [valor] }));
  assert.deepEqual(item.components[0].components.map((b) => b.label), ['Apagar', 'Denunciar']);
  await agir(ANA, { id: `den:enviar:recado:${valor.split(':')[0]}`, campos: { motivo: 'ofensa' } });
  const [remover, , suspender] = paraStaff[0].components[0].components.map((b) => b.custom_id);
  for (const id of [remover, suspender]) assert.match(ultimo(await agir(BIA, { id })).content, /Só a staff/);
  assert.match(ultimo(await agir(BIA, { id: suspender, campos: { dias: '7', motivo: 'x' } })).content, /Só a staff/);
  assert.match(ultimo(await agir(BIA, { comando: 'mod', sub: 'registro' })).content, /Só a staff/);
  assert.match(ultimo(await agir(STAFF, { id: suspender, campos: { dias: '9', motivo: 'x' } })).content, /Escolha/);
  await agir(STAFF, { id: suspender, campos: { dias: '7', motivo: 'ofensa' } });
  await agir(STAFF, { id: remover });
  assert.equal((await s.listarRecados(ANA)).total, 0);
  assert.match(ultimo(await agir(BIA, { comando: 'editar' })).content, /sem poder editar/);
  assert.match(ultimo(await agir(STAFF, { comando: 'mod', sub: 'registro' })).content, /ofensa/);
});

test('trocar o ID de um botão não dá poder sobre o que é dos outros', async (t) => {
  const { agir, s } = await palco(t);
  await agir(BIA, { id: `dep:enviar:${ANA}`, campos: { texto: 'legal' } });
  const { id } = await s.proximoPendente(ANA);
  for (const acao of ['aceitar', 'destacar']) assert.equal(ultimo(await agir(BIA, { id: `dep:${acao}:${id}` })).tipo, 'extra', acao);
  assert.equal(ultimo(await agir(STAFF, { id: `dep:apagar:${id}` })).tipo, 'extra');
  assert.equal(ultimo(await agir(ANA, { comando: 'avisos' })).components[0].components[0].label, 'Aceitar');
  await agir(ANA, { id: `dep:aceitar:${id}` });
  assert.equal((await s.listarDepoimentos(ANA)).total, 1);
  for (const estranho of ['ed:constructor', '__proto__:x', 'nada', 'rec:item']) assert.ok(await agir(BIA, { id: estranho, valores: ['abc'] }), estranho);
});

test('top 8, bloqueio e privacidade pelas telas', async (t) => {
  const { agir, s } = await palco(t);
  await agir(ANA, { id: 'top:definir', valores: [BIA], membros: [BIA] });
  assert.equal((await s.listarTop8(ANA)).length, 1);
  await agir(ANA, { id: `blo:por:${BIA}` });
  const p = ultimo(await agir(ANA, { comando: 'privacidade' }));
  assert.equal(p.components[1].components[0].options[0].label, 'Bia');
  await agir(ANA, { id: 'pri:desbloquear', valores: [BIA] });
  assert.equal(await s.estaBloqueado(ANA, BIA), false);
  await agir(ANA, { id: 'pri:alternar:visitantes' });
  assert.match(ultimo(await agir(ANA, { id: 'pri:visitantes' })).content, /Ninguém/);
  assert.equal(ultimo(await agir(ANA, { id: 'pri:baixar' })).files.length, 1);
  assert.match(ultimo(await agir(ANA, { id: 'pri:apagar' })).content, /Não dá para desfazer/);
  await agir(ANA, { id: 'pri:confirmar' });
  assert.equal((await s.listarTop8(ANA)).length, 0);
});

test('textos no limite cabem em todas as telas', async (t) => {
  const { agir, s, relogio } = await palco(t);
  const feio = '*_~`|>#[]()<@'.repeat(50);
  for (let n = 0; n < 6; n++) { relogio.passar(11 * 60_000); await s.enviarRecado(ANA, BIA, feio); }
  await s.enviarDepoimento(ANA, BIA, feio);
  await s.editar(ANA, (p) => ({ ...p, sobre: feio, nome: feio, status: feio }));
  await s.publicar(ANA);
  for (const a of [{ id: `rec:ver:${ANA}:1` }, { id: `per:texto:${ANA}` }, { comando: 'avisos' }]) assert.equal(ultimo(await agir(ANA, a)).tipo, 'edit');
});

test('falha no desenho cai para texto', async (t) => {
  const { agir } = await palco(t, { desenhar: async () => { throw new Error('de propósito'); } });
  const calar = t.mock.method(console, 'error', () => {});
  const r = ultimo(await agir(BIA, { comando: 'perfil', membro: ANA }));
  assert.match(r.content, /vai em texto[\s\S]*Ana/);
  assert.equal(calar.mock.callCount(), 1);
});

test('clubes: só o dono cria, edita e apaga; todo mundo entra', async (t) => {
  const png = createCanvas(300, 200).toBuffer('image/png');
  const { agir, s } = await palco(t, { buscar: async () => new Response(png) });
  const arquivo = { size: png.length, url: 'https://cdn.discordapp.com/x.png' };
  const rotulos = (r) => r.components.flatMap((l) => l.components.map((b) => b.label));
  assert.ok(!rotulos(ultimo(await agir(ANA, { comando: 'clubes' }))).includes('Criar clube'));
  assert.ok(rotulos(ultimo(await agir(STAFF, { comando: 'clubes' }))).includes('Criar clube'));
  assert.equal(ultimo(await agir(STAFF, { id: 'clu:novo' })).tipo, 'form');
  assert.match(ultimo(await agir(ANA, { id: 'clu:criar', campos: { nome: 'Pirata' }, arquivo })).content, /só o dono/);
  const criado = ultimo(await agir(STAFF, { id: 'clu:criar', campos: { nome: 'Vinil' }, arquivo, etiqueta: arquivo }));
  assert.match(criado.content, /Clube criado/);
  const { id } = (await s.listarClubes(ANA)).itens[0];
  for (const acao of [{ id: `clu:editar:${id}` }, { id: `clu:salvar:${id}`, campos: { nome: 'x' } }, { id: `clu:apagar:${id}` }, { id: `clu:confirmar:${id}` }]) {
    assert.match(ultimo(await agir(ANA, acao)).content, /só o dono/, acao.id);
  }
  const aberto = ultimo(await agir(ANA, { id: 'clu:abrir', valores: [String(id)] }));
  assert.deepEqual([aberto.files.length, rotulos(aberto)], [2, ['Entrar no clube', 'Ver todos']]);
  assert.ok(rotulos(ultimo(await agir(ANA, { id: `clu:entrar:${id}` }))).includes('Sair do clube'));
  assert.match(ultimo(await agir(BIA, { id: `clu:de:${ANA}`, publica: true })).content, /Vinil\*\* · 1 participando[\s\S]*Ana/);
  assert.match(ultimo(await agir(ANA, { id: `clu:de:${BIA}`, publica: true })).content, /Bia\*\* ainda não/);
  assert.match(ultimo(await agir(BIA, { id: `per:texto:${ANA}`, publica: true })).content, /Clube:\*\* Vinil/);
  assert.equal(ultimo(await agir(STAFF, { id: `clu:editar:${id}` })).tipo, 'form');
  assert.match(ultimo(await agir(STAFF, { id: `clu:salvar:${id}`, campos: { nome: 'Vinil 2' } })).content, /atualizado/);
  assert.ok((await s.lerClube(id)).etiqueta, 'editar sem enviar etiqueta mantém a antiga');
  assert.match(ultimo(await agir(STAFF, { id: `clu:apagar:${id}` })).content, /perfil de 1 pessoa\b/);
  assert.equal(ultimo(await agir(STAFF, { id: `clu:confirmar:${id}` })).files.length, 0);
  assert.equal((await s.listarClubes(ANA)).total, 0);
});

test('piclog: enviar, mudar só a legenda e tirar', async (t) => {
  const png = createCanvas(300, 200).toBuffer('image/png');
  const { agir, s, paraStaff } = await palco(t, { buscar: async () => new Response(png) });
  assert.match(ultimo(await agir(ANA, { id: 'ed:enviarpiclog', campos: { legenda: 'x' } })).content, /Envie uma imagem/);
  await agir(ANA, { id: 'ed:mostrar:piclog' });
  await agir(ANA, { id: 'ed:enviarpiclog', campos: { legenda: 'praia' }, arquivo: { size: png.length, url: 'https://cdn.discordapp.com/x.png' } });
  await agir(ANA, { id: 'ed:salvar' });
  const { piclog } = await s.perfil(ANA);
  assert.ok((await s.dadosDoDesenho(ANA)).piclog);
  assert.equal(paraStaff.length, 1, 'a staff vê a imagem');
  assert.match(ultimo(await agir(BIA, { id: `per:texto:${ANA}`, publica: true })).content, /Piclog:\*\* praia/);
  await agir(ANA, { id: 'ed:enviarpiclog', campos: { legenda: 'serra' } });
  await agir(ANA, { id: 'ed:salvar' });
  assert.deepEqual([(await s.perfil(ANA)).piclog, (await s.perfil(ANA)).legenda, paraStaff.length], [piclog, 'serra', 1]);
  await agir(ANA, { id: 'ed:tirarpiclog' });
  await agir(ANA, { id: 'ed:salvar' });
  assert.equal((await s.dadosDoDesenho(ANA)).piclog, null);
});

test('banner: usa o do Discord, aceita outro e pode ficar sem', async (t) => {
  const png = createCanvas(600, 240).toBuffer('image/png');
  const pedidos = [];
  const { agir, s } = await palco(t, { buscar: async (u) => { pedidos.push(String(u)); return new Response(png); }, desenhar: async (d) => Buffer.from(d.banner ? 'com' : 'sem') });
  const ver = async () => ultimo(await agir(BIA, { comando: 'perfil', membro: ANA, banner: 'https://cdn.discordapp.com/banners/1/a.webp' })).files[0].attachment.toString();
  assert.equal(await ver(), 'com');
  assert.ok(pedidos.some((u) => u.includes('/banners/')));
  await agir(ANA, { id: 'ed:banner:nenhum' });
  await agir(ANA, { id: 'ed:salvar' });
  assert.equal(await ver(), 'sem');
  await agir(ANA, { id: 'ed:enviarbanner', arquivo: { size: png.length, url: 'https://cdn.discordapp.com/x.png' } });
  await agir(ANA, { id: 'ed:salvar' });
  const d = await s.dadosDoDesenho(ANA);
  assert.deepEqual([d.perfil.banner.tipo, Boolean(d.banner), d.bannerUrl], ['imagem', true, null]);
});

test('conquista nova avisa uma vez, dá pacote e pode ser destacada', async (t) => {
  const { agir, s } = await palco(t);
  await agir(ANA, { id: 'ed:tema', valores: ['zine'] });
  const r = await agir(ANA, { id: 'ed:salvar' });
  assert.equal(r.filter(ehPremio).length, 1);
  assert.match(r.find(ehPremio).content, /Cara nova/);
  assert.equal((await agir(ANA, { comando: 'conquistas' })).filter(ehPremio).length, 0);
  await agir(ANA, { id: 'con:destacar', valores: ['caranova'] });
  assert.deepEqual((await s.dadosDoDesenho(ANA)).conquistas, ['caranova']);
  assert.equal(ultimo(await agir(ANA, { id: 'con:destacar', valores: ['albumcheio'] })).tipo, 'extra');
  const dela = ultimo(await agir(BIA, { id: `con:ver:${ANA}`, publica: true }));
  assert.deepEqual([dela.components.length, /Faltam/.test(dela.content)], [0, false]);
});

test('álbum: abre pacote, mostra o dos outros e libera o adesivo', async (t) => {
  const { agir, s, bd } = await palco(t);
  const meu = ultimo(await agir(ANA, { comando: 'album' }));
  assert.match(meu.content, /0 de 24/);
  assert.equal(ultimo(await agir(ANA, { id: 'ed:adesivo:meio', valores: ['gato'] })).content, 'Você ainda não tem essa figurinha.');
  assert.match(ultimo(await agir(ANA, { id: 'alb:abrir' })).content, /Você tirou/);
  await bd.q("insert into figurinhas values ($1, 'gato', 1, now()) on conflict do nothing", [ANA]);
  const aba = ultimo(await agir(ANA, { id: 'ed:aba', valores: ['adesivos'] }));
  assert.ok(aba.components[2].components[0].options.some((o) => o.value === 'gato'));
  await agir(ANA, { id: 'ed:adesivo:meio', valores: ['gato'] });
  assert.equal((await s.rascunho(ANA)).perfil.adesivos.find((a) => a.pos === 'meio').id, 'gato');
  const outro = ultimo(await agir(BIA, { id: `alb:ver:${ANA}:achados`, publica: true }));
  assert.equal(outro.components.length, 1, 'quem visita não abre pacotes');
  assert.equal(ultimo(await agir(BIA, { id: `alb:ver:${ANA}:constructor` })).tipo, 'extra');
  await bd.q("insert into figurinhas select $1, x, 9, now() from unnest($2::text[]) x on conflict (membro, id) do update set quantidade = 9", [ANA, ['disquete', 'cassete', 'cursor', 'celular', 'tv', 'cd', 'controle', 'modem', 'raio', 'boton', 'fone', 'spray', 'skate', 'caveira', 'vinil', 'guitarra', 'estrela', 'coracao', 'flor', 'dado', 'cogumelo', 'lua', 'gato', 'fantasma']]);
  assert.equal(ultimo(await agir(ANA, { id: 'ed:aba', valores: ['adesivos'] })).components[2].components[0].options.length, 25, 'cabe no limite do Discord com o álbum cheio');
});
