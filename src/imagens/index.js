import { createCanvas, loadImage } from '@napi-rs/canvas';
import { ErroUsuario } from '../erros.js';

export const MAX_BYTES = 8 * 1024 * 1024;
const MAX_PIXELS = 25_000_000;
const MAX_LADO = 1200;
const HOSTS = new Set(['cdn.discordapp.com', 'media.discordapp.net']);

/** Lê formato e tamanho direto dos bytes, antes de abrir a imagem inteira na memória. */
export function inspecionar(b) {
  if (b.length > 33 && b.readUInt32BE(0) === 0x89504e47 && b.toString('latin1', 12, 16) === 'IHDR') {
    let animada = false;
    for (let i = 8; i + 8 <= b.length; i += 12 + b.readUInt32BE(i)) {
      const tipo = b.toString('latin1', i + 4, i + 8);
      if (tipo === 'acTL') animada = true;
      if (tipo === 'IDAT' || tipo === 'IEND') break;
    }
    return { tipo: 'png', largura: b.readUInt32BE(16), altura: b.readUInt32BE(20), animada };
  }
  if (b.length > 4 && b[0] === 0xff && b[1] === 0xd8) {
    let i = 2;
    while (i + 9 < b.length) {
      if (b[i] !== 0xff) return null;
      const m = b[i + 1];
      if (m === 0xff) { i++; continue; }
      if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) {
        return { tipo: 'jpg', altura: b.readUInt16BE(i + 5), largura: b.readUInt16BE(i + 7), animada: false };
      }
      const tamanho = b.readUInt16BE(i + 2);
      if (tamanho < 2) return null;
      i += 2 + tamanho;
    }
    return null;
  }
  if (b.length > 30 && b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP') {
    const f = b.toString('latin1', 12, 16);
    if (f === 'VP8X') return { tipo: 'webp', largura: b.readUIntLE(24, 3) + 1, altura: b.readUIntLE(27, 3) + 1, animada: Boolean(b[20] & 2) };
    if (f === 'VP8L') {
      const v = b.readUInt32LE(21);
      return { tipo: 'webp', largura: (v & 0x3fff) + 1, altura: ((v >>> 14) & 0x3fff) + 1, animada: false };
    }
    if (f === 'VP8 ') return { tipo: 'webp', largura: b.readUInt16LE(26) & 0x3fff, altura: b.readUInt16LE(28) & 0x3fff, animada: false };
  }
  return null;
}

/** Recusa o que não é imagem parada, ou é grande demais, antes de abrir. */
export function conferirImagem(bytes, maxPixels = MAX_PIXELS) {
  if (bytes.length > MAX_BYTES) throw new ErroUsuario('A imagem passa de 8 MB. Envie uma menor.');
  const info = inspecionar(bytes);
  if (!info) throw new ErroUsuario('Envie uma imagem PNG, JPG ou WebP.');
  if (info.animada) throw new ErroUsuario('Imagens animadas ainda não funcionam aqui. Envie uma parada.');
  if (!info.largura || !info.altura || info.largura * info.altura > maxPixels) {
    throw new ErroUsuario(`Essa imagem é grande demais. O limite é ${maxPixels / 1_000_000} megapixels.`);
  }
}

/** Confere, reduz e regrava. Regravar descarta localização e outros dados escondidos na foto. */
export async function prepararImagem(bytes, { quadrado, caber } = {}) {
  conferirImagem(bytes);
  try {
    const img = await loadImage(bytes);
    if (quadrado) {
      const lado = Math.min(img.width, img.height);
      const q = createCanvas(quadrado, quadrado);
      q.getContext('2d').drawImage(img, (img.width - lado) / 2, (img.height - lado) / 2, lado, lado, 0, 0, quadrado, quadrado);
      return await q.encode('webp', 88);
    }
    // "caber" é [largura, altura]: reduz sem cortar e mantém a transparência.
    const escala = caber ? Math.min(1, caber[0] / img.width, caber[1] / img.height) : Math.min(1, MAX_LADO / Math.max(img.width, img.height));
    const c = createCanvas(Math.max(1, Math.round(img.width * escala)), Math.max(1, Math.round(img.height * escala)));
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return await c.encode('webp', 86);
  } catch {
    throw new ErroUsuario('Não consegui abrir essa imagem. Ela pode estar corrompida.');
  }
}

/** Só baixa dos servidores do Discord, sem seguir redirecionamento e sem passar do limite. */
export async function baixarDoDiscord(url, { limite = MAX_BYTES, buscar = fetch } = {}) {
  const u = new URL(url);
  if (u.protocol !== 'https:' || !HOSTS.has(u.hostname)) throw new ErroUsuario('Envie a imagem pelo próprio Discord.');
  const r = await buscar(u, { redirect: 'error', signal: AbortSignal.timeout(10_000) });
  if (!r.ok) throw new ErroUsuario('O Discord não entregou a imagem. Tente enviar de novo.');
  const partes = [];
  let total = 0;
  for await (const parte of r.body) {
    total += parte.length;
    if (total > limite) throw new ErroUsuario('A imagem passa de 8 MB. Envie uma menor.');
    partes.push(parte);
  }
  return Buffer.concat(partes);
}
