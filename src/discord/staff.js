import { ChannelType, MessageFlags, PermissionFlagsBits, REST, Routes } from 'discord.js';
import { montarTexto } from '../boasvindas.js';
import { ErroUsuario } from '../erros.js';
import { baixarDoDiscord } from '../imagens/index.js';
import { usarFonteDoTitulo } from '../render/fontes.js';
import * as t from './telas.js';

const SO_EU = MessageFlags.Ephemeral;
const PRECISA = { ViewChannel: 'Ver canal', SendMessages: 'Enviar mensagens', AttachFiles: 'Anexar arquivos' };
const FONTE = 'fonte-do-titulo';
const MAX_FONTE = 3 * 1024 * 1024;
const simples = (x) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** "Message Content Intent" está ligado? Pedir sem estar derrubaria o bot, então pergunta antes de entrar. */
export async function leConteudo(token, { rest = new REST({ timeout: 10_000, retries: 1 }).setToken(token) } = {}) {
  try {
    const { flags = 0 } = await rest.get(Routes.currentApplication());
    return Boolean(flags & ((1 << 18) | (1 << 19)));
  } catch {
    return false; // se o token estiver errado, o login explica
  }
}

/** Lê ".comando resto", com ou sem o bot marcado antes. */
export function lerPonto(texto) {
  const m = /^(?:<@!?\d+>\s*)?\.([\p{L}-]{2,30})(?:\s+([\s\S]*))?$/u.exec(texto.trim());
  return m && { nome: simples(m[1]).replaceAll('-', ''), resto: simples(m[2] ?? '').trim(), bruto: (m[2] ?? '').trim() };
}

/** O que os botões do painel podem chamar. Cada comando ainda confere as próprias permissões. */
const ACOES = { suporte: ['ligar', 'desligar'], clubnet: ['ligar', 'agora', 'desligar'], entrada: ['conferir', 'desligar'], estrelas: ['ligar', 'lista', 'desligar'] };
const USO = {
  jornal: 'Use `.jornal` para a próxima edição ou `.jornal corrigir 3` para mudar a nº 3.',
  suporte: 'Use `.suporte ligar`, `.suporte desligar` ou `.suporte lista`. Para outro canal: `.suporte ligar #canal`.',
  clubnet: 'Use `.clubnet ligar`, `.clubnet agora` ou `.clubnet desligar`. Para outro canal: `.clubnet ligar #canal`.',
  entrada: 'Use `.entrada ligar`, `.entrada conferir` ou `.entrada desligar`.',
  estrelas: 'Use `.estrelas ligar`, `.estrelas lista`, `.estrelas desligar` ou `.estrelas nivel cargo 10`, com o nome ou o ID do cargo.',
  suspender: 'Use `.suspender @pessoa 7 motivo`. Os dias podem ser 1, 7, 30 ou 0, que vale até a staff liberar.',
  liberar: 'Use `.liberar @pessoa motivo`.',
};

/** Comandos com ponto, painel da staff e boas-vindas. */
export function criarStaff({ s, galeria, config, buscar = fetch, agora = Date.now }) {
  const ehStaff = (x) => Boolean(x.member?.roles.cache.has(config.staffRoleId) || (x.memberPermissions ?? x.member?.permissions)?.has(PermissionFlagsBits.ManageGuild));
  const ehDono = (i) => (i.user ?? i.author).id === (config.donoId ?? i.guild.ownerId);
  const exigirStaff = (x) => { if (!ehStaff(x)) throw new ErroUsuario('Só a staff pode fazer isso.'); };

  // ---------- boas-vindas ----------
  async function cartao(m) {
    const { texto } = await s.lerBoasVindas();
    const regras = m.guild.rulesChannelId;
    const img = await galeria.boasVindas({ nome: m.displayName, avatarUrl: m.displayAvatarURL({ extension: 'png', size: 512, forceStatic: true }) });
    return t.telaBoasVindas(img, m.displayName, montarTexto(texto, { pessoa: `<@${m.id}>`, servidor: t.seguro(m.guild.name), numero: String(m.guild.memberCount), regras: regras ? `<#${regras}>` : 'o canal de regras' }));
  }
  const paraMensagem = ({ attachments, ...tela }, quem) => ({ ...tela, allowedMentions: { parse: [], users: [quem] } });

  function conferirCanal(canal, eu) {
    if (![ChannelType.GuildText, ChannelType.GuildAnnouncement].includes(canal?.type)) throw new ErroUsuario('As boas-vindas precisam de um canal de texto comum. Use o comando dentro do canal escolhido.');
    const pode = canal.permissionsFor(eu);
    const falta = Object.entries(PRECISA).filter(([p]) => !pode?.has(PermissionFlagsBits[p])).map(([, nome]) => nome);
    if (falta.length) throw new ErroUsuario(`Preciso destas permissões em <#${canal.id}>: ${falta.join(', ')}.`);
  }
  async function ligar(quem, canal, eu) {
    conferirCanal(canal, eu);
    await s.definirCanalDasBoasVindas(quem, canal.id);
    return `Boas-vindas ligadas: quem entrar no servidor aparece em <#${canal.id}>.`;
  }
  async function desligar(quem) {
    await s.definirCanalDasBoasVindas(quem, null);
    return 'Boas-vindas desligadas. O cartão continua saindo com `.boasvindas @pessoa`.';
  }

  const recentes = new Map();
  /** Alguém entrou. Sair e voltar em seguida não repete o cartão. */
  async function receber(m) {
    if (m.user.bot) return false;
    const { canal: id } = await s.lerBoasVindas();
    if (!id) return false;
    for (const [quem, em] of recentes) if (agora() - em > 600_000) recentes.delete(quem);
    if (recentes.has(m.id)) return false;
    recentes.set(m.id, agora());
    const canal = await m.guild.channels.fetch(id);
    if (!canal) throw new Error('o canal das boas-vindas foi apagado. Escolha outro com .boasvindas ligar');
    await canal.send(paraMensagem(await cartao(m), m.id));
    return true;
  }

  // ---------- os mesmos comandos do "/" ----------
  let barras = {};
  /** `x` é uma mensagem ou um clique; `op` são as opções que a pessoa escolheria no "/". */
  function rodar(nome, x, sub, op, { deferReply, editReply }) {
    const ler = (k) => op[k] ?? null;
    return barras[nome]({
      user: x.user ?? x.author, member: x.member, guild: x.guild, guildId: x.guildId, channel: x.channel, client: x.client, memberPermissions: x.memberPermissions ?? x.member.permissions,
      options: { getSubcommand: () => sub, getChannel: ler, getRole: ler, getInteger: ler, getString: ler, getUser: ler }, deferReply, editReply,
    });
  }
  /** Responde à mensagem uma vez e depois só atualiza a resposta. */
  function porMensagem(nome, msg, sub, op = {}) {
    let resposta;
    return rodar(nome, msg, sub, op, {
      deferReply: async () => {},
      editReply: async ({ content }) => {
        if (resposta) await resposta.edit({ content, allowedMentions: { parse: [] } }); else resposta = await responder(msg, content);
      },
    });
  }
  const canalDeTexto = (canal) => { if (canal?.type !== ChannelType.GuildText) throw new ErroUsuario('Escolha um canal de texto comum.'); return canal; };
  const canalCitado = (msg, resto) => { const id = /<#(\d+)>/.exec(resto)?.[1]; return id ? canalDeTexto(msg.guild.channels.cache.get(id)) : null; };
  function acharCargo(servidor, texto) {
    const id = /^(?:<@&)?(\d{17,20})>?$/.exec(texto)?.[1];
    const achados = [...servidor.roles.cache.values()].filter((c) => (id ? c.id === id : simples(c.name).trim() === simples(texto)));
    if (achados.length !== 1) throw new ErroUsuario(achados.length ? 'Mais de um cargo tem esse nome. Use o ID do cargo.' : `Não encontrei esse cargo. ${USO.estrelas}`);
    return achados[0];
  }
  /** Mensagem comum todo mundo vê. O que é só da staff abre por um botão, para quem clicar. */
  const comBotao = (msg, tela) => msg.reply({ ...tela, allowedMentions: { parse: [], repliedUser: false } });

  // ---------- comandos com ponto ----------
  const responder = (msg, content) => msg.reply({ content, allowedMentions: { parse: [], repliedUser: false } });
  async function painel() {
    const [boas, suporte, clubnet, entrada, estrelas] = await Promise.all([s.lerBoasVindas(), s.lerSuporte(), s.lerProjectNet(), s.lerEntrada(), s.lerEstrelas()]);
    return t.telaPainelDaStaff({ boas: boas.canal, suporte: suporte.canal, clubnet: clubnet.canal, entrada, estrelas: estrelas.length });
  }
  const PONTOS = {
    async painel(msg) { const { attachments, ...tela } = await painel(); await msg.channel.send(tela); },
    async boasvindas(msg, resto) {
      if (resto === 'ligar') return responder(msg, await ligar(msg.author.id, msg.channel, msg.guild.members.me));
      if (resto === 'desligar') return responder(msg, await desligar(msg.author.id));
      const alvo = [...(msg.mentions.members?.values() ?? [])].find((m) => !m.user.bot);
      if (resto && !alvo) throw new ErroUsuario('Use `.boasvindas @pessoa`, `.boasvindas ligar` ou `.boasvindas desligar`.');
      const m = alvo ?? msg.member;
      return msg.channel.send(paraMensagem(await cartao(m), m.id));
    },
  };
  Object.assign(PONTOS, {
    staff: PONTOS.painel,
    async jornal(msg, resto) {
      if (!ehDono(msg)) throw new ErroUsuario('Só o dono do servidor cria e edita o Penguin Times.');
      const numero = /^corrigir\s+(\d{1,6})$/.exec(resto)?.[1];
      if (!numero && !['', 'criar', 'ligar'].includes(resto)) throw new ErroUsuario(USO.jornal);
      await comBotao(msg, t.telaAbrirJornal(numero));
    },
    async suporte(msg, resto) {
      const [sub] = resto.split(/\s+/);
      if (sub === 'lista') return comBotao(msg, t.telaAbrir('sta:atendimentos', 'Atendimentos abertos'));
      if (!ACOES.suporte.includes(sub)) throw new ErroUsuario(USO.suporte);
      return porMensagem('suporte', msg, sub, { canal: canalCitado(msg, resto) });
    },
    async clubnet(msg, resto) {
      const [sub] = resto.split(/\s+/);
      if (!ACOES.clubnet.includes(sub)) throw new ErroUsuario(USO.clubnet);
      return porMensagem('clubnet', msg, sub, sub === 'ligar' ? { canal: canalCitado(msg, resto) ?? canalDeTexto(msg.channel) } : {});
    },
    async entrada(msg, resto) {
      if (resto === 'ligar') return comBotao(msg, t.telaCargosDeEntrada());
      if (!ACOES.entrada.includes(resto)) throw new ErroUsuario(USO.entrada);
      return porMensagem('entrada', msg, resto);
    },
    async estrelas(msg, resto, bruto) {
      const nivel = /^n[ií]vel\s+(.+?)\s+(\d{1,4})$/iu.exec(bruto);
      if (nivel) {
        const n = Number(nivel[2]);
        if (n < 1 || n > 1000) throw new ErroUsuario('O nível vai de 1 a 1000.');
        return porMensagem('estrelas', msg, 'nivel', { cargo: acharCargo(msg.guild, nivel[1]), nivel: n });
      }
      if (!ACOES.estrelas.includes(resto)) throw new ErroUsuario(USO.estrelas);
      return porMensagem('estrelas', msg, resto);
    },
    async suspender(msg, _resto, bruto) {
      const m = /^(?:<@!?)?(\d{17,20})>?\s+(\d{1,2})\s*(?:dias?\b|d\b)?\s*([\s\S]+)$/i.exec(bruto);
      if (!m) throw new ErroUsuario(USO.suspender);
      return porMensagem('mod', msg, 'suspender', { membro: { id: m[1] }, dias: Number(m[2]), motivo: m[3] });
    },
    async liberar(msg, _resto, bruto) {
      const m = /^(?:<@!?)?(\d{17,20})>?\s+([\s\S]+)$/.exec(bruto);
      if (!m) throw new ErroUsuario(USO.liberar);
      return porMensagem('mod', msg, 'liberar', { membro: { id: m[1] }, motivo: m[2] });
    },
    palavras: (msg) => comBotao(msg, t.telaAbrir('sta:palavras', 'Palavras proibidas')),
    registro: (msg) => comBotao(msg, t.telaAbrir('sta:registro', 'Registro da staff')),
  });

  /** Quem não é da staff não recebe resposta: para os outros, é só uma mensagem com ponto. */
  async function mensagem(msg) {
    if (msg.guildId !== config.guildId || msg.author.bot || msg.webhookId || msg.system || !msg.member || !msg.content) return;
    const p = lerPonto(msg.content);
    if (!p || !Object.hasOwn(PONTOS, p.nome) || !ehStaff(msg)) return;
    try {
      await PONTOS[p.nome](msg, p.resto, p.bruto);
    } catch (erro) {
      const conhecido = erro instanceof ErroUsuario;
      if (!conhecido) console.error('[staff]', p.nome, erro.message);
      await responder(msg, conhecido ? erro.message : 'Não consegui fazer isso aqui. Confira se posso enviar mensagens e anexar arquivos neste canal.').catch(() => {});
    }
  }

  // ---------- painel ----------
  const daStaff = (fn) => async (i, ...args) => { exigirStaff(i); await fn(i, ...args); };
  const aParte = (fn) => daStaff(async (i) => { await i.deferReply({ flags: SO_EU }); await i.editReply(await fn(i)); });
  /** Muda algo, atualiza o painel e conta o que houve só para quem clicou. */
  const noPainel = (fn) => daStaff(async (i) => {
    await i.deferUpdate();
    const frase = await fn(i);
    await i.editReply(await painel());
    await i.followUp({ content: frase, flags: SO_EU });
  });

  /** Roda um comando do "/" por um botão, com a resposta só para quem clicou, e atualiza o painel se ele for público. */
  async function porBotao(i, nome, sub, op = {}) {
    await rodar(nome, i, sub, op, { deferReply: () => i.deferReply({ flags: SO_EU }), editReply: (m) => i.editReply(m) });
    if (i.customId.startsWith('sta:fazer') && !i.message?.flags.has(SO_EU)) {
      const { attachments, ...tela } = await painel();
      await i.message?.edit?.(tela).catch(() => {}); // o painel pode ter sido apagado
    }
  }

  return {
    /** Os comandos do "/" são montados depois deste módulo. */
    usarBarras(comandos) { barras = comandos; },
    receber, mensagem, painel,
    /** Volta a usar a fonte guardada quando o bot liga. */
    async carregarFonte() { const bytes = await s.lerArquivo(FONTE); return bytes ? usarFonteDoTitulo(bytes) : false; },
    rotas: {
      testar: aParte((i) => cartao(i.member)),
      ligar: noPainel((i) => ligar(i.user.id, i.channel, i.guild.members.me)),
      desligar: noPainel((i) => desligar(i.user.id)),
      texto: daStaff(async (i) => i.showModal(t.formBoasVindas((await s.lerBoasVindas()).texto))),
      salvartexto: aParte(async (i) => { await s.definirTextoDasBoasVindas(i.user.id, i.fields.getTextInputValue('texto')); return cartao(i.member); }),
      fonte: daStaff(async (i) => {
        if (!ehDono(i)) throw new ErroUsuario('Só o dono do servidor troca a fonte.');
        await i.showModal(t.formFonte());
      }),
      salvarfonte: aParte(async (i) => {
        if (!ehDono(i)) throw new ErroUsuario('Só o dono do servidor troca a fonte.');
        const arquivo = i.fields.getUploadedFiles('arquivo', false)?.first();
        if (!arquivo) throw new ErroUsuario('Envie o arquivo da fonte.');
        if (arquivo.size > MAX_FONTE) throw new ErroUsuario('A fonte passa de 3 MB.');
        const bytes = await baixarDoDiscord(arquivo.url, { buscar, limite: MAX_FONTE });
        if (!usarFonteDoTitulo(bytes)) throw new ErroUsuario('Não consegui abrir essa fonte. Envie um arquivo TTF, OTF, WOFF ou WOFF2.');
        await s.guardarArquivo(FONTE, bytes);
        return cartao(i.member);
      }),
      fazer: daStaff(async (i, nome, sub) => {
        if (!Object.hasOwn(ACOES, nome) || !ACOES[nome].includes(sub)) throw new ErroUsuario('Esse botão é de uma versão antiga. Use .painel de novo.');
        await porBotao(i, nome, sub, nome === 'clubnet' && sub === 'ligar' ? { canal: canalDeTexto(i.channel) } : {});
      }),
      cargos: daStaff(async (i) => { await i.deferReply({ flags: SO_EU }); await i.editReply(t.telaCargosDeEntrada()); }),
      entrar: daStaff(async (i) => {
        const [pinguim, divisoria] = i.values.map((id) => i.guild.roles.cache.get(id)).filter(Boolean);
        if (!pinguim) throw new ErroUsuario('Esse cargo não existe mais. Escolha outro.');
        await porBotao(i, 'entrada', 'ligar', { pinguim, divisoria });
      }),
      palavras: daStaff(async (i) => i.showModal(t.formPalavras(await s.palavras()))),
      atendimentos: aParte(async () => t.telaTickets(await s.ticketsAbertos())),
      registro: aParte(async () => t.telaRegistro(await s.lerRegistro())),
    },
  };
}
