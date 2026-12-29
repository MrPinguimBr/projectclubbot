import assert from 'node:assert/strict';
import test from 'node:test';
import { ChannelType, MessageFlags, MessageFlagsBitField, PermissionsBitField } from 'discord.js';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { COMANDOS } from '../src/discord/comandos.js';
import { ErroUsuario } from '../src/erros.js';
import { criarGaleria } from '../src/discord/galeria.js';
import { criarInteracoes } from '../src/discord/interacoes.js';
import { criarSuporte } from '../src/discord/suporte.js';
import { seguro } from '../src/discord/telas.js';
import { ANA, BIA, STAFF, montar } from './apoio.js';

const CARGO = '200000000000000001';
const GUILD = '300000000000000001';

async function palco(t, extra = {}) {
  const base = await montar(t);
  const paraStaff = [];
  if (extra.discord) extra = { ...extra, suporte: criarSuporte({ s: base.s, acharCanal: extra.discord.acharCanal, avisarStaff: async (m) => paraStaff.push(conferir(m)) }) };
  const tratar = criarInteracoes({ suspense: 0,
    s: base.s, galeria: criarGaleria(base.s, { buscar: async () => { throw new Error('sem rede'); }, desenhar: async () => createCanvas(16, 9).toBuffer('image/png'), ...extra }),
    config: { guildId: GUILD, staffRoleId: CARGO }, avisarStaff: async (m) => paraStaff.push(conferir(m)), ...extra,
  });
  /** Simula um clique, formulário ou comando e devolve tudo o que o bot respondeu. */
  async function agir(quem, { id, valores, campos, comando, membro, arquivo, publica = false, sub, opcoes = {}, membros, banner = null }) {
    const saidas = [];
    const pessoa = (uid) => ({ id: uid, guild: extra.discord?.servidor, displayName: { [ANA]: 'Ana', [BIA]: 'Bia' }[uid] ?? 'Staff', user: { bot: false }, joinedAt: new Date('2025-01-01'), displayAvatarURL: () => 'https://cdn.discordapp.com/a.png' });
    // As telas de clubes, da loja e dos minigames são V2; o perfil, que abre um clube, não.
    const telaV2 = !publica && /^(clu|loj|jog|mis|bau|jor|sta):/.test(id ?? '');
    const i = {
      customId: id, commandName: comando, values: valores, guildId: GUILD, guild: { ownerId: STAFF, ...extra.discord?.servidor }, user: { id: quem }, deferred: false, replied: false, channel: extra.discord?.canais?.[0],
      member: { ...pessoa(quem), roles: { cache: new Map(quem === STAFF ? [[CARGO, 1]] : []) } }, memberPermissions: new PermissionsBitField(),
      members: new Map((membros ?? []).map((m) => [m, pessoa(m)])), users: new Map(),
      message: id ? { flags: new MessageFlagsBitField((publica ? 0 : MessageFlags.Ephemeral) | (telaV2 ? MessageFlags.IsComponentsV2 : 0)), content: 'original' } : undefined,
      options: { getMember: () => (membro ? pessoa(membro) : null), getUser: () => (membro ? { id: membro } : null), getSubcommand: () => sub, getString: (k) => opcoes[k], getInteger: (k) => opcoes[k], getChannel: (k) => opcoes[k] },
      fields: { getTextInputValue: (k) => campos[k] ?? '', getStringSelectValues: (k) => [campos[k]], getUploadedFiles: () => ({ first: () => arquivo }) },
      inCachedGuild: () => true, isRepliable: () => true, isChatInputCommand: () => Boolean(comando), isUserContextMenuCommand: () => false,
      isMessageComponent: () => Boolean(id) && !campos && !arquivo, isModalSubmit: () => Boolean(campos || arquivo),
      deferReply: async (o) => { assert.ok(!i.deferred); i.deferred = i.nova = true; saidas.push({ tipo: 'espera', so_eu: Boolean(o?.flags) }); },
      deferUpdate: async () => { assert.ok(!i.deferred); i.deferred = true; },
      showModal: async (m) => { assert.ok(!i.deferred, 'formulário depois de responder falha no Discord'); i.replied = true; saidas.push({ tipo: 'form', ...m.toJSON() }); },
      reply: async (m) => { assert.ok(!i.deferred); i.replied = true; saidas.push({ tipo: 'reply', ...conferir(m) }); },
      editReply: async (m) => {
        assert.ok(i.deferred);
        if (telaV2 && !i.nova) assert.ok(ehV2(m), 'uma mensagem V2 não volta a ser comum');
        saidas.push({ tipo: 'edit', ...conferir(m) }); },
      client: { users: { fetch: async () => ({ bannerURL: () => banner }) } },
      followUp: async (m) => { assert.ok(saidas.length || i.message, 'aviso antes da tela ocuparia o lugar dela'); saidas.push({ tipo: 'extra', ...conferir(m) }); },
    };
    await tratar(i);
    return saidas;
  }
  return { ...base, agir, paraStaff };
}

/** Confere os limites do Discord. O toJSON do discord.js valida o resto. */
const ehV2 = (m) => Boolean(m.flags & MessageFlags.IsComponentsV2);
const todos = (cs) => cs.flatMap((c) => [c, ...todos(c.components ?? [])]);
function conferir(m) {
  assert.ok((m.content ?? '').length <= 2000);
  assert.ok((m.components ?? []).length <= 5, 'no máximo 5 linhas');
  const components = (m.components ?? []).map((c) => c.toJSON());
  const pecas = todos(components);
  if (ehV2(m)) {
    assert.ok(m.content === undefined && m.embeds === undefined, 'V2 não aceita content nem embeds');
    assert.ok(pecas.length <= 40);
    const textos = pecas.filter((c) => c.type === 10).map((c) => c.content);
    assert.ok(textos.every(Boolean) && textos.join('').length <= 4000);
    const usados = pecas.flatMap((c) => c.items ?? []).map((x) => x.media.url.replace('attachment://', ''));
    assert.deepEqual(usados, m.files.map((f) => f.name), 'todo arquivo aparece, e toda imagem existe');
    m = { ...m, texto: textos.join('\n'), alt: pecas.flatMap((c) => c.items ?? []).map((x) => x.description).join('\n') };
  }
  const ids = pecas.map((x) => x.custom_id).filter(Boolean);
  assert.equal(new Set(ids).size, ids.length, `botões repetidos: ${ids}`);
  assert.ok(ids.every((x) => x.length <= 100));
  return { ...m, components };
}
/** A última resposta, sem contar o aviso de conquista, que vem à parte. */
const ehPremio = (r) => r.content?.startsWith('🏅');
const ultimo = (s) => s.filter((r) => !ehPremio(r)).at(-1);

test('os comandos são válidos e sem nomes repetidos', () => {
  assert.equal(new Set(COMANDOS.map((c) => c.name)).size, 23);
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
  for (const aba of ['tema', 'imagens', 'piclog', 'textos', 'amigos', 'blocos']) assert.equal(ultimo(await agir(ANA, { id: 'ed:aba', valores: [aba] })).tipo, 'edit', aba);
  for (const f of ['frases', 'sobre', 'piclog', 'retrato', 'faixa', 'papel']) assert.equal(ultimo(await agir(ANA, { id: `ed:form:${f}` })).tipo, 'form', f);
});

test('cada controle do editor muda o rascunho certo', async (t) => {
  const { agir, s } = await palco(t);
  const casos = [
    [{ id: 'ed:tema', valores: ['zine'] }, (p) => p.tema, 'zine'],
    [{ id: 'ed:mostrar:piclog' }, (p) => p.blocos.find((b) => b.id === 'piclog').visivel, false], [{ id: 'ed:coluna:sobre' }, (p) => p.blocos.find((b) => b.id === 'sobre').coluna, 2],
    [{ id: 'ed:mover:top8:-1' }, (p) => p.blocos.findIndex((b) => b.id === 'conquistas') > p.blocos.findIndex((b) => b.id === 'top8'), true],
    [{ id: 'ed:salvarfrases', campos: { nome: 'Nova', humor: 'ok' } }, (p) => p.nome + p.humor, 'Novaok'], [{ id: 'ed:salvarsobre', campos: { sobre: 'a\nb' } }, (p) => p.sobre, 'a\nb'],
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
  const r = await agir(ANA, { id: 'ed:enviarpiclog', campos: { legenda: 'x' } });
  assert.deepEqual([r.length, r[0].tipo], [1, 'extra']);
  assert.match(r[0].content, /Envie uma imagem/);
  assert.equal((await s.rascunho(ANA)).mudou, false);
});

test('enviar imagem: baixa, trata, publica e mostra à staff', async (t) => {
  const png = createCanvas(300, 200).toBuffer('image/png');
  const { agir, paraStaff, s } = await palco(t, { buscar: async () => new Response(png) });
  await agir(ANA, { id: 'ed:enviarpiclog', campos: { legenda: '' }, arquivo: { size: png.length, url: 'https://cdn.discordapp.com/x.png' } });
  await agir(ANA, { id: 'ed:salvar' });
  assert.equal(paraStaff.length, 1);
  const remover = paraStaff[0].components[0].components.find((b) => b.label === 'Remover').custom_id;
  assert.match(ultimo(await agir(BIA, { id: remover })).content, /Só a staff/);
  assert.ok((await s.dadosDoDesenho(ANA)).piclog);
  await agir(STAFF, { id: remover });
  assert.equal((await s.dadosDoDesenho(ANA)).piclog, null);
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
  for (const acao of ['aceitar']) assert.equal(ultimo(await agir(BIA, { id: `dep:${acao}:${id}` })).tipo, 'extra', acao);
  assert.equal(ultimo(await agir(STAFF, { id: `dep:apagar:${id}` })).tipo, 'extra');
  assert.equal(ultimo(await agir(ANA, { comando: 'avisos' })).components[0].components[0].label, 'Aceitar');
  await agir(ANA, { id: `dep:aceitar:${id}` });
  assert.equal((await s.listarDepoimentos(ANA)).total, 1);
  for (const estranho of ['ed:constructor', '__proto__:x', 'nada', 'rec:item']) assert.ok(await agir(BIA, { id: estranho, valores: ['abc'] }), estranho);
});

test('top 8, bloqueio e privacidade pelas telas', async (t) => {
  const { agir, s } = await palco(t);
  const amigos = ultimo(await agir(ANA, { id: 'top:definir', valores: [BIA], membros: [BIA] }));
  assert.match(amigos.content, /mudam na hora/);
  assert.deepEqual(todos(amigos.components).find((c) => c.custom_id === 'top:definir').default_values.map((x) => x.id), [BIA]);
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
  const rotulos = (r) => todos(r.components).map((b) => b.label).filter(Boolean);
  assert.ok(!rotulos(ultimo(await agir(ANA, { comando: 'clubes' }))).includes('Criar clube'));
  assert.ok(rotulos(ultimo(await agir(STAFF, { comando: 'clubes' }))).includes('Criar clube'));
  assert.equal(ultimo(await agir(STAFF, { id: 'clu:novo' })).tipo, 'form');
  assert.match(ultimo(await agir(ANA, { id: 'clu:criar', campos: { nome: 'Pirata' }, arquivo })).content, /só o dono/);
  const criado = ultimo(await agir(STAFF, { id: 'clu:criar', campos: { nome: 'Vinil' }, arquivo }));
  assert.match(criado.texto, /Clube criado/);
  const { id } = (await s.listarClubes(ANA)).itens[0];
  for (const acao of [{ id: `clu:editar:${id}` }, { id: `clu:salvar:${id}`, campos: { nome: 'x' } }, { id: `clu:apagar:${id}` }, { id: `clu:confirmar:${id}` }]) {
    assert.match(ultimo(await agir(ANA, acao)).content, /só o dono/, acao.id);
  }
  const aberto = ultimo(await agir(ANA, { id: 'clu:abrir', valores: [String(id)] }));
  assert.deepEqual([aberto.files.length, rotulos(aberto)], [1, ['Entrar no clube', 'Ver todos']]);
  assert.ok(rotulos(ultimo(await agir(ANA, { id: `clu:entrar:${id}` }))).includes('Sair do clube'));
  assert.match(ultimo(await agir(BIA, { id: `clu:de:${ANA}`, publica: true })).alt, /Vinil, 1 pessoa: Ana/);
  assert.match(ultimo(await agir(ANA, { id: `clu:de:${BIA}`, publica: true })).texto, /Bia\*\* ainda não/);
  assert.match(ultimo(await agir(BIA, { id: `per:texto:${ANA}`, publica: true })).content, /Clube:\*\* Vinil/);
  assert.equal(ultimo(await agir(STAFF, { id: `clu:editar:${id}` })).tipo, 'form');
  assert.match(ultimo(await agir(STAFF, { id: `clu:salvar:${id}`, campos: { nome: 'Vinil 2' } })).texto, /atualizado/);
  assert.ok((await s.lerClube(id)).foto.length > 50, 'editar sem enviar imagem mantém a antiga');
  assert.match(ultimo(await agir(STAFF, { id: `clu:apagar:${id}` })).texto, /perfil de 1 pessoa\b/);
  assert.match(ultimo(await agir(STAFF, { id: `clu:confirmar:${id}` })).alt, /Nenhum clube/);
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

test('banner: sem um próprio, é o do Discord', async (t) => {
  const png = createCanvas(600, 240).toBuffer('image/png');
  const pedidos = [];
  const { agir, s } = await palco(t, { buscar: async (u) => { pedidos.push(String(u)); return new Response(png); }, desenhar: async (d) => Buffer.from(d.banner ? 'com' : 'sem') });
  const ver = async () => ultimo(await agir(BIA, { comando: 'perfil', membro: ANA, banner: 'https://cdn.discordapp.com/banners/1/a.webp' })).files[0].attachment.toString();
  assert.equal(await ver(), 'com');
  assert.ok(pedidos.some((u) => u.includes('/banners/')));
  assert.match(ultimo(await agir(ANA, { id: 'ed:banner:nenhum' })).content, /versão antiga/);
  assert.match((await s.dadosDoDesenho(ANA)).bannerUrl, /banners/);
});

test('conquista nova avisa uma vez e pode ser destacada', async (t) => {
  const { agir, s } = await palco(t);
  await agir(ANA, { id: 'ed:tema', valores: ['zine'] });
  const r = await agir(ANA, { id: 'ed:salvar' });
  assert.equal(r.filter(ehPremio).length, 1);
  assert.match(r.find(ehPremio).content, /Cara nova/);
  assert.equal((await agir(ANA, { comando: 'conquistas' })).filter(ehPremio).length, 0);
  await agir(ANA, { id: 'con:destacar', valores: ['caranova'] });
  assert.deepEqual((await s.dadosDoDesenho(ANA)).conquistas, ['caranova']);
  assert.equal(ultimo(await agir(ANA, { id: 'con:destacar', valores: ['famoso'] })).tipo, 'extra');
  const dela = ultimo(await agir(BIA, { id: `con:ver:${ANA}`, publica: true }));
  assert.deepEqual([dela.components.length, /Faltam/.test(dela.content)], [0, false]);
});

test('peças do tema não mudam sozinhas, nem por botões de telas antigas', async (t) => {
  const { agir, s, bd } = await palco(t);
  for (const acao of [{ id: 'ed:fundo', valores: ['cor'] }, { id: 'ed:moldura', valores: ['selo'] }, { id: 'ed:fontetitulo', valores: ['arcade'] }, { id: 'ed:form:cores' }, { id: 'ed:aba', valores: ['adesivos'] }, { id: 'ed:form:foto' }, { id: 'ed:form:banner' }, { id: 'ed:enviarbanner', campos: {} }, { id: 'ed:adesivo:meio', valores: ['cd'] }, { id: 'alb:abrir' }, { id: 'ed:enviarfoto', campos: {} }, { id: 'ed:salvarcores', campos: { texto: '#fff' } }]) {
    assert.match((await agir(ANA, acao))[0].content, /versão antiga|saiu do editor/, acao.id);
  }
  await agir(ANA, { id: 'ed:tema', valores: ['zine'] });
  await agir(ANA, { id: 'ed:salvar' });
  // Perfil personalizado antes desta versão, com peças soltas guardadas no banco.
  await bd.q(`update perfis set publicado = publicado || '{"moldura":"selo","fonteTexto":"arcade","formato":"ficha","fundo":{"tipo":"cor","cor":"#000000"}}'::jsonb`);
  const p = await s.perfil(ANA);
  assert.deepEqual([p.tema, p.moldura, p.fonteTexto, p.formato, p.fundo.padrao], ['zine', 'fita', 'maquina', 'classico', 'xadrez']);
});

test('clubnet: só a staff liga, e o primeiro sai na hora', async (t) => {
  const feito = [];
  let falha = null;
  const { agir, s } = await palco(t, { projectNet: { faltaNoCanal: (c) => c.falta ?? [], enviar: async (id) => { if (falha) throw falha; feito.push(id); } } });
  const canal = { id: '500000000000000009' };
  assert.match(ultimo(await agir(ANA, { comando: 'clubnet', sub: 'ligar', opcoes: { canal } })).content, /Só a staff/);
  assert.match(ultimo(await agir(STAFF, { comando: 'clubnet', sub: 'agora' })).content, /desligado/);
  assert.match(ultimo(await agir(STAFF, { comando: 'clubnet', sub: 'ligar', opcoes: { canal: { ...canal, falta: ['Inserir links'] } } })).content, /Inserir links/);
  assert.equal((await s.lerProjectNet()).canal, null);
  assert.match(ultimo(await agir(STAFF, { comando: 'clubnet', sub: 'ligar', opcoes: { canal } })).content, /ligado em/);
  await agir(STAFF, { comando: 'clubnet', sub: 'agora' });
  assert.deepEqual(feito, [canal.id, canal.id]);
  falha = new ErroUsuario('Não encontrei o canal.');
  assert.match(ultimo(await agir(STAFF, { comando: 'clubnet', sub: 'ligar', opcoes: { canal } })).content, /ligado em[^]*ainda não saiu/);
  assert.match(ultimo(await agir(STAFF, { comando: 'clubnet', sub: 'desligar' })).content, /desligado/);
});

test('nível no perfil, ranking e desligar o XP pela privacidade', async (t) => {
  const { agir, s } = await palco(t);
  assert.match(ultimo(await agir(ANA, { comando: 'ranking' })).embeds[0].toJSON().description, /Ninguém tem XP/);
  await s.somarXp([{ ficha: { id: ANA, nome: 'Ana', avatar: null }, xp: 300, mensagens: 20, minutos: 75 }]);
  assert.deepEqual((await s.dadosDoDesenho(ANA)).nivel, { nivel: 2, noNivel: 45, precisa: 220 });
  assert.match(ultimo(await agir(BIA, { id: `per:texto:${ANA}`, publica: true })).content, /Nível 2:\*\* 45 de 220 XP\n\*\*Moedas:\*\* 200 · \*\*Gemas:\*\* 1/);
  assert.match(ultimo(await agir(BIA, { comando: 'ranking' })).embeds[0].toJSON().description, /🥇 \*\*Ana\*\* · nível 2/);
  assert.match(ultimo(await agir(ANA, { id: 'pri:xp' })).content, /Níveis e XP:\*\* desligado/);
  assert.equal((await s.dadosDoDesenho(ANA)).nivel, null);
  assert.match(ultimo(await agir(ANA, { id: 'pri:xp' })).content, /Níveis e XP:\*\* ligado/);
});

test('loja: ver, comprar e usar; sem comprar não dá para usar', async (t) => {
  const { agir, s } = await palco(t);
  await s.conferirConquistas(ANA); // 1 gema
  const inicio = ultimo(await agir(ANA, { comando: 'loja' }));
  assert.match(inicio.alt, /0 moedas e 1 gema\./);
  const bonus = await agir(ANA, { id: 'loj:bonus' });
  assert.match(bonus.find((x) => x.tipo === 'edit').alt, /30 moedas e 1 gema/); // 20 do bônus e 10 da missão do dia
  assert.match(ultimo(bonus).content, /Missão cumprida!\n\*\*Pegue o bônus na loja\*\*: 10 moedas/);
  assert.match(ultimo(await agir(ANA, { id: 'loj:bonus' })).content, /já pegou/);
  const tela = ultimo(await agir(ANA, { id: 'loj:tema', valores: ['tema:teatro'] }));
  assert.equal(tela.files.length, 1);
  assert.match(ultimo(await agir(ANA, { id: 'loj:comprar:tema:teatro' })).content, /Ainda falta: 4 gemas/);
  for (const a of [{ id: 'loj:usar:tema:teatro' }, { id: 'ed:tema', valores: ['teatro'] }]) assert.match(ultimo(await agir(ANA, a)).content, /à venda por 5 gemas/);
  assert.equal((await s.rascunho(ANA)).perfil.tema, 'janela');
  const temas = (r) => todos(r.components).find((c) => c.custom_id === 'ed:tema').options.map((o) => o.value);
  assert.ok(!temas(ultimo(await agir(ANA, { comando: 'editar' }))).includes('teatro'));
  await s.mudarCarteira(STAFF, ANA, { gemas: 5 });
  assert.match(ultimo(await agir(ANA, { id: 'loj:comprar:tema:teatro' })).texto, /É seu para sempre/);
  assert.ok(temas(ultimo(await agir(ANA, { id: 'loj:usar:tema:teatro' }))).includes('teatro'));
  assert.equal((await s.rascunho(ANA)).perfil.tema, 'teatro');
  assert.equal(ultimo(await agir(ANA, { id: 'loj:cor', valores: ['cor:ouro'] })).files.length, 1);
  for (const lixo of ['constructor', 'tema:janela', 'tema:nada']) assert.match(ultimo(await agir(ANA, { id: 'loj:tema', valores: [lixo] })).content, /não está mais à venda/);
});

test('cor comprada na loja é aplicada em outra resposta', async (t) => {
  const pedidos = [];
  const { agir } = await palco(t, { cores: { aplicar: async (i, id) => { pedidos.push(id); await i.editReply({ content: 'ok' }); } } });
  const r = await agir(ANA, { id: 'loj:usar:cor:ouro' });
  assert.deepEqual([r[0].tipo, r[0].so_eu, pedidos], ['espera', true, ['ouro']]);
});

/** Um servidor de mentira com o canal de suporte e os seus tópicos. */
function discordDeMentira({ pode = PermissionsBitField.All, todos: everyone = [], nomes = ['📩┃Suporte'] } = {}) {
  const canais = new Map();
  let n = 500;
  const erro = (code) => Object.assign(new Error('Unknown'), { code });
  const falso = { falhar: false, criados: [] };
  const criarCanal = (name) => {
    const id = String(n++);
    const c = {
      id, name, type: ChannelType.GuildText, enviadas: [], apagadas: [],
      permissionsFor: (quem) => new PermissionsBitField(quem === 'todos' ? everyone : pode),
      send: async (m) => { assert.ok(!m.attachments); c.enviadas.push(conferir(m)); return { id: `m${n++}` }; },
      messages: { delete: async (m) => { c.apagadas.push(m); } },
      threads: {
        create: async (o) => {
          if (falso.falhar) throw new Error('Missing Access');
          const x = {
            ...o, id: String(n++), archived: false, locked: false, pessoas: [], enviadas: [],
            send: async (m) => { assert.ok(!x.archived, 'escrever abriria o tópico de novo'); x.enviadas.push(conferir(m)); },
            members: { add: async (quem) => { assert.ok(!x.archived); x.pessoas.push(quem); } },
            edit: async (m) => Object.assign(x, m),
            setArchived: async (v) => { x.archived = v; },
            setLocked: async (v) => { assert.ok(!x.archived, 'o Discord recusa'); x.locked = v; },
          };
          canais.set(x.id, x);
          falso.criados.push(x);
          return x;
        },
      },
    };
    canais.set(id, c);
    return c;
  };
  falso.canais = nomes.map(criarCanal);
  falso.apagar = (id) => canais.delete(id);
  falso.acharCanal = async (id) => { if (!canais.has(id)) throw erro(10003); return canais.get(id); };
  falso.servidor = { channels: { cache: canais }, members: { me: 'eu' }, roles: { everyone: 'todos' } };
  return falso;
}
const PEDIDO = { id: 'tic:criar', campos: { assunto: 'duvida', texto: 'Como entro no clube? <@&1>' }, publica: true };

test('suporte: abrir, atender, fechar e reabrir', async (t) => {
  const discord = discordDeMentira({ todos: ['ViewChannel', 'SendMessages'] });
  const { agir, s, bd, paraStaff } = await palco(t, { discord });
  const [canal] = discord.canais;
  assert.match(ultimo(await agir(ANA, { comando: 'suporte', sub: 'ligar' })).content, /Só a staff/);
  const ligado = ultimo(await agir(STAFF, { comando: 'suporte', sub: 'ligar' })).content;
  assert.match(ligado, /mensagens em tópicos/);
  assert.match(ligado, /painel não subir/);
  assert.match(canal.enviadas[0].texto, /Abro um tópico/);
  await agir(STAFF, { comando: 'suporte', sub: 'ligar' });
  assert.equal(canal.apagadas.length, 1, 'ligar de novo troca o painel antigo');

  assert.equal((await agir(ANA, { id: 'tic:novo', publica: true }))[0].tipo, 'form');
  assert.match(ultimo(await agir(ANA, PEDIDO)).content, /Seu atendimento está em/);
  const [x] = discord.criados;
  assert.deepEqual([x.type, x.invitable, x.name, x.pessoas], [ChannelType.PrivateThread, false, '0001 · Dúvida · Ana', [ANA]]);
  assert.match(x.enviadas[0].texto, /Como entro no clube/);
  assert.deepEqual(x.enviadas[0].allowedMentions, { users: [ANA] }, 'o texto da pessoa não marca ninguém');
  assert.match(paraStaff[0].content, /0001.*Dúvida/);
  assert.match(ultimo(await agir(ANA, PEDIDO)).content, /já tem um atendimento aberto/);
  assert.ok(!JSON.stringify(await bd.q('select * from tickets')).includes('clube'), 'o pedido não vai para o banco');

  assert.match(ultimo(await agir(BIA, { id: 'tic:atender:1', publica: true })).content, /Só a staff/);
  assert.match(ultimo(await agir(BIA, { id: 'tic:fechar:1', publica: true })).content, /quem abriu ou a staff/);
  assert.match(ultimo(await agir(STAFF, { comando: 'suporte', sub: 'lista' })).content, /esperando/);
  await agir(STAFF, { id: 'tic:atender:1', publica: true });
  await agir(STAFF, { id: 'tic:atender:1', publica: true });
  assert.equal(x.enviadas.length, 2, 'avisa uma vez só quem está cuidando');
  assert.match(ultimo(await agir(STAFF, { comando: 'suporte', sub: 'lista' })).content, new RegExp(`com <@${STAFF}>`));

  assert.equal((await agir(ANA, { id: 'tic:fechar:1', publica: true }))[0].tipo, 'form');
  await agir(ANA, { id: 'tic:fechar:1', campos: { nota: 'resolvido' }, publica: true });
  assert.deepEqual([x.archived, x.locked], [true, true]);
  assert.match(x.enviadas.at(-1).content, /resolvido/);
  assert.match(ultimo(await agir(ANA, { id: 'tic:fechar:1', publica: true })).content, /já foi fechado/);
  assert.match(ultimo(await agir(ANA, { id: 'tic:reabrir:1', publica: true })).content, /Só a staff/);
  await agir(STAFF, { id: 'tic:reabrir:1', publica: true });
  assert.deepEqual([x.archived, x.locked, Boolean(await s.ticketAberto(ANA))], [false, false, true]);

  assert.equal((await s.baixarDados(ANA)).atendimentos.length, 1);
  await s.apagarDados(ANA);
  await agir(STAFF, { id: 'tic:fechar:1', campos: { nota: '' }, publica: true });
  assert.equal(x.archived, true, 'a staff ainda fecha o de quem apagou os dados');
  assert.match(ultimo(await agir(STAFF, { comando: 'suporte', sub: 'desligar' })).content, /Suporte desligado/);
  assert.match(ultimo(await agir(BIA, PEDIDO)).content, /desligado agora/);
});

test('suporte: falhas do Discord não prendem ninguém', async (t) => {
  const discord = discordDeMentira();
  const { agir, s, paraStaff } = await palco(t, { discord });
  await agir(STAFF, { comando: 'suporte', sub: 'ligar' });
  discord.falhar = true;
  assert.match(ultimo(await agir(ANA, PEDIDO)).content, /Não consegui abrir/);
  assert.equal(await s.ticketAberto(ANA), null, 'pode tentar de novo');
  assert.equal(paraStaff.length, 0);
  discord.falhar = false;
  await agir(ANA, PEDIDO);
  discord.apagar(discord.criados[0].id); // a staff apagou o tópico na mão
  assert.match(ultimo(await agir(ANA, PEDIDO)).content, /Seu atendimento está em/);
  const dois = await Promise.all([agir(BIA, PEDIDO), agir(BIA, PEDIDO)]);
  assert.equal(dois.filter((r) => /está em/.test(ultimo(r).content)).length, 1);
  assert.match(ultimo(await agir(ANA, { ...PEDIDO, campos: { assunto: 'constructor', texto: 'x' } })).content, /já tem/);
});

test('suporte: explica quando falta canal ou permissão', async (t) => {
  for (const [opcoes, resposta] of [[{ nomes: ['geral'] }, /Não encontrei/], [{ nomes: ['suporte', 'suporte-staff'] }, /mais de um/], [{ pode: ['ViewChannel', 'SendMessages'] }, /Criar tópicos privados/]]) {
    const { agir } = await palco(t, { discord: discordDeMentira(opcoes) });
    assert.match(ultimo(await agir(STAFF, { comando: 'suporte', sub: 'ligar' })).content, resposta);
  }
});

test('minigames: menu, mapa com 25 casas e blackjack até o fim', async (t) => {
  const { agir, s } = await palco(t);
  const fim = (saidas) => saidas.filter((x) => x.tipo === 'edit').at(-1);
  const ids = (m) => todos(m.components.map((c) => c.toJSON?.() ?? c)).filter((c) => c.custom_id);
  const menu = await agir(ANA, { comando: 'minigames' });
  assert.equal(menu[0].so_eu, true);
  assert.deepEqual(ids(fim(menu)).map((b) => b.custom_id), ['jog:jogar:tesouro', 'jog:jogar:palavra', 'jog:jogar:memoria', 'jog:jogar:blackjack', 'mis:abrir']);

  let tela = fim(await agir(ANA, { id: 'jog:jogar:tesouro' }));
  assert.equal(ids(tela).filter((b) => b.custom_id.startsWith('jog:cavar:')).length, 25);
  for (let k = 0; k < 4; k++) {
    const livre = ids(tela).find((b) => b.custom_id.startsWith('jog:cavar:') && !b.disabled);
    if (!livre) break;
    assert.doesNotMatch(tela.alt, /baú estava|achou/);
    tela = fim(await agir(ANA, { id: livre.custom_id }));
  }
  assert.match(tela.alt, /O baú estava em|Você achou/);
  assert.ok(ids(tela).filter((b) => b.custom_id.startsWith('jog:cavar:')).every((b) => b.disabled));
  assert.ok(ids(tela).some((b) => b.custom_id === 'jog:jogar:tesouro'));

  tela = fim(await agir(ANA, { id: 'jog:jogar:blackjack' }));
  const parar = ids(tela).find((b) => b.custom_id.startsWith('jog:parar:'));
  if (parar) { assert.match(tela.alt, /carta virada/); tela = fim(await agir(ANA, { id: parar.custom_id })); }
  assert.doesNotMatch(tela.alt, /carta virada/);
  assert.equal((await s.verMinigames(ANA)).jogos.blackjack.jogadas, 1);
  assert.ok(ehV2(fim(await agir(ANA, { id: 'jog:abrir' }))));
});

test('minigames: palavra secreta e memória jogadas pelos botões até o fim', async (t) => {
  const { agir, s } = await palco(t);
  const ids = (m) => todos(m.components.map((c) => c.toJSON?.() ?? c)).filter((c) => c.custom_id);
  for (const [jogo, prefixo, quantos] of [['palavra', 'jog:letra:', 23], ['memoria', 'jog:virar:', 16]]) {
    let tela = (await agir(ANA, { id: `jog:jogar:${jogo}` })).filter((x) => x.tipo === 'edit').at(-1);
    assert.equal(ids(tela).filter((b) => b.custom_id.startsWith(prefixo)).length, quantos);
    for (let k = 0; k < 80 && !ids(tela).some((b) => b.custom_id === `jog:jogar:${jogo}`); k++) {
      const livres = ids(tela).filter((b) => b.custom_id.startsWith(prefixo) && !b.disabled);
      tela = (await agir(ANA, { id: livres[(k * 7) % livres.length].custom_id })).filter((x) => x.tipo === 'edit').at(-1);
    }
    assert.equal((await s.verMinigames(ANA)).jogos[jogo].jogadas, 1, jogo);
  }
});

test('missões: o quadro abre, e recado, visita, bônus e partida contam', async (t) => {
  const { agir, s } = await palco(t);
  const contados = {};
  const original = s.contarMissoes;
  s.contarMissoes = async (id, feitos) => { for (const [k, n] of Object.entries(feitos)) contados[k] = (contados[k] ?? 0) + n; return original(id, feitos); };
  const quadro = await agir(ANA, { comando: 'missoes' });
  assert.equal(quadro[0].so_eu, true);
  assert.match(quadro.find((x) => x.tipo === 'edit').alt, /Diárias: .*Semanais: .*Comunidade: /);
  assert.match((await agir(ANA, { id: 'mis:ajuda' })).find((x) => x.tipo === 'edit').content, /Como funcionam/);
  await agir(ANA, { id: `rec:enviar:${BIA}`, campos: { texto: 'oi' } });
  await agir(ANA, { comando: 'perfil', membro: BIA });
  await agir(ANA, { comando: 'perfil', membro: BIA });
  await agir(ANA, { id: 'loj:bonus' });
  await agir(ANA, { id: 'loj:bonus' });
  let tela = (await agir(ANA, { id: 'jog:jogar:blackjack' })).filter((x) => x.tipo === 'edit').at(-1);
  const parar = todos(tela.components.map((c) => c.toJSON?.() ?? c)).find((b) => b.custom_id?.startsWith('jog:parar:'));
  if (parar) { await agir(ANA, { id: parar.custom_id }); await agir(ANA, { id: parar.custom_id }); }
  delete contados.vitorias;
  assert.deepEqual(contados, { recados: 1, visitas: 1, bonus: 1, jogos: 1 });
  // O prêmio aparece para a pessoa na próxima ação.
  await original(ANA, { jogos: 50 });
  assert.match((await agir(ANA, { id: 'mis:abrir' })).at(-1).content, /cumprida/i);
});

test('foto, banner e fundo próprios: enviar, trocar de tema, tirar e a staff remover', async (t) => {
  const png = createCanvas(900, 600).toBuffer('image/png');
  const vistos = [];
  const { agir, s, bd, paraStaff } = await palco(t, { buscar: async (u) => { if (String(u).includes('/a.')) throw new Error('sem rede'); return new Response(png); }, desenhar: async (d) => { vistos.push(d); return createCanvas(16, 9).toBuffer('image/png'); } });
  const arquivo = { size: png.length, url: 'https://cdn.discordapp.com/x.png' };
  for (const qual of ['retrato', 'faixa', 'papel']) {
    const r = ultimo(await agir(ANA, { id: `ed:enviarimagem:${qual}`, arquivo }));
    assert.equal(r.tipo, 'edit', r.content);
  }
  assert.ok(['avatar', 'banner', 'fundo'].every((k) => Buffer.isBuffer(vistos.at(-1)[k])), 'a prévia mostra as três');
  await agir(BIA, { comando: 'perfil', membro: ANA });
  assert.equal(vistos.at(-1).fundo, null, 'antes de salvar, ninguém vê');
  await agir(ANA, { id: 'ed:tema', valores: ['zine'] });
  await agir(ANA, { id: 'ed:salvar' });
  assert.equal(paraStaff.length, 3);
  const p = await s.perfil(ANA);
  assert.ok(p.tema === 'zine' && p.retrato && p.faixa && p.papel, 'trocar de tema mantém as imagens');
  const foto = await loadImage((await s.dadosDoDesenho(ANA)).retrato);
  assert.deepEqual([foto.width, foto.height], [512, 341]);
  // Quem tem a Ana nos amigos vê a foto nova.
  await s.definirTop8(BIA, [ANA]);
  await agir(ANA, { comando: 'perfil', membro: BIA });
  assert.ok(Buffer.isBuffer(vistos.at(-1).top8[0].avatar));
  // Trocar apaga a antiga; tirar volta para o do Discord ou do tema.
  await agir(ANA, { id: 'ed:enviarimagem:papel', arquivo });
  await agir(ANA, { id: 'ed:tirarimagem:faixa' });
  await agir(ANA, { id: 'ed:salvar' });
  assert.equal((await bd.q('select count(*)::int as n from imagens'))[0].n, 2);
  assert.equal((await s.perfil(ANA)).faixa, null);
  const remover = paraStaff.at(-1).components[0].components.find((b) => b.label === 'Remover').custom_id;
  await agir(STAFF, { id: remover });
  assert.equal((await s.dadosDoDesenho(ANA)).papel, null);
  for (const id of ['ed:enviarimagem:tema', 'ed:enviarimagem:constructor']) assert.match(ultimo(await agir(ANA, { id, arquivo })).content, /saiu do editor/);
  assert.match(ultimo(await agir(ANA, { id: 'ed:tirarimagem:nome' })).content, /saiu do editor/);
  assert.equal((await s.perfil(ANA)).nome, 'Ana');
});

test('imagem de quem é novo espera a staff; até lá vale a do Discord', async (t) => {
  const { s } = await palco(t);
  const NOVO = '100000000000000077';
  await s.garantirMembro({ id: NOVO, nome: 'Novo', entrouEm: new Date('2026-12-21') });
  const id = await s.guardarImagem(NOVO, Buffer.from([1, 2]));
  await s.editar(NOVO, (p) => ({ ...p, papel: id, retrato: id }));
  await s.publicar(NOVO);
  await s.definirTop8(BIA, [NOVO]);
  assert.deepEqual([(await s.dadosDoDesenho(NOVO)).papel, (await s.dadosDoDesenho(BIA)).top8[0].foto], [null, null]);
  await s.aprovarImagem(STAFF, id);
  assert.ok((await s.dadosDoDesenho(NOVO)).papel && (await s.dadosDoDesenho(BIA)).top8[0].foto);
});

test('baú diário: abre com suspense, não abre de novo e entrega o mega', async (t) => {
  const { agir, s, bd } = await palco(t);
  const ids = (m) => todos(m.components.map((c) => c.toJSON?.() ?? c)).filter((c) => c.custom_id).map((c) => c.custom_id);
  const telas = (saidas) => saidas.filter((x) => x.tipo === 'edit');
  const inicio = await agir(ANA, { comando: 'bau-diario' });
  assert.equal(inicio[0].so_eu, true);
  assert.deepEqual(ids(telas(inicio).at(-1)), ['bau:abrir', 'bau:ajuda']);
  const abriu = telas(await agir(ANA, { id: 'bau:abrir' }));
  assert.equal(abriu.length, 2);
  assert.match(abriu[0].alt, /abrindo/);
  assert.deepEqual(ids(abriu[0]), [], 'sem botões durante o suspense');
  assert.match(abriu[1].alt, /aberto: \d+ moedas/);
  assert.deepEqual(ids(abriu[1]), ['bau:ajuda']);
  const antes = await s.verCarteira(ANA);
  assert.equal(telas(await agir(ANA, { id: 'bau:abrir' })).length, 1, 'clique repetido só mostra o de hoje');
  assert.deepEqual(await s.verCarteira(ANA), antes);
  await bd.q('update baus set megas = 2 where membro = $1', [ANA]);
  assert.ok(ids(telas(await agir(ANA, { comando: 'bau-diario' })).at(-1)).includes('bau:mega:0'));
  const mega = telas(await agir(ANA, { id: 'bau:mega:0' }));
  assert.match(mega[1].alt, /Mega-baú .* aberto/);
  assert.ok(ids(mega[1]).includes('bau:mega:1'));
  const ajuda = (await agir(ANA, { id: 'bau:ajuda' })).find((x) => x.tipo === 'edit').content;
  assert.ok(ajuda.length <= 2000 && /Ultralendário\*\* \(1%\)/.test(ajuda));
});

test('jornal: só o dono cria, posta e corrige; todo mundo lê em texto', async (t) => {
  const discord = discordDeMentira({ nomes: ['noticias', 'geral'] });
  const [canal, geral] = discord.canais;
  discord.servidor.channels.fetch = discord.acharCanal;
  const foto = createCanvas(40, 30).toBuffer('image/png');
  const folhas = [];
  const { agir, s } = await palco(t, { discord, buscar: async () => new Response(foto) });
  const id = (await s.rascunhoDoJornal()).id;
  const capa = { titulo: 'Manchete <@1>', autor: 'Eu', texto: 'Texto *da* capa', legenda: 'Uma foto' };
  for (const x of [{ comando: 'jornal', sub: 'criar' }, { id: `jor:parte:${id}:capa` }, { id: `jor:salvar:${id}:capa`, campos: capa }, { id: `jor:tirar:${id}`, valores: ['capa'] },
    { id: `jor:canal:${id}`, valores: [canal.id] }, { id: `jor:postar:${id}` }, { id: `jor:atualizar:${id}` }, { id: `jor:descartar:${id}` }, { id: `jor:apagar:${id}` }, { id: `jor:abrir:${id}` }]) {
    assert.match(ultimo(await agir(ANA, x)).content, /Só o dono/, x.id ?? x.comando);
  }
  const vazio = await agir(STAFF, { comando: 'jornal', sub: 'criar' });
  assert.equal(vazio[0].so_eu, true);
  assert.match(ultimo(vazio).texto, /Rascunho da edição nº 1/);
  const form = ultimo(await agir(STAFF, { id: `jor:parte:${id}:capa` }));
  assert.deepEqual([form.tipo, form.components.length], ['form', 5]);
  for (const parte of ['materia', 'coluna', 'eventos', 'verso', 'segredos', 'piadas']) assert.equal(ultimo(await agir(STAFF, { id: `jor:parte:${id}:${parte}` })).tipo, 'form');
  await agir(STAFF, { id: `jor:salvar:${id}:capa`, campos: capa, arquivo: { size: 100, url: 'https://cdn.discordapp.com/a.png' } });
  const cheio = ultimo(await agir(STAFF, { id: `jor:salvar:${id}:segredos`, campos: { titulo: 'Psiu', texto: 'Nada' } }));
  assert.equal(cheio.files.length, 2);
  assert.match(JSON.stringify(ultimo(await agir(STAFF, { id: `jor:parte:${id}:capa` }))), /Manchete <@1>.*manter a foto/);
  assert.match(ultimo(await agir(STAFF, { id: `jor:postar:${id}` })).content, /Escolha primeiro o canal/);
  await agir(STAFF, { id: `jor:canal:${id}`, valores: [canal.id] });
  assert.match((await agir(STAFF, { id: `jor:postar:${id}` })).find((r) => r.tipo === 'edit').texto, /Jornal postado/);
  const [post] = canal.enviadas;
  assert.deepEqual([post.files.length, post.allowedMentions, canal.enviadas.length], [2, { parse: [] }, 1]);
  assert.match(post.alt, /edição nº 1, capa: Manchete/);

  const lido = await agir(BIA, { id: `jor:texto:${id}`, publica: true });
  assert.equal(lido[0].so_eu, true);
  assert.match(lido[1].texto, /Manchete \\<@1>[\s\S]*Texto \\\*da\\\* capa[\s\S]*Segredos: Psiu/);

  canal.messages.edit = async (m, tela) => { folhas.push([m, conferir(tela)]); };
  assert.match(ultimo(await agir(STAFF, { comando: 'jornal', sub: 'corrigir', opcoes: { numero: 1 } })).texto, /Corrigindo a edição nº 1/);
  await agir(STAFF, { id: `jor:tirar:${id}`, valores: ['segredos'] });
  // Escolher outro canal não perde a mensagem que já saiu.
  await agir(STAFF, { id: `jor:canal:${id}`, valores: [geral.id] });
  assert.match(ultimo(await agir(STAFF, { id: `jor:atualizar:${id}` })).texto, /Jornal atualizado/);
  assert.equal(folhas[0][1].files.length, 1);
  canal.messages.edit = async () => { throw Object.assign(new Error('Unknown'), { code: 10008 }); };
  assert.match(ultimo(await agir(STAFF, { id: `jor:atualizar:${id}` })).content, /foi apagada/);
  assert.match(ultimo(await agir(STAFF, { comando: 'jornal', sub: 'corrigir', opcoes: { numero: 7 } })).content, /não existe/);

  const novo = await s.rascunhoDoJornal();
  assert.equal(novo.destino, canal.id);
  assert.match(ultimo(await agir(STAFF, { id: `jor:descartar:${novo.id}` })).texto, /Descartar o rascunho/);
  assert.match(ultimo(await agir(STAFF, { id: `jor:apagar:${novo.id}` })).texto, /Rascunho descartado/);
});

test('jornal: sem permissão no canal, explica o que falta e o número não é gasto', async (t) => {
  const discord = discordDeMentira({ pode: ['ViewChannel'], nomes: ['noticias'] });
  discord.servidor.channels.fetch = discord.acharCanal;
  const { agir, s } = await palco(t, { discord });
  const { id } = await s.rascunhoDoJornal();
  assert.match(ultimo(await agir(STAFF, { id: `jor:canal:${id}`, valores: [discord.canais[0].id] })).content, /Enviar mensagens, Anexar arquivos/);
  assert.equal((await s.rascunhoDoJornal()).numero, 1);
});

test('jornal cheio até o limite cabe nas telas e no texto', async (t) => {
  const { agir, s } = await palco(t);
  const { id } = await s.rascunhoDoJornal();
  const { PARTES } = await import('../src/jornal.js');
  for (const [parte, p] of Object.entries(PARTES)) await s.escreverNoJornal(id, parte, Object.fromEntries(Object.entries(p.campos).map(([k, x]) => [k, '*'.repeat(x.max)])), parte === 'piadas' ? null : Buffer.from('x'));
  assert.equal(ultimo(await agir(STAFF, { comando: 'jornal', sub: 'criar' })).files.length, 2);
  for (const parte of Object.keys(PARTES)) await agir(STAFF, { id: `jor:parte:${id}:${parte}` });
  assert.ok((await agir(BIA, { id: `jor:texto:${id}`, publica: true })).length > 2);
});

test('painel da staff: cada botão confere quem clicou, e a fonte é só do dono', async (t) => {
  const discord = discordDeMentira({ nomes: ['entrada'] });
  Object.assign(discord.servidor, { name: 'Project Club', memberCount: 3 });
  const { agir, s } = await palco(t, { discord, buscar: async () => new Response(Buffer.from('nada de fonte')) });
  for (const b of ['testar', 'ligar', 'desligar', 'texto', 'fonte', 'atendimentos', 'registro', 'palavras', 'cargos', 'entrar', 'fazer:suporte:ligar']) assert.match(ultimo(await agir(ANA, { id: `sta:${b}` })).content, /Só a staff/, b);
  assert.match(ultimo(await agir(STAFF, { comando: 'mod', sub: 'painel' })).texto, /Painel da staff/);
  const ligou = await agir(STAFF, { id: 'sta:ligar' });
  assert.match(ligou.find((r) => r.tipo === 'edit').texto, /ligadas em <#500>/);
  assert.equal((await s.lerBoasVindas()).canal, '500');
  const teste = await agir(STAFF, { id: 'sta:testar', publica: true });
  assert.equal(teste[0].so_eu, true);
  assert.match(teste[1].alt, /Boas-vindas, Staff/);
  assert.equal(ultimo(await agir(STAFF, { id: 'sta:texto' })).tipo, 'form');
  assert.equal(ultimo(await agir(STAFF, { id: 'sta:salvartexto', publica: true, campos: { texto: 'Olá!' } })).texto, 'Olá!');
  assert.equal(ultimo(await agir(STAFF, { id: 'sta:fonte' })).tipo, 'form');
  assert.match(ultimo(await agir(STAFF, { id: 'sta:salvarfonte', publica: true, arquivo: { size: 9, url: 'https://cdn.discordapp.com/f.ttf' } })).content, /Não consegui abrir essa fonte/);
  assert.equal(await s.lerArquivo('fonte-do-titulo'), null);
  assert.match(ultimo(await agir(STAFF, { id: 'sta:atendimentos', publica: true })).content, /Nenhum atendimento/);
  assert.match(ultimo(await agir(STAFF, { id: 'sta:registro', publica: true })).content, /mudou o texto/);
});

test('painel da staff: os botões ligam o suporte, abrem o jornal e as palavras', async (t) => {
  const discord = discordDeMentira();
  const { agir, s } = await palco(t, { discord });
  const { id } = discord.canais[0];
  assert.match(ultimo(await agir(STAFF, { id: 'sta:fazer:suporte:ligar', publica: true })).content, new RegExp(`Suporte ligado em <#${id}>`));
  assert.equal((await s.lerSuporte()).canal, id);
  assert.match(ultimo(await agir(STAFF, { comando: 'mod', sub: 'painel' })).texto, new RegExp(`Painel de atendimento\\*\\* · ligado em <#${id}>`));
  await agir(STAFF, { id: 'sta:fazer:suporte:desligar', publica: true });
  assert.equal((await s.lerSuporte()).canal, null);
  assert.match(ultimo(await agir(STAFF, { id: 'sta:fazer:mod:suspender' })).content, /versão antiga/);
  assert.equal(ultimo(await agir(STAFF, { id: 'sta:palavras' })).tipo, 'form');
  assert.match(ultimo(await agir(STAFF, { id: 'sta:cargos', publica: true })).content, /Escolha 1 ou 2 cargos/);
  const jornal = await agir(STAFF, { id: 'jor:criar', publica: true });
  assert.equal(jornal[0].so_eu, true);
  assert.match(jornal[1].texto, /Rascunho da edição nº 1/);
  assert.match(ultimo(await agir(STAFF, { id: 'jor:corrigir:4', publica: true })).content, /não existe/);
  assert.match(ultimo(await agir(ANA, { id: 'jor:criar', publica: true })).content, /Só o dono/);
});
