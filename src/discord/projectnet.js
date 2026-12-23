import { createCanvas, loadImage } from '@napi-rs/canvas';
import { AttachmentBuilder, EmbedBuilder, PermissionFlagsBits } from 'discord.js';
import { ErroUsuario } from '../erros.js';
import { conferirImagem } from '../imagens/index.js';
import { seguro } from './telas.js';

// A mesma cópia do Internet Archive que o Archiverse mostra.
const ARQUIVO = 'https://web.archive.org/web/20171014154111im_/';
const MAX = 2 * 1024 * 1024;
const PRECISA = { ViewChannel: 'Ver canal', SendMessages: 'Enviar mensagens', EmbedLinks: 'Inserir links', AttachFiles: 'Anexar arquivos' };

const MIN = 60_000;

/** O Internet Archive inteiro falhou, não só um desenho. `espera`: quanto tempo deixar ele em paz. */
class ForaDoAr extends Error {
  constructor(motivo, espera, recusou = false) { super(motivo); this.espera = espera; this.recusou = recusou; }
}

/** Traduz a falha. Insistir depois de um 429 aumenta o bloqueio, então a espera é longa. */
function conferirResposta(r) {
  if (r.ok) return;
  if (r.status === 429 || r.status === 403) {
    const pedido = Number(r.headers.get('retry-after')) * 1000 || 0;
    throw new ForaDoAr(`recusou o pedido (erro ${r.status}${r.status === 429 ? ', muitos acessos vindos deste servidor' : ''})`, Math.min(24 * 60 * MIN, Math.max(60 * MIN, pedido)), true);
  }
  if (r.status >= 500) throw new ForaDoAr(`está com problemas (erro ${r.status})`, 15 * MIN);
  throw new Error(`desenho não encontrado (${r.status})`);
}
function semResposta(erro) {
  const codigo = erro.cause?.code ?? erro.code ?? '';
  if (['TimeoutError', 'AbortError'].includes(erro.name) || /TIMEOUT|TIMEDOUT/.test(codigo)) return new ForaDoAr('demorou demais para responder', 15 * MIN);
  if (/REFUSED|RESET/.test(codigo)) return new ForaDoAr(`recusou a conexão (${codigo})`, 60 * MIN, true);
  return new ForaDoAr(`não pôde ser acessado (${codigo || erro.message})`, 15 * MIN);
}

/** Posta desenhos do Miiverse. `acharCanal(id)` devolve o canal do Discord. */
export function criarProjectNet({ s, acharCanal, buscar = fetch }) {
  let enviando = false;
  let esperarAte = 0;
  let recusouAte = 0;

  async function baixar(url) {
    let r;
    try {
      r = await buscar(ARQUIVO + url, { signal: AbortSignal.timeout(45_000), headers: { 'user-agent': 'Robbie (bot do Project Club; github.com/MrPinguimBr/projectclubbot)' } });
    } catch (erro) { throw semResposta(erro); }
    try { conferirResposta(r); } catch (erro) { await r.body?.cancel().catch(() => {}); throw erro; }
    const partes = [];
    let total = 0;
    try {
      for await (const p of r.body) {
        total += p.length;
        if (total > MAX) break;
        partes.push(p);
      }
    } catch (erro) { throw semResposta(erro); }
    if (total > MAX) throw new Error('imagem grande demais');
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
    if (Date.now() < recusouAte) throw new ErroUsuario(`O Internet Archive recusou o último pedido. Para não piorar o bloqueio, volto a tentar <t:${Math.ceil(recusouAte / 1000)}:R>.`);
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
        try { png = await emoldurar(await baixar(d.imagem)); } catch (erro) {
          if (!(erro instanceof ForaDoAr)) { console.error(`[project net] pulei ${d.id}: ${erro.message}`); continue; }
          esperarAte = Date.now() + erro.espera;
          if (erro.recusou) recusouAte = esperarAte;
          throw new ErroUsuario(`O Internet Archive ${erro.message}. Tento de novo sozinho <t:${Math.ceil(esperarAte / 1000)}:R>.`);
        }
        await canal.send(montar(d, png));
        await s.desenhoEnviado();
        return;
      }
      throw new ErroUsuario('Os últimos 5 desenhos não abriram. Os motivos estão no log do bot. Tento outros em 5 minutos.');
    } finally {
      enviando = false;
    }
  }

  /** Chamado a cada minuto. Se falhar, espera 5 minutos para não insistir. */
  async function conferirHora() {
    if (enviando || Date.now() < esperarAte) return;
    const canal = await s.canalDaVez();
    if (!canal) return;
    try { await enviar(canal); } catch (erro) { esperarAte = Math.max(esperarAte, Date.now() + 5 * MIN); throw erro; }
  }
  return { enviar, faltaNoCanal, conferirHora };
}
