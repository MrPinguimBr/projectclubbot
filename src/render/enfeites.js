import { corSobre } from '../perfil.js';
import { ARTES, bola, coracao, cx, estrela, pinta } from './artes.js';
import { fonte } from './fontes.js';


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

// ---------- adesivos ----------
const GIRO = { 'topo-esq': -0.2, topo: 0.08, 'topo-dir': 0.2, 'meio-esq': 0.15, meio: -0.1, 'meio-dir': -0.15, 'base-esq': 0.18, base: -0.06, 'base-dir': -0.2 };

/** A arte e a silhueta branca que fica em volta, como em um adesivo recortado. */
export function recortar(id, criarCanvas) {
  const T = 128;
  const arte = criarCanvas(T, T);
  const a = arte.getContext('2d');
  a.translate(T / 2, T / 2);
  ARTES[id](a);
  const contorno = criarCanvas(T, T);
  const k = contorno.getContext('2d');
  for (let i = 0; i < 16; i++) k.drawImage(arte, Math.cos((i * Math.PI) / 8) * 6, Math.sin((i * Math.PI) / 8) * 6);
  k.globalCompositeOperation = 'source-in';
  k.fillStyle = '#ffffff';
  k.fillRect(0, 0, T, T);
  return { arte, contorno, T };
}

export function desenharAdesivo(c, { id, pos }, L, A, criarCanvas, escala = 1) {
  const { arte, contorno, T } = recortar(id, criarCanvas);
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
