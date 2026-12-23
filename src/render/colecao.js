// Imagens do álbum, dos pacotes e das conquistas, com as cores do perfil de cada pessoa.
import { createCanvas } from '@napi-rs/canvas';
import { corSobre } from '../perfil.js';
import { acabamentoDe, arteDa, colar, prepararArtes, recortar } from './adesivo.js';
import { bola, cx } from './artes.js';
import { CONQUISTAS, FIGURINHAS, RARIDADES } from './catalogo.js';
import { desenharCaixa, desenharFundo } from './enfeites.js';
import { carregarFontes, fonte } from './fontes.js';
import { encurtar } from './texto.js';

const METAIS = { bronze: ['#e0a070', '#a8623a'], prata: ['#eef2f7', '#98a5b5'], ouro: ['#ffe07a', '#d99a1c'] };
/** Silhueta de uma cor só, para o que ainda não foi conseguido. */
function sombra(arte, cor) {
  const T = arte.width;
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

/** Uma figurinha com moldura da raridade. `n` é quantas a pessoa tem; 0 mostra só a silhueta. */
function desenharFigurinha(c, id, x, y, w, h, n, p, { nova = false } = {}) {
  const f = FIGURINHAS[id];
  const cor = RARIDADES[f.raridade].cor;
  c.save();
  cx(c, x, y, w, h, 12);
  if (n) {
    const g = c.createLinearGradient(x, y, x + w, y + h);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(1, { comum: '#e3eaf0', rara: '#bfe0fa', lendaria: '#ffe39a' }[f.raridade]);
    c.fillStyle = g;
    c.fill();
    if (acabamentoDe(id) === 'foil') {
      // A cartela das que são inteiras em foil também reflete.
      const h2 = c.createLinearGradient(x, y + h, x + w, y);
      ['#ffd1ee', '#fff0b8', '#cbffe2', '#c8ecff', '#dfd1ff', '#ffd1ee'].forEach((q, i) => h2.addColorStop(i / 5, q));
      c.fillStyle = h2;
      c.fill();
    }
    c.strokeStyle = cor;
    c.lineWidth = 6;
    c.stroke();
  } else {
    c.fillStyle = p.cores.borda;
    c.globalAlpha = 0.16;
    c.fill();
    c.globalAlpha = 1;
    c.setLineDash([9, 7]);
    c.strokeStyle = p.cores.borda;
    c.lineWidth = 3;
    c.stroke();
    c.setLineDash([]);
  }
  const k = Math.min(w, h - 44) * 0.94;
  const ax = x + (w - k) / 2;
  const ay = y + (h - 40 - k) / 2 + 4;
  if (n) {
    colar(c, id, x + w / 2, ay + k / 2, k * 1.04);
  } else {
    c.globalAlpha = 0.45;
    c.drawImage(sombra(arteDa(id), p.cores.borda), ax, ay, k, k);
    c.globalAlpha = 1;
  }
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = fonte('inter', 19, true);
  c.fillStyle = n ? '#1d2733' : p.cores.texto;
  c.fillText(encurtar(c, n ? f.nome : '???', w - 20), x + w / 2, y + h - 24);
  const selo = nova ? 'Nova!' : n > 1 ? `×${n}` : '';
  if (selo) {
    c.font = fonte('inter', 18, true);
    const ls = c.measureText(selo).width + 20;
    cx(c, x + w - ls + 8, y - 10, ls, 32, 16);
    c.fillStyle = nova ? '#d8261c' : cor;
    c.fill();
    c.fillStyle = corSobre(nova ? '#d8261c' : cor);
    c.fillText(selo, x + w - ls / 2 + 8, y + 7);
  }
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

/** pagina: uma das páginas de paginasDoAlbum(). quantidades: { idDaFigurinha: quantas } */
export async function desenharAlbum({ perfil: p, pagina: { nome, itens, tem, total }, quantidades }) {
  await prepararArtes(itens.map((i) => i.id));
  const { tela, c } = pagina(p, 1000, 660, nome, `${tem} de ${total}`);
  itens.forEach((i, k) => desenharFigurinha(c, i.id, 62 + (k % 4) * 224, 132 + Math.floor(k / 4) * 242, 204, 222, quantidades[i.id] ?? 0, p));
  return tela.encode('png');
}

export async function desenharPacote({ perfil: p, figurinhas }) {
  await prepararArtes(figurinhas.map((f) => f.id));
  const { tela, c } = pagina(p, 1000, 470, 'Pacote aberto', `${figurinhas.length} figurinhas`);
  figurinhas.forEach((f, k) => desenharFigurinha(c, f.id, 108 + k * 272, 142, 240, 270, 1, p, { nova: f.nova }));
  return tela.encode('png');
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
