// As imagens da loja: a vitrine e o balcão com um item só.
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { CORES } from '../cores.js';
import { GANHOS, PRECOS, itensDaLoja } from '../loja.js';
import { cx, pinta } from './artes.js';
import { TEMAS } from './catalogo.js';
import { fotoOuLetra } from './enfeites.js';
import { carregarFontes, fonte } from './fontes.js';
import { desenharIcone, numero } from './progresso.js';
import { encurtar } from './texto.js';

export const L = 1600;
export const A = 900;
const TINTA = '#3b2014';
const hex = (n) => `#${n.toString(16).padStart(6, '0')}`;

function parede(c) {
  c.fillStyle = '#fbe7bf'; c.fillRect(0, 0, L, A);
  c.fillStyle = '#f7dca9';
  for (let x = 0; x < L; x += 80) c.fillRect(x, 0, 40, A);
}

/** Toldo listrado com a placa e o saldo. */
function toldo(c, { moedas, gemas }) {
  const n = 20, w = L / n;
  c.save();
  c.shadowColor = 'rgba(59,32,20,.35)'; c.shadowBlur = 14; c.shadowOffsetY = 8;
  c.beginPath(); c.moveTo(0, 0); c.lineTo(L, 0); c.lineTo(L, 112);
  for (let i = n; i > 0; i--) c.arc((i - 0.5) * w, 112, w / 2, 0, Math.PI);
  c.closePath(); pinta(c, '#fff8ea');
  c.shadowColor = 'transparent';
  c.fillStyle = '#d8342f';
  for (let i = 0; i < n; i += 2) { c.beginPath(); c.moveTo(i * w, 0); c.lineTo((i + 1) * w, 0); c.lineTo((i + 1) * w, 112); c.arc((i + 0.5) * w, 112, w / 2, 0, Math.PI); c.closePath(); c.fill(); }
  c.shadowColor = 'rgba(59,32,20,.45)';
  cx(c, 48, 26, 560, 104, 14); pinta(c, TINTA);
  cx(c, L - 48 - 452, 34, 452, 88, 14); pinta(c, TINTA);
  c.restore();
  c.save();
  c.textBaseline = 'middle';
  c.strokeStyle = '#ffd23f'; c.lineWidth = 4;
  cx(c, 57, 35, 542, 86, 9); c.stroke();
  c.fillStyle = '#ffd23f';
  c.textAlign = 'center';
  c.font = fonte('cartaz', 62); c.fillText('Loja do Robbie', 328, 81);
  c.textAlign = 'left';
  c.fillStyle = '#ffffff';
  c.font = fonte('inter', 34, true);
  [['moedas', moedas], ['gemas', gemas]].forEach(([q, v], i) => {
    const x = L - 48 - 452 + 24 + i * 226;
    desenharIcone(c, q, x + 26, 78, 50);
    c.fillText(numero(v), x + 62, 79);
  });
  c.restore();
}

function madeira(c, y, h) {
  const g = c.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, '#b9743a'); g.addColorStop(1, '#8a4f22');
  c.save();
  c.shadowColor = 'rgba(59,32,20,.4)'; c.shadowBlur = 12; c.shadowOffsetY = 8;
  c.fillStyle = g; c.fillRect(0, y, L, h);
  c.restore();
  c.fillStyle = '#d99655'; c.fillRect(0, y, L, 6);
}

/** Etiqueta de preço, centrada em x. Devolve a largura. */
function etiqueta(c, x, y, item, meu, k = 1) {
  const { moedas, gemas } = PRECOS[item];
  const texto = meu ? 'Já é seu' : numero(moedas ?? gemas);
  c.save();
  c.font = fonte('inter', 30 * k, true);
  c.textBaseline = 'middle';
  const icone = meu ? 0 : 44 * k;
  const w = c.measureText(texto).width + icone + 40 * k;
  const h = 54 * k;
  c.shadowColor = 'rgba(59,32,20,.4)'; c.shadowBlur = 6; c.shadowOffsetY = 4;
  cx(c, x - w / 2, y - h / 2, w, h, 10 * k); pinta(c, meu ? '#1f7a4d' : '#fffdf6');
  c.shadowColor = 'transparent';
  if (!meu) desenharIcone(c, moedas ? 'moedas' : 'gemas', x - w / 2 + 34 * k, y, 38 * k);
  c.fillStyle = meu ? '#ffffff' : TINTA;
  c.fillText(texto, x - w / 2 + 20 * k + icone, y + 1);
  c.restore();
  return w;
}

/** Lata de tinta, com a base em y. */
function lata(c, x, y, w, cor) {
  const h = w * 1.02;
  const [topo, aba] = [y - h, w * 0.13];
  c.save();
  c.strokeStyle = '#8d949c'; c.lineWidth = w * 0.03;
  c.beginPath(); c.ellipse(x, topo + aba, w * 0.5, w * 0.52, 0, Math.PI, 0); c.stroke();
  const g = c.createLinearGradient(x - w / 2, 0, x + w / 2, 0);
  g.addColorStop(0, '#9aa1a9'); g.addColorStop(0.3, '#f4f6f8'); g.addColorStop(1, '#858c94');
  c.beginPath(); c.moveTo(x - w / 2, topo + aba); c.lineTo(x - w / 2, y - aba); c.ellipse(x, y - aba, w / 2, aba, 0, Math.PI, 0, true); c.lineTo(x + w / 2, topo + aba); c.closePath(); pinta(c, g);
  // Rótulo na cor da tinta
  c.beginPath(); c.moveTo(x - w / 2, topo + h * 0.4); c.ellipse(x, topo + h * 0.4, w / 2, aba, 0, Math.PI, 0, true); c.lineTo(x + w / 2, y - h * 0.24); c.ellipse(x, y - h * 0.24, w / 2, aba, 0, 0, Math.PI); c.closePath(); pinta(c, cor);
  c.beginPath(); c.ellipse(x, topo + aba, w / 2, aba, 0, 0, 7); pinta(c, '#dfe3e7');
  c.beginPath(); c.ellipse(x, topo + aba, w * 0.43, aba * 0.78, 0, 0, 7); pinta(c, cor);
  // Escorrido
  c.beginPath(); c.moveTo(x + w * 0.1, topo + aba * 1.7);
  for (const [dx, alto] of [[0.1, 0.2], [0.2, 0.34], [0.3, 0.16]]) { c.lineTo(x + w * dx, topo + aba * 1.7 + h * alto); c.arc(x + w * (dx + 0.045), topo + aba * 1.7 + h * alto, w * 0.045, Math.PI, 0, true); c.lineTo(x + w * (dx + 0.09), topo + aba * 1.7); }
  c.closePath(); pinta(c, cor);
  c.restore();
}

/** previas: { 'tema:id': png do perfil da pessoa nesse tema } */
export async function desenharVitrine({ moedas, gemas, compras, previas }) {
  carregarFontes();
  const tela = createCanvas(L, A);
  const c = tela.getContext('2d');
  parede(c);

  // ---------- prateleira dos temas ----------
  const temas = itensDaLoja('tema');
  const yT = 520;
  madeira(c, yT, 34);
  const passo = (L - 96) / Math.max(2, temas.length);
  const w = Math.min(520, passo - 48);
  const h = (w * 9) / 16;
  c.textBaseline = 'middle';
  for (const [i, item] of temas.entries()) {
    const x = 48 + passo * (i + 0.5);
    c.save();
    c.shadowColor = 'rgba(59,32,20,.45)'; c.shadowBlur = 14; c.shadowOffsetX = 6; c.shadowOffsetY = 6;
    cx(c, x - w / 2 - 12, yT - h - 24, w + 24, h + 24, 8); pinta(c, TINTA);
    c.restore();
    if (previas[item]) c.drawImage(await loadImage(previas[item]), x - w / 2, yT - h - 12, w, h);
    c.textAlign = 'left';
    c.font = fonte('inter', 30, true);
    const nome = `Tema ${TEMAS[item.split(':')[1]].nome}`;
    const lw = c.measureText(nome).width;
    const meio = x - w / 2;
    c.fillStyle = TINTA;
    c.fillText(nome, meio, yT + 68);
    etiqueta(c, meio + lw + 100, yT + 67, item, compras.includes(item), 0.86);
  }

  // ---------- prateleira das cores ----------
  const cores = itensDaLoja('cor');
  const yC = 780;
  madeira(c, yC, A - yC);
  const pc = (L - 96) / cores.length;
  cores.forEach((item, i) => {
    const cor = CORES[item.split(':')[1]];
    const x = 48 + pc * (i + 0.5);
    lata(c, x - 66, yC + 4, 112, hex(cor.cor));
    c.textAlign = 'left';
    c.fillStyle = TINTA;
    let t = 25;
    while (t > 18 && (c.font = fonte('inter', t, true)) && c.measureText(cor.nome).width > pc - 152) t--;
    c.fillText(encurtar(c, cor.nome, pc - 152), x + 6, yC - 88);
    c.font = fonte('inter', 20);
    c.fillText('cor do nome', x + 6, yC - 58);
    etiqueta(c, x, yC + 36, item, compras.includes(item), 0.78);
  });

  // ---------- como ganhar ----------
  c.fillStyle = '#ffffff';
  c.textAlign = 'center';
  c.font = fonte('inter', 23);
  c.fillText(`Nível novo: ${GANHOS.moedasPorNivel} moedas  ·  A cada ${GANHOS.niveisPorGema} níveis: 1 gema  ·  Conquista: ${GANHOS.gemasPorConquista} gema  ·  Bônus do dia: ${GANHOS.bonusDoDia} moedas`, L / 2, A - 26);
  toldo(c, { moedas, gemas });
  return tela.encode('png');
}

/** Um item só, no balcão. Tema mostra o perfil da pessoa; cor mostra o nome dela em uma conversa. */
export async function desenharItem(item, { moedas, gemas, compras, previa, nome, avatar }) {
  carregarFontes();
  const tela = createCanvas(L, A);
  const c = tela.getContext('2d');
  const [tipo, id] = item.split(':');
  const yB = 780;
  parede(c);
  madeira(c, yB, A - yB);
  c.save();
  c.shadowColor = 'rgba(59,32,20,.45)'; c.shadowBlur = 16; c.shadowOffsetX = 7; c.shadowOffsetY = 7;
  if (tipo === 'tema') {
    const h = 572, w = (h * 16) / 9;
    cx(c, (L - w) / 2 - 14, yB - h - 28, w + 28, h + 28, 10); pinta(c, TINTA);
    c.shadowColor = 'transparent';
    if (previa) c.drawImage(await loadImage(previa), (L - w) / 2, yB - h - 14, w, h);
  } else {
    const [x, y, w, h] = [500, 236, 1010, 460];
    cx(c, x, y, w, h, 18); pinta(c, '#313338');
    c.shadowColor = 'transparent';
    const foto = avatar ? await loadImage(avatar).catch(() => null) : null;
    c.textBaseline = 'middle';
    ['Olha a minha cor nova!', 'Combina comigo ou não?'].forEach((frase, i) => {
      const yy = y + 60 + i * 190;
      fotoOuLetra(c, foto, x + 44, yy, 120, nome, { destaque: '#5865f2' }, 60);
      c.font = fonte('inter', 46, true);
      c.fillStyle = hex(CORES[id].cor);
      c.fillText(encurtar(c, nome, w - 260), x + 200, yy + 32);
      c.font = fonte('inter', 36);
      c.fillStyle = '#dbdee1';
      c.fillText(frase, x + 200, yy + 88);
    });
    lata(c, 270, yB + 6, 300, hex(CORES[id].cor));
  }
  c.restore();
  c.textBaseline = 'middle';
  c.textAlign = 'left';
  c.fillStyle = '#ffffff';
  c.font = fonte('cartaz', 58);
  c.fillText(tipo === 'tema' ? `Tema ${TEMAS[id].nome}` : `Cor ${CORES[id].nome}`, 60, yB + 64);
  etiqueta(c, L - 190, yB + 62, item, compras.includes(item), 1.3);
  toldo(c, { moedas, gemas });
  return tela.encode('png');
}
