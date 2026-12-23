// Faz uma arte parecer um adesivo de verdade: recorte branco, plástico brilhante
// e os acabamentos especiais. O gerador de adesivos usa os mesmos efeitos.
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { Recentes } from '../recentes.js';
import { ARTES } from './artes.js';
import { FIGURINHAS } from './catalogo.js';

export const T = 256; // o dobro do tamanho lógico (128), para ficar nítido no álbum
const BORDA = 13;
const LUZ = '#9dff4a';
const FOIL = ['#ff8ad8', '#ffd76b', '#8dffc0', '#6fd8ff', '#b697ff'];
// Cada folha ocupa 256 KB. O limite é bem maior que o necessário para um desenho.
const artes = new Recentes(48);
const recortes = new Recentes(48);
const prontos = new Recentes(48);

const folha = (w = T, h = w) => { const f = createCanvas(w, h); return [f, f.getContext('2d')]; };
const chaveDe = (id) => `${id}:${FIGURINHAS[id]?.versao ?? 0}:${FIGURINHAS[id]?.acabamento ?? 'liso'}`;
export const acabamentoDe = (id) => FIGURINHAS[id]?.acabamento ?? 'liso';

// ---------- arte ----------
let lerArte = async () => null;
/** Diz de onde vêm as artes enviadas pelo painel: (id) => bytes. */
export function definirLeitorDeArte(fn) { lerArte = fn; }

/** Abre antes as artes que vêm do banco. Os desenhos são síncronos e contam com elas prontas. */
export async function prepararArtes(ids) {
  for (const id of new Set(ids)) {
    if (!FIGURINHAS[id]?.enviada || artes.get(chaveDe(id))) continue;
    try {
      const img = await loadImage(await lerArte(id));
      const [f, x] = folha();
      x.drawImage(img, 0, 0, T, T);
      artes.set(chaveDe(id), f);
    } catch (erro) {
      console.error(`[figurinha ${id}] arte não abriu:`, erro.message);
    }
  }
}

function desenharArte(nome) {
  const [f, a] = folha();
  a.translate(T / 2, T / 2);
  a.scale(2, 2);
  if (Object.hasOwn(ARTES, nome)) ARTES[nome](a);
  else { a.fillStyle = '#9aa6b8'; a.beginPath(); a.arc(0, 0, 36, 0, Math.PI * 2); a.fill(); }
  return f;
}

function contornar(arte, cor = '#ffffff') {
  const [contorno, k] = folha();
  for (const r of [BORDA / 2, BORDA]) for (let i = 0; i < 32; i++) k.drawImage(arte, Math.cos((i * Math.PI) / 16) * r, Math.sin((i * Math.PI) / 16) * r);
  k.globalCompositeOperation = 'source-in';
  k.fillStyle = cor;
  k.fillRect(0, 0, T, T);
  return contorno;
}

/** Arte e silhueta com borda de um desenho do código, sem efeitos. Usado nas medalhas. */
export function recortar(nome) {
  const guardado = recortes.get(nome);
  if (guardado) return guardado;
  const arte = desenharArte(nome);
  return recortes.set(nome, { arte, contorno: contornar(arte), T });
}

/** A arte de uma figurinha: a enviada pelo painel ou a do código. */
export function arteDa(id) {
  return (FIGURINHAS[id]?.enviada && artes.get(chaveDe(id))) || recortar(id).arte;
}

// ---------- efeitos ----------
function faixas(x, cores, [x0, y0, x1, y1]) {
  const g = x.createLinearGradient(x0 * T, y0 * T, x1 * T, y1 * T);
  cores.forEach((q, i) => g.addColorStop(i / (cores.length - 1), q));
  return g;
}
const arcoIris = (x) => faixas(x, [...FOIL, ...FOIL, FOIL[0]], [0, 0.1, 1, 0.9]);
const ouro = (x) => faixas(x, ['#8a5a06', '#ffe79a', '#d19a1e', '#fff8d6', '#b97d0d', '#ffdf80', '#a86f0a', '#fff0b0', '#8a5a06'], [0, 0.05, 1, 0.95]);

// Sorteio fixo: a purpurina cai sempre nos mesmos lugares.
const GLITTER = (() => {
  let n = 7;
  const s = () => (n = (n * 16807) % 2147483647) / 2147483647;
  return Array.from({ length: 5200 }, () => [s() * T, s() * T, 0.8 + s() * s() * 3, s() * 3, s(), s()]);
})();
function glitter(f, quantos, forca) {
  const cores = ['#ffffff', '#ffffff', '#ff9bdc', '#8fd0ff', '#ffe27a', '#bfa2ff'];
  for (let i = 0; i < quantos; i++) {
    const [x, y, t, a, q, l] = GLITTER[i];
    f.save();
    f.translate(x, y);
    f.rotate(a);
    f.globalAlpha = forca * (l < 0.2 ? 0.25 : 0.4 + l * 0.6);
    f.fillStyle = l < 0.2 ? '#3a2d66' : cores[Math.floor(q * 6)];
    f.fillRect(-t / 2, -t / 2, t, t);
    f.restore();
  }
}

/** Junta a arte com o acabamento. Devolve uma folha nova. */
export function montarAdesivo(arte, acabamento) {
  // "pronto": a imagem já chegou com borda e efeitos.
  if (acabamento === 'pronto') { const [f, x] = folha(); x.drawImage(arte, 0, 0); return f; }
  const [foil, dourado, purpurina, neon] = ['foil', 'ouro', 'glitter', 'neon'].map((a) => a === acabamento);
  const contorno = contornar(arte, neon ? LUZ : '#ffffff');
  const [frente, f] = folha();
  const tudo = (estilo, modo = 'source-atop', forca = 1) => {
    f.globalCompositeOperation = modo; f.globalAlpha = forca; f.fillStyle = estilo; f.fillRect(0, 0, T, T);
    f.globalAlpha = 1; f.globalCompositeOperation = 'source-atop';
  };
  f.drawImage(contorno, 0, 0);
  f.globalCompositeOperation = 'source-atop';
  if (foil || acabamento === 'borda') tudo(arcoIris(f), 'source-atop', 0.85);
  if (dourado) tudo(ouro(f));
  if (purpurina) glitter(f, GLITTER.length, 1);
  if (neon) tudo('rgba(255,255,255,.55)');
  f.drawImage(arte, 0, 0);

  if (foil) {
    tudo(arcoIris(f), 'overlay', 0.55);
    // Losangos do papel holográfico: cada um reflete um pouco diferente.
    f.fillStyle = '#ffffff';
    for (let l = 0; l < 14; l++) for (let c = 0; c < 14; c++) {
      f.globalAlpha = [0, 0.05, 0.13, 0.02, 0.2][(l * 7 + c * 3 + l * c) % 5];
      const [px, py] = [c * 20 + (l % 2) * 10, l * 20];
      f.beginPath(); f.moveTo(px, py - 14); f.lineTo(px + 10, py); f.lineTo(px, py + 14); f.lineTo(px - 10, py); f.fill();
    }
    f.globalAlpha = 1;
  }
  if (dourado) {
    // Troca a cor da arte por ouro e mantém os claros e escuros do desenho.
    const [banho, z] = folha();
    z.drawImage(arte, 0, 0);
    for (const [modo, forca, estilo] of [['color', 1, '#e0a526'], ['overlay', 0.75, ouro(z)], ['screen', 0.28, '#8a5a06']]) {
      z.globalCompositeOperation = modo; z.globalAlpha = forca; z.fillStyle = estilo; z.fillRect(0, 0, T, T);
    }
    z.globalAlpha = 1; z.globalCompositeOperation = 'destination-in'; z.drawImage(arte, 0, 0);
    f.drawImage(banho, 0, 0);
  }
  if (purpurina) {
    const [po, z] = folha();
    glitter(z, 3400, 0.8);
    z.globalCompositeOperation = 'destination-in'; z.drawImage(arte, 0, 0);
    f.drawImage(po, 0, 0);
  }
  if (neon) tudo(LUZ, 'screen', 0.1);

  f.globalCompositeOperation = 'source-atop';
  // Reflexo do plástico: faixas de luz na diagonal.
  for (const [ini, larg, forca] of foil || dourado ? [[0.2, 0.1, 0.6], [0.36, 0.035, 0.5], [0.66, 0.07, 0.45]] : [[0.24, 0.11, 0.34], [0.39, 0.03, 0.26]]) {
    const g = f.createLinearGradient(0, 0, T, T);
    g.addColorStop(ini, 'rgba(255,255,255,0)');
    g.addColorStop(ini + larg * 0.25, `rgba(255,255,255,${forca})`);
    g.addColorStop(ini + larg * 0.75, `rgba(255,255,255,${forca})`);
    g.addColorStop(ini + larg, 'rgba(255,255,255,0)');
    tudo(g);
  }
  // Volume: a parte de baixo fica um pouco mais escura.
  tudo(faixas(f, ['rgba(20,20,50,0)', 'rgba(20,20,50,.16)'], [0.45, 0.45, 0.85, 0.85]));
  if (foil || dourado || purpurina) for (const [x, y, r] of [[62, 74, 17], [190, 92, 12], [108, 178, 10], [150, 48, 8]]) brilho(f, x, y, r);
  // "overlay" e "screen" pintam também onde não há nada: apara tudo pela silhueta.
  f.globalCompositeOperation = 'destination-in';
  f.drawImage(contorno, 0, 0);
  if (!neon) return frente;

  const [luz, z] = folha();
  z.shadowColor = LUZ;
  for (const b of [16, 8]) { z.shadowBlur = b; z.drawImage(contorno, 0, 0); }
  z.shadowColor = 'transparent';
  z.drawImage(frente, 0, 0);
  return luz;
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

export function adesivo(id) {
  return prontos.get(chaveDe(id)) ?? prontos.set(chaveDe(id), montarAdesivo(arteDa(id), acabamentoDe(id)));
}

/** Desenha o adesivo pronto com a sombra dele no papel. (x, y) é o centro; `t` é o lado. */
export function colar(c, id, x, y, t) {
  c.save();
  if (!['neon', 'pronto'].includes(acabamentoDe(id))) {
    c.shadowColor = 'rgba(0,0,0,.38)'; c.shadowBlur = t * 0.07; c.shadowOffsetX = t * 0.015; c.shadowOffsetY = t * 0.03;
  }
  c.drawImage(adesivo(id), x - t / 2, y - t / 2, t, t);
  c.restore();
}
