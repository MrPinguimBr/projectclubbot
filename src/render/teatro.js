// Formato "Teatro": um palco de papel recortado, com cortinas, cartões colados e plateia.
import { corSobre } from '../perfil.js';
import { bola, cx, pinta } from './artes.js';
import { desenharBanner } from './banner.js';
import { montar, temConteudo } from './blocos.js';
import { BLOCOS } from './catalogo.js';
import { fotoOuLetra } from './enfeites.js';
import { repartir } from './colunas.js';
import { fonte } from './fontes.js';
import { nomeComClube } from './nome.js';
import { ALTURA_FAIXA, desenharFaixa } from './progresso.js';
import { quebrar } from './texto.js';

export const L = 2000;
const X = 104; // as cortinas ocupam os lados
const W = L - X * 2;
const VAO = 30;
const COLUNA = (W - VAO * 3) / 4;
const PLACA = COLUNA * 2 + VAO; // o nome e o nível ocupam duas das quatro colunas
const PAD = 22;
const SANEFA = 100;
const Y0 = SANEFA + 26;
const TOPO = 214;
const FOTO = 178;
const FAIXA = Y0 + TOPO + VAO;
const PALCO = 176; // piso e plateia
const BANNER = 170;
export const DESCE = BANNER + 24;
const SOMBRA = 'rgba(40,14,8,.38)';

export function planejarTeatro(regua, d, fotos, t, corte) {
  const p = d.perfil;
  const prontos = p.blocos.filter((b) => b.visivel && temConteudo(b.id, d));
  if (!prontos.length) prontos.push({ id: 'vazio', coluna: 2 });
  const topo = Math.round(t * 1.65 + 14);
  const abaixo = FAIXA + ALTURA_FAIXA + VAO + 14 + fotos.desce;
  const y = [abaixo, abaixo, Y0 + 6, Y0 + 6];
  const corpos = prontos.map((b) => montar(regua, b.id, d, fotos, t, COLUNA - PAD * 2, corte));
  const alturas = corpos.map((corpo) => Math.round(topo + corpo.altura + PAD));
  const onde = repartir(prontos.map((b, i) => ({ alturas: y.map(() => alturas[i]), coluna: b.coluna })), y, 2, VAO + 14);
  const cartoes = prontos.map((b, i) => {
    const k = onde[i];
    const feito = { corpo: corpos[i], topo, titulo: BLOCOS[b.id] ?? 'Sobre mim', x: X + k * (COLUNA + VAO), y: y[k], w: COLUNA, h: alturas[i], giro: [-0.008, 0.007, 0.004, -0.006][i % 4] };
    y[k] += alturas[i] + VAO + 14;
    return feito;
  });
  const fim = Math.max(FAIXA + ALTURA_FAIXA + fotos.desce, ...cartoes.map((b) => b.y + b.h));
  return { t, blocos: [], cartoes, altura: Math.round(fim + PALCO) };
}

/** Papel com borda branca de recorte e sombra dura. */
function papel(c, x, y, w, h, cor, { raio = 12, borda = 7 } = {}) {
  c.save();
  c.shadowColor = SOMBRA; c.shadowBlur = 9; c.shadowOffsetX = 5; c.shadowOffsetY = 8;
  cx(c, x - borda, y - borda, w + borda * 2, h + borda * 2, raio + borda); pinta(c, '#fffefa');
  c.restore();
  cx(c, x, y, w, h, raio); pinta(c, cor);
}

const girar = (c, x, y, angulo, fn) => { c.save(); c.translate(x, y); c.rotate(angulo); c.translate(-x, -y); fn(); c.restore(); };

function cordas(c, x1, x2, ate, cor) {
  c.save();
  c.strokeStyle = cor; c.lineWidth = 5;
  for (const x of [x1, x2]) { c.beginPath(); c.moveTo(x, 84); c.lineTo(x, ate); c.stroke(); }
  c.restore();
}

/** Sol e morros de papel. */
function solEMorros(c, chao) {
  c.save();
  c.translate(L / 2, 260);
  c.globalAlpha = 0.5;
  for (let i = 0; i < 16; i++) {
    c.rotate(Math.PI / 8);
    c.beginPath(); c.moveTo(-34, 0); c.lineTo(34, 0); c.lineTo(190, 1300); c.lineTo(-190, 1300); c.closePath();
    if (i % 2) pinta(c, '#ffe3a1');
  }
  c.restore();
  for (const [cor, alto, passo, fase] of [['#8fc7a0', 150, 250, 40], ['#5fa67f', 96, 190, 150]]) {
    c.save();
    c.shadowColor = 'rgba(40,14,8,.25)'; c.shadowBlur = 8; c.shadowOffsetY = -4;
    c.beginPath(); c.moveTo(0, chao + 10);
    c.lineTo(0, chao - alto * 0.5);
    for (let x = -fase; x < L; x += passo) c.quadraticCurveTo(x + passo / 2, chao - alto * 1.7, x + passo, chao - alto * 0.5);
    c.lineTo(L, chao + 10); c.closePath(); pinta(c, cor);
    c.restore();
  }
}

/** Cenário, piso, cortinas e plateia. Cobre a imagem inteira. */
export function desenharPalco(c, A, p, comFoto) {
  const chao = A - 150;
  c.save();
  if (!comFoto) solEMorros(c, chao); // com foto, ela é o cenário
  // Piso de madeira
  const madeira = c.createLinearGradient(0, chao, 0, chao + 96);
  madeira.addColorStop(0, '#d79a5b'); madeira.addColorStop(1, '#a9662f');
  c.fillStyle = madeira; c.fillRect(0, chao, L, 96);
  c.strokeStyle = 'rgba(80,38,14,.45)'; c.lineWidth = 3;
  for (let i = -22; i <= 22; i++) { c.beginPath(); c.moveTo(L / 2 + i * 62, chao); c.lineTo(L / 2 + i * 96, chao + 96); c.stroke(); }
  c.fillStyle = '#6d3a1a'; c.fillRect(0, chao + 78, L, 26);
  c.fillStyle = '#ffd66b';
  for (let x = 40; x < L; x += 92) { bola(c, x, chao + 91, 7); c.fill(); }
  c.fillStyle = '#2a1022'; c.fillRect(0, chao + 104, L, A - chao);
  c.restore();

  // Cortinas laterais
  for (const lado of [0, 1]) {
    c.save();
    if (lado) { c.translate(L, 0); c.scale(-1, 1); }
    c.shadowColor = SOMBRA; c.shadowBlur = 12; c.shadowOffsetX = lado ? -5 : 5;
    c.beginPath(); c.moveTo(-20, 0); c.lineTo(66, 0);
    c.lineTo(66, chao - 190); c.quadraticCurveTo(62, chao - 110, 42, chao - 96); c.quadraticCurveTo(74, chao - 40, 68, chao + 44); c.lineTo(-20, chao + 44); c.closePath();
    pinta(c, p.cores.destaque);
    c.shadowColor = 'transparent';
    c.clip();
    dobras(c, 0, 74, 0, chao + 44, 24);
    c.restore();
    c.save();
    if (lado) { c.translate(L, 0); c.scale(-1, 1); }
    cx(c, -8, chao - 110, 56, 20, 8); pinta(c, '#f2bd42');
    c.restore();
  }

  // Sanefa
  c.save();
  c.shadowColor = SOMBRA; c.shadowBlur = 12; c.shadowOffsetY = 7;
  c.beginPath(); c.moveTo(-10, -20); c.lineTo(-10, 66);
  const n = 8, passo = (L + 20) / n;
  for (let i = 0; i < n; i++) c.quadraticCurveTo(-10 + passo * (i + 0.5), SANEFA * 1.45, -10 + passo * (i + 1), 66);
  c.lineTo(L + 10, -20); c.closePath();
  pinta(c, p.cores.destaque);
  c.shadowColor = 'transparent';
  c.save(); c.clip(); dobras(c, 0, L, -20, 200, 34); c.restore();
  c.strokeStyle = '#f2bd42'; c.lineWidth = 9;
  c.beginPath(); c.moveTo(-10, 66);
  for (let i = 0; i < n; i++) c.quadraticCurveTo(-10 + passo * (i + 0.5), SANEFA * 1.45, -10 + passo * (i + 1), 66);
  c.stroke();
  for (let i = 1; i < n; i++) {
    const x = -10 + passo * i;
    bola(c, x, 70, 12); pinta(c, '#ffd66b');
    c.beginPath(); c.moveTo(x - 7, 78); c.lineTo(x + 7, 78); c.lineTo(x + 12, 108); c.lineTo(x - 12, 108); c.closePath(); pinta(c, '#e0a52c');
  }
  c.restore();
}

function dobras(c, de, ate, y1, y2, passo) {
  for (let x = de; x < ate; x += passo) {
    const g = c.createLinearGradient(x, 0, x + passo, 0);
    g.addColorStop(0, 'rgba(40,0,10,.42)'); g.addColorStop(0.45, 'rgba(255,190,170,.2)'); g.addColorStop(1, 'rgba(40,0,10,.12)');
    c.fillStyle = g; c.fillRect(x, y1, passo, y2 - y1);
  }
}

/** Plateia de recortes, sempre igual. */
function plateia(c, A) {
  const tons = ['#4b2140', '#5d2b4c', '#3f1b38', '#6a3354'];
  for (let i = 0; i * 68 < L; i++) {
    const x = 26 + i * 68;
    const r = 27 + (i * 7) % 9;
    const y = A - 26 + (i * 5) % 12;
    c.save();
    c.fillStyle = tons[i % 4];
    c.shadowColor = 'rgba(0,0,0,.4)'; c.shadowBlur = 6; c.shadowOffsetY = -2;
    c.beginPath();
    const jeito = (i * 3) % 7;
    if (jeito === 1) { c.moveTo(x - r, y - 8); c.lineTo(x - r + 4, y - r - 16); c.lineTo(x - 4, y - r + 3); c.lineTo(x + 4, y - r + 3); c.lineTo(x + r - 4, y - r - 16); c.lineTo(x + r, y - 8); }
    else if (jeito === 3) { c.rect(x - 17, y - r - 26, 34, 32); c.rect(x - 28, y - r - 1, 56, 8); }
    else if (jeito === 5) { c.moveTo(x + 13, y - r - 7); c.arc(x, y - r - 7, 13, 0, 7); }
    c.fill();
    bola(c, x, y, r); c.fill();
    c.restore();
  }
}

export function desenharFaixaDoBanner(c, banner, p) {
  cordas(c, X + 90, X + PLACA - 90, Y0 + 10, '#8a5a34');
  papel(c, X, Y0, PLACA, BANNER - 16, p.cores.caixa);
  desenharBanner(c, banner, X, Y0, PLACA, BANNER - 16, p, { inteiro: true });
}

export function desenharPlaca(c, d, foto, clube) {
  const p = d.perfil;
  // Placa com o nome, pendurada nas cordas
  cordas(c, X + 90, X + PLACA - 90, Y0 + 12, '#8a5a34');
  papel(c, X, Y0, PLACA, TOPO, p.cores.caixa);
  c.save();
  c.setLineDash([10, 9]); c.strokeStyle = p.cores.borda; c.lineWidth = 2.5;
  cx(c, X + 10, Y0 + 10, PLACA - 20, TOPO - 20, 8); c.stroke();
  c.restore();
  girar(c, X + 120, Y0 + TOPO / 2, -0.045, () => {
    papel(c, X + 32, Y0 + 24, FOTO - 12, FOTO - 12, p.cores.destaque, { raio: 10, borda: 9 });
    fotoOuLetra(c, foto, X + 32, Y0 + 24, FOTO - 12, p.nome, p.cores, 10);
  });
  const xt = X + FOTO + 58;
  const larg = X + PLACA - xt - 28;
  c.save();
  const nome = nomeComClube(c, p, clube, larg, 58);
  const linhas = [...(p.status ? [`“${p.status}”`] : []), ...(p.humor ? [`Humor: ${p.humor}`] : [])];
  c.font = fonte(p.fonteTexto, 23);
  const textos = linhas.flatMap((l) => quebrar(c, l, larg, linhas.length > 1 ? 2 : 3));
  const alto = nome.t * 1.25 + textos.length * 31;
  let y = Y0 + TOPO / 2 - alto / 2 + nome.t * 0.62;
  nome.desenhar(xt, y);
  y += nome.t * 0.62 + 16;
  c.textBaseline = 'middle';
  c.fillStyle = p.cores.texto;
  c.font = fonte(p.fonteTexto, 23);
  for (const l of textos) { c.fillText(l, xt, y); y += 31; }
  c.restore();

  papel(c, X, FAIXA, PLACA, ALTURA_FAIXA, p.cores.caixa);
  desenharFaixa(c, X, FAIXA, PLACA, p, d);
}

export function desenharCartoes(c, { t, cartoes }, p) {
  for (const b of cartoes) {
    girar(c, b.x + b.w / 2, b.y + b.h / 2, b.giro, () => {
      papel(c, b.x, b.y, b.w, b.h, p.cores.caixa);
      // Fita com as pontas dobradas para trás
      c.save();
      c.font = fonte(p.fonteTitulo, t, true);
      c.textBaseline = 'middle';
      const lw = Math.min(b.w, c.measureText(b.titulo).width + 44);
      const alt = t * 1.6;
      const [fx, fy] = [b.x - 14, b.y - 12];
      c.beginPath(); c.moveTo(fx, fy + alt); c.lineTo(fx + 14, fy + alt + 11); c.lineTo(fx + 14, fy + alt); c.closePath(); pinta(c, '#5a0f1b');
      c.beginPath(); c.moveTo(fx, fy); c.lineTo(fx + lw + 14, fy); c.lineTo(fx + lw, fy + alt / 2); c.lineTo(fx + lw + 14, fy + alt); c.lineTo(fx, fy + alt); c.closePath(); pinta(c, p.cores.destaque);
      c.fillStyle = corSobre(p.cores.destaque);
      c.fillText(b.titulo, fx + 22, fy + alt / 2 + 1);
      c.restore();
      c.save();
      c.fillStyle = p.cores.texto;
      c.textBaseline = 'alphabetic';
      b.corpo.desenhar(c, b.x + PAD, b.y + b.topo);
      c.restore();
    });
  }
}

/** Plateia na frente do palco e o ingresso com as visitas. */
export function desenharPlateia(c, A, visitas, p) {
  plateia(c, A);
  const [w, h] = [330, 62];
  const [x, y] = [(L - w) / 2, A - 138];
  girar(c, L / 2, y + h / 2, -0.02, () => {
    papel(c, x, y, w, h, '#ffe39a', { raio: 6, borda: 5 });
    c.save();
    c.setLineDash([5, 6]); c.strokeStyle = '#8a5a34'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(x + 116, y + 6); c.lineTo(x + 116, y + h - 6); c.stroke();
    c.textBaseline = 'middle'; c.textAlign = 'center'; c.fillStyle = '#4a2413';
    c.font = fonte('inter', 20, true); c.fillText('Visitas', x + 58, y + h / 2 + 1);
    c.font = fonte(p.fonteTitulo, 34, true); c.fillText(String(visitas).padStart(5, '0'), x + 224, y + h / 2 + 2);
    c.restore();
  });
}
