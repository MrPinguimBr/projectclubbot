import { corSobre } from '../perfil.js';
import { fonte } from './fontes.js';

const TAU = Math.PI * 2;

// ---------- formas ----------
function estrela(c, r, pontas = 5, dentro = 0.45) {
  c.beginPath();
  for (let i = 0; i < pontas * 2; i++) {
    const a = (i * Math.PI) / pontas - Math.PI / 2;
    const d = i % 2 ? r * dentro : r;
    c.lineTo(Math.cos(a) * d, Math.sin(a) * d);
  }
  c.closePath();
}
function coracao(c, r) {
  c.beginPath();
  c.moveTo(0, r * 0.9);
  c.bezierCurveTo(-r * 1.5, -r * 0.1, -r * 0.8, -r * 1.15, 0, -r * 0.4);
  c.bezierCurveTo(r * 0.8, -r * 1.15, r * 1.5, -r * 0.1, 0, r * 0.9);
  c.closePath();
}
const cx = (c, x, y, w, h, r = 0) => { c.beginPath(); c.roundRect(x, y, w, h, r); };
const bola = (c, x, y, r) => { c.beginPath(); c.arc(x, y, r, 0, TAU); };
const pinta = (c, cor) => { c.fillStyle = cor; c.fill(); };

// ---------- fundo ----------
export function desenharFundo(c, L, A, fundo, imagem) {
  if (fundo.tipo === 'imagem' && imagem) {
    const e = Math.max(L / imagem.width, A / imagem.height);
    c.drawImage(imagem, (L - imagem.width * e) / 2, (A - imagem.height * e) / 2, imagem.width * e, imagem.height * e);
    return;
  }
  c.fillStyle = fundo.cor;
  if (fundo.tipo === 'degrade') {
    const g = c.createLinearGradient(0, 0, 0, A);
    g.addColorStop(0, fundo.cor);
    g.addColorStop(1, fundo.cor2);
    c.fillStyle = g;
  }
  c.fillRect(0, 0, L, A);
  if (fundo.tipo !== 'padrao') return;

  c.fillStyle = c.strokeStyle = fundo.cor2;
  const p = fundo.padrao;
  if (p === 'xadrez') {
    for (let y = 0; y * 40 < A; y++) for (let x = y % 2; x * 40 < L; x += 2) c.fillRect(x * 40, y * 40, 40, 40);
  } else if (p === 'listras') {
    c.lineWidth = 18;
    for (let x = -A; x < L; x += 52) { c.beginPath(); c.moveTo(x, A); c.lineTo(x + A, 0); c.stroke(); }
  } else if (p === 'grade') {
    c.lineWidth = 2;
    for (let x = 0; x < L; x += 32) c.fillRect(x, 0, 2, A);
    for (let y = 0; y < A; y += 32) c.fillRect(0, y, L, 2);
  } else {
    for (let linha = 0, y = 26; y < A + 40; y += 58, linha++) {
      for (let col = 0, x = linha % 2 ? 62 : 24; x < L + 40; x += 76, col++) {
        c.save();
        c.translate(x, y);
        // Tamanho e giro variam de forma fixa: o mesmo perfil sai sempre igual.
        const n = (linha * 7 + col * 13) % 5;
        if (p === 'pontos') bola(c, 0, 0, 9);
        else if (p === 'coracoes') { c.rotate((n - 2) * 0.12); coracao(c, 9 + n); }
        else { c.rotate(n * 0.3); estrela(c, 5 + n * 2.4, n % 2 ? 4 : 5, n % 2 ? 0.28 : 0.45); }
        c.fill();
        c.restore();
      }
    }
  }
}

// ---------- caixas ----------
export function desenharCaixa(c, x, y, w, h, { caixa, cores }) {
  const r = Math.min(caixa.raio, w / 2, h / 2);
  c.save();
  if (caixa.borda === 'sombra') { cx(c, x + 9, y + 9, w, h, r); pinta(c, cores.borda); }
  c.globalAlpha = caixa.opacidade;
  cx(c, x, y, w, h, r);
  pinta(c, cores.caixa);
  c.globalAlpha = 1;
  c.strokeStyle = cores.borda;
  c.lineWidth = 3;
  if (caixa.borda === 'tracejada') c.setLineDash([12, 8]);
  if (caixa.borda === 'relevo') {
    cx(c, x + 1, y + 1, w - 2, h - 2, r); c.lineWidth = 2; c.stroke();
    c.globalAlpha = 0.75;
    c.strokeStyle = '#ffffff';
    c.beginPath(); c.moveTo(x + 4, y + h - 5); c.lineTo(x + 4, y + 4); c.lineTo(x + w - 5, y + 4); c.stroke();
    c.globalAlpha = 0.28;
    c.strokeStyle = '#000000';
    c.beginPath(); c.moveTo(x + 5, y + h - 4); c.lineTo(x + w - 4, y + h - 4); c.lineTo(x + w - 4, y + 5); c.stroke();
  } else if (caixa.borda !== 'nenhuma') {
    cx(c, x + 1.5, y + 1.5, w - 3, h - 3, Math.max(0, r - 1.5)); c.stroke();
    if (caixa.borda === 'dupla') { c.lineWidth = 1.5; cx(c, x + 8, y + 8, w - 16, h - 16, Math.max(0, r - 8)); c.stroke(); }
  }
  c.restore();
}

/** Título do bloco. `t` é o tamanho da letra. */
export function desenharTitulo(c, x, y, w, texto, t, { caixa, cores, fonteTitulo }) {
  c.save();
  c.textBaseline = 'middle';
  c.font = fonte(fonteTitulo, t, true);
  if (caixa.titulo === 'barra') {
    const folga = caixa.borda === 'dupla' ? 12 : 6;
    cx(c, x + folga, y + folga, w - folga * 2, t * 1.7, Math.max(0, caixa.raio - folga));
    pinta(c, cores.destaque);
    c.fillStyle = corSobre(cores.destaque);
    c.fillText(texto, x + 20, y + folga + t * 0.88);
  } else if (caixa.titulo === 'etiqueta') {
    const lw = c.measureText(texto).width + 32;
    c.translate(x + 16, y - 10);
    c.rotate(-0.025);
    c.fillStyle = cores.destaque;
    c.fillRect(0, 0, lw, t * 1.65);
    c.fillStyle = corSobre(cores.destaque);
    c.fillText(texto, 16, t * 0.86);
  } else {
    c.fillStyle = cores.titulo;
    c.fillText(texto, x + 22, y + t * 1.25);
    c.fillStyle = cores.borda;
    c.fillRect(x + 22, y + t * 2.05, w - 44, 2);
  }
  c.restore();
}
export const alturaTitulo = (caixa, t) => Math.round({ barra: t * 1.7 + 22, etiqueta: t * 1.65 + 8, linha: t * 2.05 + 16 }[caixa.titulo]);

// ---------- fotos ----------
export function fotoOuLetra(c, img, x, y, t, nome, cores, raio) {
  c.save();
  cx(c, x, y, t, t, raio);
  c.clip();
  if (img) {
    const m = Math.min(img.width, img.height);
    c.drawImage(img, (img.width - m) / 2, (img.height - m) / 2, m, m, x, y, t, t);
  } else {
    c.fillStyle = cores.destaque;
    c.fillRect(x, y, t, t);
    c.fillStyle = corSobre(cores.destaque);
    c.font = fonte('inter', t * 0.5, true);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText([...nome][0]?.toUpperCase() ?? '?', x + t / 2, y + t / 2);
  }
  c.restore();
}

export function desenharFoto(c, img, x, y, t, nome, { moldura, cores }) {
  c.save();
  const f = (dx = 0, dy = 0, tam = t, raio = 0) => fotoOuLetra(c, img, x + dx, y + dy, tam, nome, cores, raio);
  if (moldura === 'redonda') {
    f(6, 6, t - 12, t / 2);
    c.strokeStyle = cores.destaque; c.lineWidth = 6; bola(c, x + t / 2, y + t / 2, t / 2 - 4); c.stroke();
  } else if (moldura === 'polaroid') {
    c.translate(x + t / 2, y + t / 2); c.rotate(-0.05); c.translate(-x - t / 2, -y - t / 2);
    c.shadowColor = 'rgba(0,0,0,.35)'; c.shadowBlur = 14; c.shadowOffsetY = 5;
    c.fillStyle = '#fdfcf7'; c.fillRect(x + 8, y, t - 16, t);
    c.shadowColor = 'transparent';
    f(20, 12, t - 40);
  } else if (moldura === 'neon') {
    f(8, 8, t - 16, 16);
    c.shadowColor = cores.destaque; c.shadowBlur = 22; c.strokeStyle = cores.destaque; c.lineWidth = 5;
    cx(c, x + 8, y + 8, t - 16, t - 16, 16); c.stroke(); c.stroke();
    c.shadowBlur = 0; c.strokeStyle = '#ffffff'; c.lineWidth = 1.5; c.stroke();
  } else if (moldura === 'pixel') {
    const p = 8;
    c.fillStyle = cores.destaque;
    c.fillRect(x + p * 2, y, t - p * 4, t); c.fillRect(x, y + p * 2, t, t - p * 4); c.fillRect(x + p, y + p, t - p * 2, t - p * 2);
    f(p * 2, p * 2, t - p * 4);
  } else if (moldura === 'fita') {
    c.fillStyle = '#ffffff'; c.fillRect(x + 4, y + 4, t - 8, t - 8);
    f(12, 12, t - 24);
    c.fillStyle = 'rgba(240,222,150,.85)';
    for (const [px, py, a] of [[x + 14, y + 14, -0.75], [x + t - 14, y + t - 14, -0.75]]) {
      c.save(); c.translate(px, py); c.rotate(a); c.fillRect(-38, -12, 76, 24); c.restore();
    }
  } else if (moldura === 'selo') {
    c.fillStyle = '#fffdf6';
    c.fillRect(x + 6, y + 6, t - 12, t - 12);
    const n = 11, passo = (t - 12) / n;
    for (let i = 0; i < n; i++) {
      const d = 6 + passo * (i + 0.5);
      for (const [px, py] of [[d, 6], [d, t - 6], [6, d], [t - 6, d]]) { bola(c, x + px, y + py, passo * 0.32); c.fill(); }
    }
    f(18, 18, t - 36);
  } else if (moldura === 'dupla') {
    c.strokeStyle = cores.destaque; c.lineWidth = 4; c.strokeRect(x + 2, y + 2, t - 4, t - 4);
    c.strokeStyle = cores.borda; c.lineWidth = 3; c.strokeRect(x + 10, y + 10, t - 20, t - 20);
    f(14, 14, t - 28);
  } else {
    f(5, 5, t - 10, 6);
    c.strokeStyle = cores.borda; c.lineWidth = 4; cx(c, x + 3, y + 3, t - 6, t - 6, 8); c.stroke();
  }
  c.restore();
}

// ---------- adesivos: desenhados em um quadrado de -50 a 50 ----------
const DESENHOS = {
  estrela(c) { estrela(c, 48); pinta(c, '#ffd23f'); c.save(); c.scale(0.6, 0.6); estrela(c, 48); pinta(c, '#ffe98a'); c.restore(); },
  coracao(c) { coracao(c, 44); pinta(c, '#f0386b'); c.beginPath(); c.ellipse(-20, -18, 6, 11, 0.7, 0, TAU); pinta(c, '#ffc2d3'); },
  raio(c) {
    c.beginPath();
    for (const [x, y] of [[12, -48], [-30, 6], [-4, 6], [-14, 48], [32, -10], [4, -10]]) c.lineTo(x, y);
    c.closePath(); pinta(c, '#ffd500');
  },
  disquete(c) {
    c.beginPath(); for (const [x, y] of [[-42, -42], [32, -42], [42, -32], [42, 42], [-42, 42]]) c.lineTo(x, y); c.closePath(); pinta(c, '#2b59c3');
    c.fillStyle = '#c9d1dc'; c.fillRect(-22, -42, 42, 27); c.fillStyle = '#2b59c3'; c.fillRect(4, -38, 10, 19);
    c.fillStyle = '#ffffff'; c.fillRect(-30, -4, 60, 46); c.fillStyle = '#f0386b'; c.fillRect(-30, -4, 60, 9);
    c.fillStyle = '#9aa6b8'; for (const y of [14, 23, 32]) c.fillRect(-23, y, 46, 3);
  },
  cd(c) {
    bola(c, 0, 0, 46); pinta(c, '#dfe5ee');
    for (const [cor, a] of [['#ff9be3', -0.5], ['#9be7ff', 0.15], ['#d9ff9b', 0.8], ['#ffd59b', 2.7], ['#b79bff', 3.4]]) {
      c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 44, a, a + 0.5); c.closePath(); pinta(c, cor);
    }
    bola(c, 0, 0, 16); pinta(c, '#f7f9fc'); bola(c, 0, 0, 7); pinta(c, '#6d7788');
  },
  cassete(c) {
    cx(c, -48, -32, 96, 64, 7); pinta(c, '#2d2a32'); cx(c, -39, -24, 78, 40, 4); pinta(c, '#ffb238');
    c.fillStyle = '#e8483f'; c.fillRect(-39, -9, 78, 7);
    cx(c, -25, -7, 50, 18, 9); pinta(c, '#2d2a32');
    for (const x of [-15, 15]) { bola(c, x, 2, 7); pinta(c, '#ffffff'); bola(c, x, 2, 3); pinta(c, '#2d2a32'); }
    c.beginPath(); for (const [x, y] of [[-24, 32], [-18, 20], [18, 20], [24, 32]]) c.lineTo(x, y); c.closePath(); pinta(c, '#57525f');
  },
  controle(c) {
    cx(c, -48, -24, 96, 48, 22); pinta(c, '#7a5cff');
    c.fillStyle = '#1f1836'; c.fillRect(-37, -5, 26, 10); c.fillRect(-29, -13, 10, 26);
    bola(c, 18, 6, 7); pinta(c, '#ffd23f'); bola(c, 34, -6, 7); pinta(c, '#ff5c8a');
  },
  caveira(c) {
    bola(c, 0, -8, 38); pinta(c, '#fbfaf5'); cx(c, -22, 14, 44, 28, 7); pinta(c, '#fbfaf5');
    for (const x of [-15, 15]) { bola(c, x, -6, 11); pinta(c, '#1a1a1a'); }
    c.beginPath(); c.moveTo(0, 6); c.lineTo(-6, 16); c.lineTo(6, 16); c.closePath(); pinta(c, '#1a1a1a');
    c.fillStyle = '#1a1a1a'; for (const x of [-10, 0, 10]) c.fillRect(x - 1.5, 26, 3, 16);
  },
  flor(c) {
    for (let i = 0; i < 6; i++) { const a = (i * TAU) / 6; bola(c, Math.cos(a) * 26, Math.sin(a) * 26, 19); pinta(c, '#ff8fc0'); }
    bola(c, 0, 0, 17); pinta(c, '#ffd23f');
  },
  cursor(c) {
    c.beginPath(); for (const [x, y] of [[-24, -46], [-24, 30], [-7, 14], [5, 42], [19, 36], [7, 9], [30, 9]]) c.lineTo(x, y);
    c.closePath(); pinta(c, '#ffffff'); c.strokeStyle = '#14181f'; c.lineWidth = 6; c.lineJoin = 'round'; c.stroke();
  },
};
const GIRO = { 'topo-esq': -0.2, topo: 0.08, 'topo-dir': 0.2, 'meio-esq': 0.15, meio: -0.1, 'meio-dir': -0.15, 'base-esq': 0.18, base: -0.06, 'base-dir': -0.2 };

export function desenharAdesivo(c, { id, pos }, L, A, criarCanvas, escala = 1) {
  const T = 128;
  const arte = criarCanvas(T, T);
  const a = arte.getContext('2d');
  a.translate(T / 2, T / 2);
  DESENHOS[id](a);
  // Contorno branco de adesivo recortado: a silhueta carimbada em volta.
  const contorno = criarCanvas(T, T);
  const k = contorno.getContext('2d');
  for (let i = 0; i < 16; i++) k.drawImage(arte, Math.cos((i * TAU) / 16) * 6, Math.sin((i * TAU) / 16) * 6);
  k.globalCompositeOperation = 'source-in';
  k.fillStyle = '#ffffff';
  k.fillRect(0, 0, T, T);

  const [v, h] = pos === 'topo' || pos === 'base' || pos === 'meio' ? [pos, 'centro'] : pos.split('-');
  c.save();
  const b = 60 * escala;
  c.translate({ esq: b, centro: L / 2, dir: L - b }[h], { topo: b, meio: A / 2, base: A - b }[v]);
  c.scale(escala, escala);
  c.rotate(GIRO[pos]);
  c.shadowColor = 'rgba(0,0,0,.35)'; c.shadowBlur = 8; c.shadowOffsetY = 3;
  c.drawImage(contorno, -T / 2, -T / 2);
  c.shadowColor = 'transparent';
  c.drawImage(arte, -T / 2, -T / 2);
  c.restore();
}
