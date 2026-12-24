// Nível, barra de XP, moedas e gemas.
import { readFileSync } from 'node:fs';
import { loadImage } from '@napi-rs/canvas';
import { encaixe } from './enfeites.js';
import { fonte } from './fontes.js';

export const ALTURA_FAIXA = 88;

/** 1.234 inteiro; a partir de 100 mil, abreviado: 1,2 mi. */
export const numero = (n) => (n < 100_000 ? n.toLocaleString('pt-BR') : new Intl.NumberFormat('pt-BR', { notation: 'compact', maximumFractionDigits: 1 }).format(n));

// Artes do dono do servidor. Para trocar, substitua os arquivos em src/render/icones.
const icone = (nome) => loadImage(readFileSync(new URL(`./icones/${nome}.png`, import.meta.url)));
const ICONES = { moedas: await icone('moedas'), gemas: await icone('gemas') };

/** Desenha a moeda ou a gema inteira, centralizada em (x, y), dentro de um quadrado de lado t. */
export function desenharIcone(c, qual, x, y, t) {
  const img = ICONES[qual];
  const { w, h } = encaixe(img, t, t);
  c.save();
  c.imageSmoothingEnabled = true;
  c.imageSmoothingQuality = 'high';
  c.drawImage(img, x - w / 2, y - h / 2, w, h);
  c.restore();
}

export function desenharBarra(c, x, y, w, h, { noNivel, precisa }, { cores, caixa }) {
  const raio = Math.min(h / 2, caixa.raio);
  c.save();
  c.beginPath(); c.roundRect(x, y, w, h, raio);
  c.save();
  c.clip();
  c.globalAlpha = 0.18; c.fillStyle = cores.texto; c.fillRect(x, y, w, h);
  c.globalAlpha = 1; c.fillStyle = cores.destaque; c.fillRect(x, y, w * Math.min(1, noNivel / precisa), h);
  c.restore();
  c.strokeStyle = cores.borda; c.lineWidth = 2; c.stroke();
  c.restore();
}

/** Faixa do formato clássico: nível e barra à esquerda, moedas e gemas à direita. */
export function desenharFaixa(c, x, y, w, p, { nivel, carteira }) {
  const pad = 24;
  const lado = 156;
  c.save();
  c.textBaseline = 'middle';
  if (nivel) {
    const larg = w - pad * 2 - lado * 2 - 14;
    c.font = fonte(p.fonteTitulo, 28, true);
    c.fillStyle = p.cores.titulo;
    c.fillText(`Nível ${nivel.nivel}`, x + pad, y + 29);
    c.textAlign = 'right';
    c.font = fonte(p.fonteTexto, 19);
    c.fillStyle = p.cores.texto;
    c.fillText(`${numero(nivel.noNivel)} de ${numero(nivel.precisa)} XP`, x + pad + larg, y + 30);
    desenharBarra(c, x + pad, y + 50, larg, 18, nivel, p);
  }
  c.textAlign = 'left';
  // Sem nível, as duas ficam à esquerda.
  const inicio = nivel ? x + w - pad - lado * 2 + 14 : x + pad;
  ['moedas', 'gemas'].forEach((qual, i) => {
    const px = inicio + i * lado;
    desenharIcone(c, qual, px + 21, y + ALTURA_FAIXA / 2, 42);
    c.fillStyle = p.cores.texto;
    c.font = fonte(p.fonteTexto, 24, true);
    c.fillText(numero(carteira[qual]), px + 52, y + 33);
    c.font = fonte(p.fonteTexto, 17);
    c.fillText(qual, px + 52, y + 59);
  });
  c.restore();
}
