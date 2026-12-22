// Faz uma arte parecer um adesivo de verdade: recorte branco, plástico brilhante,
// ponta descolando e, nos especiais, película holográfica.
import { createCanvas } from '@napi-rs/canvas';
import { ARTES } from './artes.js';
import { FIGURINHAS } from './catalogo.js';

const T = 256; // o dobro do tamanho lógico (128), para ficar nítido no álbum
const FOIL = ['#ff8ad8', '#ffd76b', '#8dffc0', '#6fd8ff', '#b697ff', '#ff8ad8'];
const memoria = new Map();

const folha = () => { const f = createCanvas(T, T); return [f, f.getContext('2d')]; };

/** Só o desenho e a silhueta com a borda, sem efeitos. */
export function recortar(id) {
  const chave = `r:${id}`;
  if (memoria.has(chave)) return memoria.get(chave);
  const [arte, a] = folha();
  a.translate(T / 2, T / 2);
  a.scale(2, 2);
  ARTES[id](a);
  const [contorno, k] = folha();
  for (let i = 0; i < 32; i++) k.drawImage(arte, Math.cos((i * Math.PI) / 16) * 13, Math.sin((i * Math.PI) / 16) * 13);
  pintarPorDentro(k, '#ffffff');
  const pronto = { arte, contorno, T };
  memoria.set(chave, pronto);
  return pronto;
}

function pintarPorDentro(x, cor) {
  x.globalCompositeOperation = 'source-in';
  x.fillStyle = cor;
  x.fillRect(0, 0, T, T);
  x.globalCompositeOperation = 'source-over';
}

function arcoIris(x, repetir = 1) {
  const g = x.createLinearGradient(0, T * 0.1, T, T * 0.9);
  const n = (FOIL.length - 1) * repetir;
  for (let i = 0; i <= n; i++) g.addColorStop(i / n, FOIL[i % (FOIL.length - 1)]);
  return g;
}

/** acabamento: 'liso', 'borda' (só a borda holográfica) ou 'foil' (inteiro). */
export const acabamentoDe = (id) => ({ rara: 'borda', lendaria: 'foil' }[FIGURINHAS[id]?.raridade] ?? 'liso');

export function adesivo(id) {
  if (memoria.has(id)) return memoria.get(id);
  const acabamento = acabamentoDe(id);
  const { arte, contorno } = recortar(id);

  // ---------- frente ----------
  const [frente, f] = folha();
  f.drawImage(contorno, 0, 0);
  f.globalCompositeOperation = 'source-atop';
  if (acabamento !== 'liso') { f.fillStyle = arcoIris(f, 2); f.globalAlpha = 0.85; f.fillRect(0, 0, T, T); f.globalAlpha = 1; }
  f.drawImage(arte, 0, 0);
  if (acabamento === 'foil') {
    f.globalCompositeOperation = 'overlay';
    f.globalAlpha = 0.55; f.fillStyle = arcoIris(f, 2); f.fillRect(0, 0, T, T);
    // Losangos do papel holográfico: cada um reflete um pouco diferente.
    f.globalCompositeOperation = 'source-atop';
    for (let l = 0; l < 14; l++) for (let c = 0; c < 14; c++) {
      f.globalAlpha = [0, 0.05, 0.13, 0.02, 0.2][(l * 7 + c * 3 + l * c) % 5];
      f.fillStyle = '#ffffff';
      const [px, py] = [c * 20 + (l % 2) * 10, l * 20];
      f.beginPath(); f.moveTo(px, py - 14); f.lineTo(px + 10, py); f.lineTo(px, py + 14); f.lineTo(px - 10, py); f.fill();
    }
    f.globalAlpha = 1;
  }
  f.globalCompositeOperation = 'source-atop';
  // Reflexo do plástico: duas faixas de luz na diagonal.
  for (const [ini, larg, forca] of acabamento === 'foil' ? [[0.2, 0.1, 0.6], [0.36, 0.035, 0.5], [0.66, 0.07, 0.45]] : [[0.24, 0.11, 0.34], [0.39, 0.03, 0.26]]) {
    const g = f.createLinearGradient(0, 0, T, T);
    g.addColorStop(ini, 'rgba(255,255,255,0)');
    g.addColorStop(ini + larg * 0.25, `rgba(255,255,255,${forca})`);
    g.addColorStop(ini + larg * 0.75, `rgba(255,255,255,${forca})`);
    g.addColorStop(ini + larg, 'rgba(255,255,255,0)');
    f.fillStyle = g;
    f.fillRect(0, 0, T, T);
  }
  // Volume: a parte de baixo, perto da ponta solta, fica um pouco mais escura.
  const v = f.createLinearGradient(T * 0.45, T * 0.45, T * 0.85, T * 0.85);
  v.addColorStop(0, 'rgba(20,20,50,0)');
  v.addColorStop(1, 'rgba(20,20,50,.16)');
  f.fillStyle = v;
  f.fillRect(0, 0, T, T);
  if (acabamento === 'foil') for (const [x, y, r] of [[62, 74, 17], [190, 92, 12], [108, 178, 10], [150, 48, 8]]) brilho(f, x, y, r);

  // "overlay" pinta também onde não há nada: apara tudo pela silhueta.
  f.globalCompositeOperation = 'destination-in';
  f.drawImage(contorno, 0, 0);

  // ---------- ponta descolando ----------
  // A dobra é a reta x + y = d. O que passa dela vira para cima, espelhado.
  const { data } = contorno.getContext('2d').getImageData(0, 0, T, T);
  let longe = 0;
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) if (data[(y * T + x) * 4 + 3] > 128 && x + y > longe) longe = x + y;
  const d = longe - 25;
  const [pronto, p] = folha();
  p.beginPath(); p.moveTo(0, 0); p.lineTo(d, 0); p.lineTo(0, d); p.closePath(); p.clip();
  p.drawImage(frente, 0, 0);
  const [aba, b] = folha();
  b.setTransform(0, -1, -1, 0, d, d);
  b.drawImage(contorno, 0, 0);
  b.setTransform(1, 0, 0, 1, 0, 0);
  const m = d / 2;
  const g = b.createLinearGradient(m, m, m - 14, m - 14);
  g.addColorStop(0, '#b9bfcb'); g.addColorStop(0.35, '#ffffff'); g.addColorStop(1, '#d3d8e2');
  pintarPorDentro(b, g);
  p.globalCompositeOperation = 'source-atop';
  p.shadowColor = 'rgba(15,15,40,.55)'; p.shadowBlur = 9; p.shadowOffsetX = -3; p.shadowOffsetY = -2;
  p.drawImage(aba, 0, 0);
  memoria.set(id, pronto);
  return pronto;
}

function brilho(c, x, y, r) {
  c.save();
  c.translate(x, y);
  c.fillStyle = '#ffffff';
  c.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const q = i % 2 ? r * 0.16 : r;
    c.lineTo(Math.cos(a) * q, Math.sin(a) * q);
  }
  c.fill();
  c.restore();
}

/** Desenha o adesivo pronto com a sombra dele no papel. (x, y) é o centro; `t` é o lado. */
export function colar(c, id, x, y, t) {
  c.save();
  c.shadowColor = 'rgba(0,0,0,.38)'; c.shadowBlur = t * 0.07; c.shadowOffsetX = t * 0.015; c.shadowOffsetY = t * 0.03;
  c.drawImage(adesivo(id), x - t / 2, y - t / 2, t, t);
  c.restore();
}
