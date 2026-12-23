import { createCanvas, loadImage } from '@napi-rs/canvas';
import { AttachmentBuilder, EmbedBuilder, PermissionFlagsBits } from 'discord.js';
import { ErroUsuario } from '../erros.js';
import { seguro } from './telas.js';

const PRECISA = { ViewChannel: 'Ver canal', SendMessages: 'Enviar mensagens', EmbedLinks: 'Inserir links', AttachFiles: 'Anexar arquivos' };

/** Aumenta sem borrar e põe uma margem branca, para o traço aparecer no tema escuro. */
async function emoldurar(bytes) {
  const img = await loadImage(bytes);
  const c = createCanvas(img.width * 3 + 40, img.height * 3 + 40);
  const x = c.getContext('2d');
  x.fillStyle = '#ffffff';
  x.fillRect(0, 0, c.width, c.height);
  x.imageSmoothingEnabled = false;
  x.drawImage(img, 20, 20, img.width * 3, img.height * 3);
  return c.encode('png');
}

function montar(d, png) {
  const e = new EmbedBuilder()
    .setColor(0x5fb336)
    .setAuthor({ name: 'Project Net' })
    .setTitle(d.comunidade.slice(0, 200) || 'Miiverse')
    .setDescription(d.autor ? `Desenho de **${seguro(d.autor)}** no Miiverse` : 'Desenho do Miiverse, de autor desconhecido')
    .setImage('attachment://desenho.png')
    .setFooter({ text: d.data ? d.data.toLocaleDateString('pt-BR', { dateStyle: 'long', timeZone: 'UTC' }) : 'Miiverse, 2012 a 2017' });
  if (d.id) e.setURL(`https://archiverse.pretendo.network/posts/${d.id}`);
  return { embeds: [e], files: [new AttachmentBuilder(png, { name: 'desenho.png', description: `Desenho do Miiverse${d.comunidade ? ` em ${d.comunidade}` : ''}`.slice(0, 200) })] };
}

/** Posta desenhos do Miiverse. `acharCanal(id)` devolve o canal do Discord. */
export function criarProjectNet({ s, acharCanal }) {
  let enviando = false;
  let esperarAte = 0;

  /** O que falta para o bot conseguir postar no canal. */
  function faltaNoCanal(canal) {
    const pode = canal.permissionsFor(canal.guild.members.me);
    return Object.entries(PRECISA).filter(([p]) => !pode?.has(PermissionFlagsBits[p])).map(([, nome]) => nome);
  }

  async function enviar(id) {
    if (enviando) throw new ErroUsuario('Já estou mandando um desenho. Espere alguns segundos.');
    enviando = true;
    try {
      const canal = await acharCanal(id).catch(() => null);
      if (!canal) throw new ErroUsuario('Não encontrei o canal do Project Net. Ligue de novo e escolha outro.');
      const falta = faltaNoCanal(canal);
      if (falta.length) throw new ErroUsuario(`Preciso destas permissões em <#${id}>: ${falta.join(', ')}.`);
      const d = await s.proximoDesenho();
      await canal.send(montar(d, await emoldurar(d.imagem)));
      await s.desenhoEnviado();
    } finally {
      enviando = false;
    }
  }

  /** Chamado a cada minuto. Se falhar, espera 5 minutos para não encher o log. */
  async function conferirHora() {
    if (enviando || Date.now() < esperarAte) return;
    const canal = await s.canalDaVez();
    if (!canal) return;
    try { await enviar(canal); } catch (erro) { esperarAte = Date.now() + 5 * 60_000; throw erro; }
  }
  return { enviar, faltaNoCanal, conferirHora };
}
