import { ActionRowBuilder, ButtonBuilder, ButtonStyle, ChannelType, EmbedBuilder, MessageFlags, PermissionFlagsBits, StringSelectMenuBuilder } from 'discord.js';
import { ErroUsuario } from '../erros.js';
import { criarFontes } from '../musica/fontes.js';
import { MAX_FILA, criarJukebox } from '../musica/jukebox.js';
import { seguro } from './telas.js';

const SO_EU = MessageFlags.Ephemeral;
const ROXO = 0x8a2be2;
const ATUALIZAR = 15_000;
const VOLUMES = [10, 25, 50, 75, 100, 125, 150];

export function relogio(s) {
  if (s === null || s === undefined) return '?';
  const [h, m, x] = [Math.floor(s / 3600), Math.floor(s / 60) % 60, String(Math.floor(s) % 60).padStart(2, '0')];
  return h ? `${h}:${String(m).padStart(2, '0')}:${x}` : `${m}:${x}`;
}
const nomeDe = (f) => {
  const nome = seguro(`${f.titulo} - ${f.artista}`);
  return f.link ? `**[${nome.replace(/[[\]]/g, '')}](${f.link})**` : `**${nome}**`;
};
function progresso(agora, total) {
  if (!total) return relogio(agora);
  const n = Math.min(20, Math.round((agora / total) * 20));
  return `${relogio(Math.min(agora, total))} ${'▰'.repeat(n)}${'▱'.repeat(20 - n)} ${relogio(total)}`;
}
const botao = (id, emoji, estilo, rotulo) => {
  const b = new ButtonBuilder().setCustomId(`mus:${id}`).setEmoji(emoji).setStyle(estilo);
  return rotulo ? b.setLabel(rotulo) : b;
};

export function telaAdicionada(f, antes) {
  const e = new EmbedBuilder().setColor(ROXO).setTitle('➕ | Adicionado à fila').setDescription(nomeDe(f)).addFields(
    { name: '⏱️ | Duração', value: relogio(f.duracao), inline: true },
    { name: '📍 | Posição', value: antes ? String(antes) : 'Tocando agora', inline: true },
    { name: '🎵 | Pedido por', value: `<@${f.pedidoPor}>`, inline: true });
  return { embeds: [f.capa ? e.setThumbnail(f.capa) : e] };
}

export function telaJukebox({ atual: f, fila, volume, repetir, pausada, segundos }) {
  const e = new EmbedBuilder().setColor(ROXO).setTitle(pausada ? '⏸️ | Pausada' : '🎵 | Tocando agora').setDescription(nomeDe(f)).addFields(
    { name: '⏱️ | Duração', value: relogio(f.duracao), inline: true },
    { name: '🔊 | Volume', value: `${volume}%`, inline: true },
    { name: '🔁 | Repetir', value: { nada: '❌ Desligado', música: '🔂 Esta música', fila: '🔁 A fila toda' }[repetir], inline: true },
    { name: '🎧 | Pedido por', value: `<@${f.pedidoPor}>`, inline: true },
    { name: '📜 | Fila', value: fila.length === 1 ? '1 música' : `${fila.length} músicas`, inline: true },
    { name: '📊 | Progresso', value: progresso(segundos, f.duracao) },
  ).setFooter({ text: `Use os botões abaixo para controlar a música! · ${f.fonte}` });
  return {
    embeds: [f.capa ? e.setThumbnail(f.capa) : e],
    components: [new ActionRowBuilder().addComponents(
      botao('alternar', pausada ? '▶️' : '⏸️', ButtonStyle.Primary), botao('pular', '⏭️', ButtonStyle.Primary), botao('parar', '⏹️', ButtonStyle.Danger),
      botao('fila', '📋', ButtonStyle.Secondary), botao('volume', '🔊', ButtonStyle.Secondary),
    ), new ActionRowBuilder().addComponents(botao('repetir', '🔁', ButtonStyle.Secondary, 'Repetir'))],
  };
}
const TELA_FIM = { embeds: [new EmbedBuilder().setColor(ROXO).setTitle('🎵 | A fila acabou').setDescription('Peça outra música com /tocar.')], components: [] };

export function telaFila({ atual, fila }) {
  const linhas = [];
  let n = 0;
  for (const f of fila) {
    const l = `${n + 1}. ${nomeDe(f)} (${relogio(f.duracao)})`;
    if (linhas.join('\n').length + l.length > 3300) break;
    linhas.push(l);
    n++;
  }
  if (n < fila.length) linhas.push(`…e mais ${fila.length - n}.`);
  return { embeds: [new EmbedBuilder().setColor(ROXO).setTitle(`📋 | Fila (${fila.length} de ${MAX_FILA})`)
    .setDescription([atual ? `**Agora:** ${nomeDe(atual)}` : 'Nada tocando.', linhas.join('\n') || 'Nenhuma música na espera.'].join('\n\n'))] };
}

/** Liga a jukebox ao Discord: comandos, botões e a mensagem que se atualiza sozinha. */
export function criarControleDeMusica({ s, fontes = criarFontes(), criar = criarJukebox, intervalo = ATUALIZAR }) {
  let mural = null; // canal de texto onde o painel aparece
  let painel = null; // a mensagem da jukebox
  let fazendo = false;
  let pendente = null;
  let tique = null;

  const jukebox = criar({ mudou: (motivo) => desenhar(motivo) });

  /** Uma edição por vez. Se vierem várias juntas, só a última importa. */
  async function desenhar(motivo) {
    pendente = pendente === 'faixa' ? 'faixa' : motivo;
    if (fazendo) return;
    fazendo = true;
    try {
      while (pendente) {
        const qual = pendente;
        pendente = null;
        const e = jukebox.estado();
        clearInterval(tique);
        if (!e.atual) {
          await painel?.edit(TELA_FIM).catch(() => {});
          painel = null;
        } else {
          const tela = { ...telaJukebox(e), allowedMentions: { parse: [] } };
          // Música nova vai para o fim do chat; o resto só atualiza a mesma mensagem.
          if (qual === 'faixa' || !painel) {
            const antiga = painel;
            painel = null;
            painel = await mural.send(tela);
            await antiga?.delete().catch(() => {});
          } else await painel.edit(tela);
          tique = setInterval(() => { if (!jukebox.estado().pausada) desenhar('tempo'); }, intervalo).unref();
        }
      }
    } catch (erro) {
      console.error('[jukebox] não consegui atualizar a mensagem:', erro.message);
      painel = null;
    } finally { fazendo = false; }
  }

  function salaDe(i) {
    const sala = i.member.voice?.channel;
    if (!sala) throw new ErroUsuario('Entre em uma call primeiro.');
    if (sala.type !== ChannelType.GuildVoice) throw new ErroUsuario('Só toco em calls normais, não em palcos.');
    return sala;
  }
  /** Só mexe na música quem está ouvindo. */
  function exigirNaSala(i) {
    const { sala } = jukebox.estado();
    if (!sala) throw new ErroUsuario('Não tem nada tocando agora.');
    if (i.member.voice?.channelId !== sala.id) throw new ErroUsuario(`Entre em <#${sala.id}> para controlar a música.`);
  }

  const comandos = {
    async tocar(i) {
      await i.deferReply();
      await s.exigirAtivo(i.user.id);
      const sala = salaDe(i);
      const eu = i.guild.members.me;
      const pode = sala.permissionsFor(eu);
      const falta = Object.entries({ ViewChannel: 'Ver canal', Connect: 'Conectar', Speak: 'Falar' }).filter(([p]) => !pode?.has(PermissionFlagsBits[p])).map(([, n]) => n);
      if (falta.length) throw new ErroUsuario(`Preciso destas permissões em <#${sala.id}>: ${falta.join(', ')}.`);
      const noTexto = i.channel?.permissionsFor(eu);
      if (!['ViewChannel', 'SendMessages', 'EmbedLinks'].every((p) => noTexto?.has(PermissionFlagsBits[p]))) throw new ErroUsuario('Neste canal eu não posso mandar o painel. Preciso de Ver canal, Enviar mensagens e Inserir links.');
      const arquivo = i.options.getAttachment('arquivo');
      const texto = i.options.getString('musica');
      if (!arquivo && !texto) throw new ErroUsuario('Escreva o nome da música ou envie um MP3 em **arquivo**.');
      const faixa = { ...(arquivo ? fontes.doArquivo(arquivo) : await fontes.escolher(texto)), pedidoPor: i.user.id };
      if (!jukebox.estado().sala) mural = i.channel;
      const antes = await jukebox.adicionar(sala, faixa);
      await i.editReply({ ...telaAdicionada(faixa, antes), allowedMentions: { parse: [] } });
    },
    async jukebox(i) {
      await i.deferReply({ flags: SO_EU });
      exigirNaSala(i);
      mural = i.channel;
      await desenhar('faixa');
      await i.editReply({ content: 'Trouxe a jukebox para cá.' });
    },
  };

  const mexer = (fn) => async (i) => { await i.deferUpdate(); exigirNaSala(i); fn(); };
  const rotas = {
    alternar: mexer(() => jukebox.alternar()),
    pular: mexer(() => jukebox.pular()),
    parar: mexer(() => jukebox.parar()),
    repetir: mexer(() => jukebox.trocarRepeticao()),
    fila: async (i) => { await i.reply({ ...telaFila(jukebox.estado()), flags: SO_EU }); },
    async volume(i) {
      exigirNaSala(i);
      const { volume } = jukebox.estado();
      await i.reply({
        flags: SO_EU, content: 'O volume vale para todo mundo na call.',
        components: [new ActionRowBuilder().addComponents(new StringSelectMenuBuilder().setCustomId('mus:nivel').setPlaceholder('Escolha o volume')
          .addOptions(VOLUMES.map((v) => ({ label: `${v}%`, value: String(v), default: v === volume }))))],
      });
    },
    async nivel(i) {
      await i.deferUpdate();
      exigirNaSala(i);
      jukebox.mudarVolume(Number(i.values[0]));
      await i.editReply({ content: `Volume em ${i.values[0]}%.`, components: [] });
    },
  };

  /** Sugestões enquanto a pessoa digita. Sem resposta a tempo, mostra nada. */
  async function sugerir(i) {
    const texto = i.options.getFocused().trim();
    let lista = [];
    if (texto.length >= 2 && !/^https?:/i.test(texto)) lista = await fontes.procurar(texto).catch(() => []);
    const cortar = (t) => ([...t].length > 100 ? `${[...t].slice(0, 99).join('')}…` : t);
    await i.respond(lista.map((f) => ({ name: cortar(`${f.titulo} - ${f.artista} (${relogio(f.duracao)})`), value: `audius:${f.id}` }))).catch(() => {});
  }
  return { comandos, rotas, sugerir, conferirSala: jukebox.conferirSala, parar: jukebox.parar };
}
