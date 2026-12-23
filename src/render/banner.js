// O banner entra no cartão do perfil e recebe o tratamento de cada tema.
import { createCanvas } from '@napi-rs/canvas';
import { corSobre } from '../perfil.js';
import { coracao, estrela } from './artes.js';
import { TEMAS } from './catalogo.js';
import { fonte } from './fontes.js';

// Distância até a borda, para o traço de cada estilo de caixa continuar aparecendo.
const RECUO = { nenhuma: 0, solida: 3, dupla: 13, tracejada: 9, relevo: 6, sombra: 3 };
const BARRA = 38;

/**
 * Pinta a imagem no topo da caixa que começa em (x, y) e tem largura `w`.
 * `h` vai do topo da caixa até o fim do banner. `inteiro` arredonda também embaixo.
 */
export function desenharBanner(c, img, x, y, w, h, p, { inteiro = false } = {}) {
  const jeito = TEMAS[p.tema].banner;
  const r = RECUO[p.caixa.borda];
  const barra = p.caixa.titulo === 'barra' ? BARRA : 0;
  const [bx, by, bw, bh] = [x + r, y + r + barra, w - r * 2, h - r - barra - (inteiro ? r : 0)];
  const raio = Math.max(0, p.caixa.raio - r);
  c.save();
  if (barra) barraDeJanela(c, x + r, y + r, bw, p);
  c.beginPath();
  c.roundRect(bx, by, bw, bh, inteiro ? raio : barra ? 0 : [raio, raio, 0, 0]);
  c.clip();
  c.drawImage(tratar(img, Math.round(bw), Math.round(bh), p, jeito, inteiro), bx, by, bw, bh);
  c.restore();
  if (jeito.fim === 'linha' && !inteiro) {
    c.save();
    c.strokeStyle = p.cores.borda;
    c.lineWidth = 3;
    if (p.caixa.borda === 'tracejada') c.setLineDash([12, 8]);
    c.beginPath(); c.moveTo(bx, by + bh); c.lineTo(bx + bw, by + bh); c.stroke();
    c.restore();
  }
}

function tratar(img, w, h, p, { tinta = 0, cor = p.cores.destaque, efeito, fim }, inteiro) {
  const tela = createCanvas(w, h);
  const c = tela.getContext('2d');
  const e = Math.max(w / img.width, h / img.height);
  c.fillStyle = p.cores.caixa;
  c.fillRect(0, 0, w, h);
  c.drawImage(img, (w - img.width * e) / 2, (h - img.height * e) / 2, img.width * e, img.height * e);
  if (efeito === 'reticula') reticula(c, w, h, p);
  if (tinta) {
    // "color" troca o tom e mantém os claros e escuros da imagem.
    c.globalCompositeOperation = 'color';
    c.globalAlpha = tinta;
    c.fillStyle = cor;
    c.fillRect(0, 0, w, h);
    c.globalAlpha = 1;
    c.globalCompositeOperation = 'source-over';
  }
  if (efeito === 'monitor') {
    const g = c.createRadialGradient(w / 2, h / 2, h * 0.3, w / 2, h / 2, w * 0.62);
    g.addColorStop(0, 'rgba(3,10,6,.12)'); g.addColorStop(1, 'rgba(3,10,6,.8)');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(3,10,6,.42)';
    for (let y = 0; y < h; y += 5) c.fillRect(0, y, w, 2);
  } else if (efeito === 'noite') {
    const g = c.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, 'rgba(23,15,46,.55)'); g.addColorStop(0.6, 'rgba(143,91,255,.16)'); g.addColorStop(1, 'rgba(255,79,200,.35)');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    espalhar(c, w, h, 26, (n) => { c.globalAlpha = 0.35 + (n % 5) * 0.12; c.fillStyle = '#ffffff'; estrela(c, 3 + (n % 4) * 2, 4, 0.25); c.fill(); });
  } else if (efeito === 'papel') {
    c.fillStyle = 'rgba(255,248,236,.2)'; c.fillRect(0, 0, w, h);
    espalhar(c, w, h, 14, (n) => { c.globalAlpha = 0.55; c.fillStyle = n % 2 ? '#ffffff' : p.cores.borda; c.rotate((n % 5 - 2) * 0.15); coracao(c, 7 + (n % 3) * 3); c.fill(); });
  } else if (efeito === 'vidro') {
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, 'rgba(255,255,255,.42)'); g.addColorStop(0.42, 'rgba(255,255,255,.1)'); g.addColorStop(0.43, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
  }
  if (fim === 'fusao' && !inteiro) {
    // Termina na cor da caixa: o banner vira parte do cartão.
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(p.cores.caixa.slice(i, i + 2), 16));
    const f = c.createLinearGradient(0, h * 0.5, 0, h);
    f.addColorStop(0, `rgba(${r},${g},${b},0)`); f.addColorStop(0.7, `rgba(${r},${g},${b},.6)`); f.addColorStop(1, `rgba(${r},${g},${b},1)`);
    c.fillStyle = f; c.fillRect(0, 0, w, h);
  }
  return tela;
}

/** Posições sempre iguais, para o mesmo perfil sair igual toda vez. */
function espalhar(c, w, h, quantos, desenhar) {
  let s = 11;
  const sorte = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let n = 0; n < quantos; n++) {
    c.save();
    c.translate(sorte() * w, sorte() * h * 0.8);
    desenhar(n);
    c.restore();
  }
}

/** Foto de jornal xerocado: a luz de cada pedaço vira o tamanho de um ponto preto. */
function reticula(c, w, h, p) {
  const passo = 7;
  const [cols, lins] = [Math.ceil(w / passo), Math.ceil(h / passo)];
  const mini = createCanvas(cols, lins);
  const m = mini.getContext('2d');
  m.drawImage(c.canvas, 0, 0, w, h, 0, 0, cols, lins);
  const { data } = m.getImageData(0, 0, cols, lins);
  c.fillStyle = p.cores.caixa;
  c.globalAlpha = 0.72;
  c.fillRect(0, 0, w, h);
  c.globalAlpha = 1;
  c.fillStyle = p.cores.texto;
  // Estica os tons até o claro virar papel e o escuro virar tinta, senão foto noturna sai toda preta.
  const luzes = Array.from({ length: cols * lins }, (_, i) => (data[i * 4] * 0.3 + data[i * 4 + 1] * 0.59 + data[i * 4 + 2] * 0.11) / 255);
  const ordem = [...luzes].sort((a, b) => a - b);
  const [min, max] = [ordem[Math.floor(ordem.length * 0.05)], ordem[Math.floor(ordem.length * 0.9)]];
  for (let l = 0; l < lins; l++) for (let k = 0; k < cols; k++) {
    const luz = max - min < 0.05 ? luzes[l * cols + k] : Math.min(1, Math.max(0, (luzes[l * cols + k] - min) / (max - min)));
    const r = passo * 0.62 * (1 - luz) ** 0.75;
    if (r < 0.7) continue;
    c.beginPath(); c.arc((k + (l % 2 ? 0.5 : 0)) * passo + passo / 2, l * passo + passo / 2, r, 0, Math.PI * 2); c.fill();
  }
}

function barraDeJanela(c, x, y, w, p) {
  c.fillStyle = p.cores.destaque;
  c.fillRect(x, y, w, BARRA);
  const cor = corSobre(p.cores.destaque);
  c.fillStyle = cor;
  c.font = fonte(p.fonteTitulo, 20, true);
  c.textBaseline = 'middle';
  c.fillText('Perfil', x + 14, y + BARRA / 2 + 1);
  c.strokeStyle = cor;
  c.lineWidth = 2;
  // Minimizar, aumentar e fechar. Dá lugar ao adesivo do canto, se houver.
  const canto = p.adesivos.some((a) => a.pos === 'topo-dir') ? 58 : 0;
  for (let i = 0; i < 3; i++) {
    const bx = x + w - 92 - canto + i * 29;
    const by = y + 9;
    c.strokeRect(bx, by, 20, 20);
    c.beginPath();
    if (i === 0) { c.moveTo(bx + 5, by + 14); c.lineTo(bx + 15, by + 14); }
    else if (i === 1) c.rect(bx + 5, by + 5, 10, 10);
    else { c.moveTo(bx + 5, by + 5); c.lineTo(bx + 15, by + 15); c.moveTo(bx + 15, by + 5); c.lineTo(bx + 5, by + 15); }
    c.stroke();
  }
}
