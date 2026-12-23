// Nível, barra de XP, moedas e gemas.
import { bola, pinta } from './artes.js';
import { fonte } from './fontes.js';

export const ALTURA_FAIXA = 88;

/** 1.234 inteiro; a partir de 100 mil, abreviado: 1,2 mi. */
export const numero = (n) => (n < 100_000 ? n.toLocaleString('pt-BR') : new Intl.NumberFormat('pt-BR', { notation: 'compact', maximumFractionDigits: 1 }).format(n));

function moeda(c) {
  bola(c, 0, 0, 44); pinta(c, '#b9770e'); bola(c, 0, -3, 42); pinta(c, '#ffc933'); bola(c, 0, -3, 32); pinta(c, '#f0a91b'); bola(c, 0, -3, 28); pinta(c, '#ffd95c');
  c.fillStyle = '#b9770e'; c.beginPath(); c.roundRect(-6, -21, 12, 36, 4); c.fill();
}
function gema(c) {
  const faces = [
    ['#2bb8e6', [-44, -10, -24, -36, -14, -10]], ['#8fe9ff', [-24, -36, 0, -36, -14, -10]], ['#5fd6f7', [0, -36, 14, -10, -14, -10]], ['#8fe9ff', [0, -36, 24, -36, 14, -10]], ['#2bb8e6', [24, -36, 44, -10, 14, -10]],
    ['#1a94c4', [-44, -10, -14, -10, 0, 42]], ['#43c8ee', [-14, -10, 14, -10, 0, 42]], ['#1580ad', [14, -10, 44, -10, 0, 42]],
  ];
  for (const [cor, p] of faces) { c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath(); c.strokeStyle = cor; c.lineWidth = 1.5; c.lineJoin = 'round'; c.stroke(); pinta(c, cor); }
}
/** Desenha a moeda ou a gema centralizada em (x, y), com o tamanho t. */
export function desenharIcone(c, qual, x, y, t) {
  c.save();
  c.translate(x, y);
  c.scale(t / 96, t / 96);
  (qual === 'moedas' ? moeda : gema)(c);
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
