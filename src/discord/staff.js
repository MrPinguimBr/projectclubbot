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
  return m && { nome: simples(m[1]).replaceAll('-', ''), resto: simples(m[2] ?? '').trim() };
}

/** Comandos com ponto, painel da staff e boas-vindas. */
export function criarStaff({ s, galeria, config, buscar = fetch, agora = Date.now }) {
  const ehStaff = (x) => Boolean(x.member?.roles.cache.has(config.staffRoleId) || (x.memberPermissions ?? x.member?.permissions)?.has(PermissionFlagsBits.ManageGuild));
  const ehDono = (i) => i.user.id === (config.donoId ?? i.guild.ownerId);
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

  // ---------- comandos com ponto ----------
  const responder = (msg, content) => msg.reply({ content, allowedMentions: { parse: [], repliedUser: false } });
  const painel = async () => t.telaPainelDaStaff(await s.lerBoasVindas());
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
  PONTOS.staff = PONTOS.painel;

  /** Quem não é da staff não recebe resposta: para os outros, é só uma mensagem com ponto. */
  async function mensagem(msg) {
    if (msg.guildId !== config.guildId || msg.author.bot || msg.webhookId || msg.system || !msg.member || !msg.content) return;
    const p = lerPonto(msg.content);
    if (!p || !Object.hasOwn(PONTOS, p.nome) || !ehStaff(msg)) return;
    try {
      await PONTOS[p.nome](msg, p.resto);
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

  return {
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
      atendimentos: aParte(async () => t.telaTickets(await s.ticketsAbertos())),
      registro: aParte(async () => t.telaRegistro(await s.lerRegistro())),
    },
  };
}
