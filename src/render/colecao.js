// Medalhas e a imagem das conquistas, com as cores do perfil de cada pessoa.
import { createCanvas } from '@napi-rs/canvas';
import { ARTES, bola } from './artes.js';
import { CONQUISTAS } from './catalogo.js';
import { desenharCaixa, desenharFundo } from './enfeites.js';
import { carregarFontes, fonte } from './fontes.js';
import { encurtar } from './texto.js';

const METAIS = { bronze: ['#e0a070', '#a8623a'], prata: ['#eef2f7', '#98a5b5'], ouro: ['#ffe07a', '#d99a1c'] };
const T = 256; // o dobro do tamanho lógico (128), para ficar nítido
const BORDA = 13;
const recortes = new Map();

/** Arte da medalha e a silhueta branca em volta dela. */
function recortar(nome) {
  if (recortes.has(nome)) return recortes.get(nome);
  const [arte, contorno] = [createCanvas(T, T), createCanvas(T, T)];
  const a = arte.getContext('2d');
  a.translate(T / 2, T / 2);
  a.scale(2, 2);
  ARTES[nome](a);
  const k = contorno.getContext('2d');
  for (const r of [BORDA / 2, BORDA]) for (let i = 0; i < 32; i++) k.drawImage(arte, Math.cos((i * Math.PI) / 16) * r, Math.sin((i * Math.PI) / 16) * r);
  k.globalCompositeOperation = 'source-in';
  k.fillStyle = '#ffffff';
  k.fillRect(0, 0, T, T);
  recortes.set(nome, { arte, contorno });
  return recortes.get(nome);
}

/** Silhueta de uma cor só, para o que ainda não foi conseguido. */
function sombra(arte, cor) {
  const s = createCanvas(T, T);
  const x = s.getContext('2d');
  x.drawImage(arte, 0, 0);
  x.globalCompositeOperation = 'source-in';
  x.fillStyle = cor;
  x.fillRect(0, 0, T, T);
  return s;
}

/** Medalha centrada em (x, y). `t` é o diâmetro. */
export function desenharMedalha(c, id, x, y, t, { ganha = true, cores } = {}) {
  const { metal, arte } = CONQUISTAS[id];
  const [claro, escuro] = ganha ? METAIS[metal] : [cores.caixa, cores.borda];
  const r = t / 2;
  c.save();
  c.translate(x, y);
  if (!ganha) c.globalAlpha = 0.5;
  c.beginPath();
  for (let i = 0; i < 48; i++) {
    const a = (i * Math.PI) / 24;
    const d = r * (i % 2 ? 0.93 : 1);
    c.lineTo(Math.cos(a) * d, Math.sin(a) * d);
  }
  c.closePath();
  c.fillStyle = escuro;
  c.fill();
  bola(c, 0, 0, r * 0.86);
  c.fillStyle = claro;
  c.fill();
  c.strokeStyle = escuro;
  c.lineWidth = Math.max(1.5, r * 0.04);
  bola(c, 0, 0, r * 0.74);
  c.stroke();
  const k = r * 1.3;
  if (ganha) {
    const { arte: a, contorno } = recortar(arte);
    c.drawImage(contorno, -k / 2, -k / 2, k, k);
    c.drawImage(a, -k / 2, -k / 2, k, k);
  } else c.drawImage(sombra(recortar(arte).arte, cores.borda), -k / 2, -k / 2, k, k);
  c.restore();
}

/** Página com o tema da pessoa. */
function pagina(p, w, h, titulo, direita) {
  carregarFontes();
  const tela = createCanvas(w, h);
  const c = tela.getContext('2d');
  desenharFundo(c, w, h, p.fundo);
  desenharCaixa(c, 28, 28, w - 56, h - 56, { ...p, caixa: { ...p.caixa, opacidade: Math.max(0.9, p.caixa.opacidade) } });
  c.textBaseline = 'middle';
  c.textAlign = 'right';
  c.font = fonte(p.fonteTexto, 24, true);
  c.fillStyle = p.cores.texto;
  c.fillText(direita, w - 58, 72);
  const usado = c.measureText(direita).width;
  c.textAlign = 'left';
  c.font = fonte(p.fonteTitulo, 34, true);
  c.fillStyle = p.cores.titulo;
  c.fillText(encurtar(c, titulo, w - 140 - usado), 58, 72);
  c.fillStyle = p.cores.borda;
  c.fillRect(58, 104, w - 116, 2);
  return { tela, c };
}

export function desenharConquistas({ perfil: p, ganhas }) {
  const ids = Object.keys(CONQUISTAS);
  const linhas = Math.ceil(ids.length / 4);
  const { tela, c } = pagina(p, 1000, 152 + linhas * 196, 'Conquistas', `${ganhas.length} de ${ids.length}`);
  ids.forEach((id, k) => {
    const x = 170 + (k % 4) * 220;
    const y = 192 + Math.floor(k / 4) * 196;
    const ganha = ganhas.includes(id);
    desenharMedalha(c, id, x, y, 132, { ganha, cores: p.cores });
    c.textAlign = 'center';
    c.fillStyle = p.cores.texto;
    c.globalAlpha = ganha ? 1 : 0.75;
    c.font = fonte(p.fonteTexto, 21, true);
    c.fillText(encurtar(c, CONQUISTAS[id].nome, 212), x, y + 88);
    c.globalAlpha = 1;
  });
  return tela.encode('png');
}
