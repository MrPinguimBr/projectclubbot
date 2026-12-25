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

function parede(c, h = A) {
  c.fillStyle = '#fbe7bf'; c.fillRect(0, 0, L, h);
  c.fillStyle = '#f7dca9';
  for (let x = 0; x < L; x += 80) c.fillRect(x, 0, 40, h);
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
  c.textAlign = 'left';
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
  const alto = 1264;
  const tela = createCanvas(L, alto);
  const c = tela.getContext('2d');
  parede(c, alto);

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

  // ---------- prateleiras das cores: as de sempre e as de época ----------
  const cores = itensDaLoja('cor').map((item) => ({ item, cor: CORES[item.split(':')[1]] }));
  const nomeDaCor = (nome, x, y, larg) => {
    let t = 25;
    while (t > 18 && (c.font = fonte('inter', t, true)) && c.measureText(nome).width > larg) t--;
    c.fillText(encurtar(c, nome, larg), x, y);
  };
  const deSempre = cores.filter((x) => !x.cor.epoca);
  const y1 = 780;
  madeira(c, y1, 74);
  const p1 = (L - 96) / deSempre.length;
  deSempre.forEach(({ item, cor }, i) => {
    const x = 48 + p1 * (i + 0.5);
    lata(c, x - 66, y1 + 4, 112, hex(cor.cor));
    c.textAlign = 'left';
    c.fillStyle = TINTA;
    nomeDaCor(cor.nome, x + 6, y1 - 88, p1 / 2 - 12);
    c.font = fonte('inter', 20);
    c.fillText('cor do nome', x + 6, y1 - 58);
    etiqueta(c, x, y1 + 37, item, compras.includes(item), 0.78);
  });

  // Uma placa para cada festa, com as latas dela embaixo.
  const festas = Object.entries(Object.groupBy(cores.filter((x) => x.cor.epoca), (x) => x.cor.epoca));
  const y2 = 1096;
  madeira(c, y2, alto - y2);
  const p2 = (L - 60) / festas.length;
  festas.forEach(([festa, lista], f) => {
    const x0 = 30 + p2 * f;
    c.save();
    c.font = fonte('cartaz', 34);
    c.textAlign = 'center';
    const w = c.measureText(festa).width + 56;
    c.shadowColor = 'rgba(59,32,20,.4)'; c.shadowBlur = 8; c.shadowOffsetY = 4;
    cx(c, x0 + p2 / 2 - w / 2, 874, w, 52, 10); pinta(c, TINTA);
    c.shadowColor = 'transparent';
    c.fillStyle = '#ffd23f';
    c.fillText(festa, x0 + p2 / 2, 901);
    c.restore();
    if (f) { c.fillStyle = 'rgba(59,32,20,.22)'; c.fillRect(x0 - 2, 884, 4, y2 - 896); }
    const passo = (p2 - 24) / lista.length;
    lista.forEach(({ item, cor }, i) => {
      const x = x0 + 12 + passo * (i + 0.5);
      lata(c, x, y2 + 4, 106, hex(cor.cor));
      c.textAlign = 'center';
      c.fillStyle = '#ffffff';
      nomeDaCor(cor.nome, x, y2 + 34, passo - 10);
      etiqueta(c, x, y2 + 80, item, compras.includes(item), 0.78);
    });
  });

  // ---------- como ganhar ----------
  c.fillStyle = '#ffffff';
  c.textAlign = 'center';
  c.font = fonte('inter', 23);
  c.fillText(`Nível novo: ${GANHOS.moedasPorNivel} moedas  ·  A cada ${GANHOS.niveisPorGema} níveis: 1 gema  ·  Conquista: ${GANHOS.gemasPorConquista} gema  ·  Bônus do dia: ${GANHOS.bonusDoDia} moedas`, L / 2, alto - 26);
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
