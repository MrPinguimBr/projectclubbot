import { readFileSync } from 'node:fs';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { carregarFontes, fonte, fonteDoTitulo } from './fontes.js';
import { encurtar, separar } from './texto.js';

const FUNDO = new URL('./fundos/boasvindas.webp', import.meta.url);
const MADEIRA = '#3a2113';

/** Contorno grosso por fora e letra branca por cima, para ler em qualquer parte do desenho. */
function letreiro(c, texto, x, y, grossura) {
  c.lineJoin = 'round'; c.strokeStyle = MADEIRA; c.lineWidth = grossura; c.strokeText(texto, x, y);
  c.fillStyle = '#ffffff'; c.fillText(texto, x, y);
}

export async function desenharBoasVindas({ nome, avatar }) {
  carregarFontes();
  const fundo = await loadImage(readFileSync(FUNDO));
  const [L, A] = [fundo.width, fundo.height];
  const tela = createCanvas(L, A);
  const c = tela.getContext('2d');
  c.drawImage(fundo, 0, 0);

  // Foto: dois cantos retos e dois redondos.
  const lado = 400;
  const [x, y] = [L - lado - 48, A - lado - 44];
  const forma = () => { c.beginPath(); c.roundRect(x, y, lado, lado, [0, 74, 0, 74]); };
  const foto = avatar && await loadImage(avatar).catch(() => null);
  c.save(); forma(); c.clip();
  c.fillStyle = foto ? '#ffffff' : '#2f6f9f'; c.fillRect(x, y, lado, lado);
  if (foto) {
    const k = Math.max(lado / foto.width, lado / foto.height);
    c.drawImage(foto, x + (lado - foto.width * k) / 2, y + (lado - foto.height * k) / 2, foto.width * k, foto.height * k);
  } else {
    c.fillStyle = '#ffffff'; c.font = fonte('cartaz', 230); c.textAlign = 'center';
    c.fillText((separar(nome)[0] ?? '?').toUpperCase(), x + lado / 2, y + lado / 2 + 78); c.textAlign = 'left';
  }
  c.restore();
  forma(); c.strokeStyle = MADEIRA; c.lineWidth = 12; c.stroke();

  c.textBaseline = 'alphabetic';
  c.font = fonteDoTitulo(144);
  letreiro(c, 'Boas-Vindas', 44, A - 142, 24);
  let tam = 84;
  while ((c.font = fonteDoTitulo(tam)) && tam > 60 && c.measureText(nome).width > x - 100) tam -= 4;
  letreiro(c, encurtar(c, nome, x - 100), 48, A - 44, 18);
  return tela.encode('jpeg', 92);
}
