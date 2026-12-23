import { createCanvas, loadImage } from '@napi-rs/canvas';
import { AttachmentBuilder, EmbedBuilder, PermissionFlagsBits } from 'discord.js';
import { ErroUsuario } from '../erros.js';
import { conferirImagem } from '../imagens/index.js';
import { seguro } from './telas.js';

// A mesma cópia do Internet Archive que o Archiverse mostra.
const ARQUIVO = 'https://web.archive.org/web/20171014154111im_/';
const MAX = 2 * 1024 * 1024;
const PRECISA = { ViewChannel: 'Ver canal', SendMessages: 'Enviar mensagens', EmbedLinks: 'Inserir links', AttachFiles: 'Anexar arquivos' };

/** Posta desenhos do Miiverse. `acharCanal(id)` devolve o canal do Discord. */
export function criarProjectNet({ s, acharCanal, buscar = fetch }) {
  let enviando = false;
  let esperarAte = 0;

  async function baixar(url) {
    const r = await buscar(ARQUIVO + url, { signal: AbortSignal.timeout(30_000), headers: { 'user-agent': 'Robbie (bot do Project Club; github.com/MrPinguimBr/projectclubbot)' } });
    if (!r.ok) { await r.body?.cancel(); throw new Error(`o Internet Archive respondeu ${r.status}`); }
    const partes = [];
    let total = 0;
    for await (const p of r.body) {
      total += p.length;
      if (total > MAX) throw new Error('imagem grande demais');
      partes.push(p);
    }
    return Buffer.concat(partes);
  }

  /** Aumenta sem borrar e põe fundo branco, para o traço aparecer no tema escuro. */
  async function emoldurar(bytes) {
    conferirImagem(bytes, 2_000_000);
    const img = await loadImage(bytes);
    const k = Math.max(1, Math.floor(960 / img.width));
    const c = createCanvas(img.width * k + 40, img.height * k + 40);
    const x = c.getContext('2d');
    x.fillStyle = '#ffffff';
    x.fillRect(0, 0, c.width, c.height);
    x.imageSmoothingEnabled = false;
    x.drawImage(img, 20, 20, img.width * k, img.height * k);
    return c.encode('png');
  }

  const montar = (d, png) => ({
    embeds: [new EmbedBuilder()
      .setColor(0x5fb336)
      .setAuthor({ name: 'Project Net' })
      .setTitle(d.comunidade.slice(0, 200))
      .setURL(`https://archiverse.pretendo.network/posts/${d.id}`)
      .setDescription(`Desenho de **${seguro(d.autor)}** no Miiverse`)
      .setImage('attachment://desenho.png')
      .setFooter({ text: `${d.data.toLocaleDateString('pt-BR', { dateStyle: 'long', timeZone: 'UTC' })} · Archiverse e Internet Archive` })],
    files: [new AttachmentBuilder(png, { name: 'desenho.png', description: `Desenho de ${d.autor} em ${d.comunidade}`.slice(0, 200) })],
  });

  /** O que falta para o bot conseguir postar no canal. */
  function faltaNoCanal(canal) {
    const pode = canal.permissionsFor(canal.guild.members.me);
    return Object.entries(PRECISA).filter(([p]) => !pode?.has(PermissionFlagsBits[p])).map(([, nome]) => nome);
  }

  async function enviar(id) {
    if (enviando) throw new ErroUsuario('Já estou buscando um desenho. Espere alguns segundos.');
    enviando = true;
    try {
      const canal = await acharCanal(id).catch(() => null);
      if (!canal) throw new ErroUsuario('Não encontrei o canal do Project Net. Ligue de novo e escolha outro.');
      const falta = faltaNoCanal(canal);
      if (falta.length) throw new ErroUsuario(`Preciso destas permissões em <#${id}>: ${falta.join(', ')}.`);
      // Alguns desenhos não foram salvos no arquivo: tenta os próximos.
      for (let n = 0; n < 5; n++) {
        const d = await s.proximoDesenho();
        let png;
        try { png = await emoldurar(await baixar(d.imagem)); } catch (erro) { console.error(`[project net] pulei ${d.id}: ${erro.message}`); continue; }
        await canal.send(montar(d, png));
        await s.desenhoEnviado();
        return;
      }
      throw new ErroUsuario('O Internet Archive não respondeu agora. Vou tentar de novo sozinho em alguns minutos.');
    } finally {
      enviando = false;
    }
  }

  /** Chamado a cada minuto. Se falhar, espera 5 minutos para não insistir. */
  async function conferirHora() {
    if (enviando || Date.now() < esperarAte) return;
    const canal = await s.canalDaVez();
    if (!canal) return;
    try { await enviar(canal); } catch (erro) { esperarAte = Date.now() + 5 * 60_000; throw erro; }
  }
  return { enviar, faltaNoCanal, conferirHora };
}
