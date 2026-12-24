// As imagens dos clubes: o mural com todos e a página de um só. Ícones sempre inteiros, sem corte nem moldura.
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { cx, pinta } from './artes.js';
import { encaixe, fotoOuLetra } from './enfeites.js';
import { carregarFontes, fonte } from './fontes.js';
import { encurtar } from './texto.js';

const L = 1600;
const M = 48;
export const POR_PAGINA = 10;
const PESSOAS = 20;
const gente = (n) => `${n.toLocaleString('pt-BR')} ${n === 1 ? 'pessoa' : 'pessoas'}`;
const abrir = (bytes) => (bytes ? loadImage(bytes).catch(() => null) : null);

/** A cor mais viva do ícone, escurecida para o texto branco ficar legível por cima. */
function corDoIcone(img) {
  if (!img) return '#17543f';
  const t = createCanvas(24, 24);
  const x = t.getContext('2d');
  x.drawImage(img, 0, 0, 24, 24);
  const d = x.getImageData(0, 0, 24, 24).data;
  const soma = Array.from({ length: 12 }, () => ({ peso: 0, s: 0, x: 0, y: 0 }));
  for (let i = 0; i < d.length; i += 4) {
    const [r, g, b] = [d[i] / 255, d[i + 1] / 255, d[i + 2] / 255];
    const [mx, mn] = [Math.max(r, g, b), Math.min(r, g, b)];
    const v = mx - mn;
    if (d[i + 3] < 128 || v < 0.15) continue;
    const h = (mx === r ? ((g - b) / v + 6) % 6 : mx === g ? (b - r) / v + 2 : (r - g) / v + 4) / 6;
    const k = soma[Math.floor(h * 12) % 12];
    k.peso += v; k.s += v * v; k.x += v * Math.cos(h * 2 * Math.PI); k.y += v * Math.sin(h * 2 * Math.PI);
  }
  const forte = soma.reduce((a, b) => (b.peso > a.peso ? b : a));
  if (forte.peso < 2) return '#2c3646'; // ícone sem cor: cinza-azulado
  const h = Math.round((Math.atan2(forte.y, forte.x) * 180) / Math.PI + 360) % 360;
  // Amarelos e verdes parecem mais claros, então descem um pouco mais.
  return `hsl(${h}, ${Math.round(Math.min(0.7, 0.35 + forte.s / forte.peso / 2) * 100)}%, ${h > 35 && h < 190 ? 22 : 30}%)`;
}

/** Quadra vista de cima. */
function quadra(c, A, cor) {
  c.fillStyle = cor; c.fillRect(0, 0, L, A);
  c.save();
  c.fillStyle = 'rgba(255,255,255,.035)';
  for (let x = 0; x < L; x += 200) c.fillRect(x, 0, 100, A);
  c.strokeStyle = 'rgba(255,255,255,.16)'; c.lineWidth = 5;
  c.strokeRect(20, 20, L - 40, A - 40);
  c.beginPath(); c.moveTo(L / 2, 20); c.lineTo(L / 2, A - 20); c.stroke();
  c.beginPath(); c.arc(L / 2, A / 2, Math.min(170, A * 0.3), 0, 7); c.stroke();
  for (const [x, a, b] of [[20, -Math.PI / 2, Math.PI / 2], [L - 20, Math.PI / 2, Math.PI * 1.5]]) { c.beginPath(); c.arc(x, A / 2, Math.min(220, A * 0.36), a, b); c.stroke(); }
  c.restore();
}

function icone(c, img, x, y, lado, nome) {
  if (!img) return fotoOuLetra(c, null, x, y, lado, nome, { destaque: '#0f3b2c' }, 0);
  const e = encaixe(img, lado, lado);
  c.drawImage(img, x + (lado - e.w) / 2, y + (lado - e.h) / 2, e.w, e.h);
}

export async function desenharMural({ itens, total, pagina, paginas }) {
  carregarFontes();
  const colunas = itens.length > 1 ? 2 : 1;
  const linhas = Math.max(1, Math.ceil(itens.length / colunas));
  const H = 156, VAO = 24;
  const A = Math.max(480, 176 + linhas * (H + VAO) + 24);
  const tela = createCanvas(L, A);
  const c = tela.getContext('2d');
  quadra(c, A, '#17543f');
  c.textBaseline = 'middle';
  c.fillStyle = '#ffffff';
  c.font = fonte('cartaz', 84); c.fillText('Clubes', M + 10, 92);
  c.textAlign = 'right';
  c.font = fonte('inter', 30);
  c.fillText(paginas > 1 ? `${total} clubes · página ${pagina + 1} de ${paginas}` : 'Cada pessoa participa de um', L - M - 10, 96);
  c.textAlign = 'left';
  if (!itens.length) { c.textAlign = 'center'; c.font = fonte('inter', 38, true); c.fillText('Nenhum clube ainda', L / 2, A / 2 + 30); }

  const w = colunas === 2 ? (L - M * 2 - VAO) / 2 : 1100;
  const x0 = colunas === 2 ? M : (L - w) / 2;
  const y0 = 168 + (A - 176 - 24 - linhas * (H + VAO)) / 2;
  for (const [i, clube] of itens.entries()) {
    const x = x0 + (i % colunas) * (w + VAO);
    const y = y0 + Math.floor(i / colunas) * (H + VAO);
    const img = await abrir(clube.foto);
    c.save();
    c.shadowColor = 'rgba(0,0,0,.35)'; c.shadowBlur = 12; c.shadowOffsetY = 6;
    cx(c, x, y, w, H, 14); pinta(c, '#fbfaf5');
    c.restore();
    c.save();
    cx(c, x, y, w, H, 14); c.clip();
    c.fillStyle = corDoIcone(img); c.beginPath(); c.moveTo(x, y); c.lineTo(x + 168, y); c.lineTo(x + 138, y + H); c.lineTo(x, y + H); c.fill();
    c.restore();
    icone(c, img, x + 18, y + 24, 108, clube.nome);
    const larg = w - 200 - (clube.dentro ? 170 : 30);
    c.fillStyle = '#1b2320';
    c.font = fonte('inter', 36, true); c.fillText(encurtar(c, clube.nome, larg), x + 188, y + 62);
    c.fillStyle = '#52605a';
    c.font = fonte('inter', 26); c.fillText(gente(clube.total), x + 188, y + 106);
    if (clube.dentro) {
      cx(c, x + w - 162, y + H / 2 - 23, 140, 46, 23); pinta(c, '#ffd23f');
      c.fillStyle = '#1b2320'; c.textAlign = 'center';
      c.font = fonte('inter', 22, true); c.fillText('Seu clube', x + w - 92, y + H / 2 + 1);
      c.textAlign = 'left';
    }
  }
  return tela.encode('png');
}

/** pessoas: [{ nome, avatar: Buffer|null }], na ordem em que entraram. */
export async function desenharClube({ nome, foto, etiqueta, pessoas }) {
  carregarFontes();
  const visiveis = pessoas.slice(0, pessoas.length > PESSOAS ? PESSOAS - 1 : PESSOAS);
  const resto = pessoas.length - visiveis.length;
  const casas = visiveis.length + (resto ? 1 : 0);
  const POR_LINHA = 10;
  const linhas = Math.max(1, Math.ceil(casas / POR_LINHA));
  const A = 430 + linhas * 166 + 34;
  const tela = createCanvas(L, A);
  const c = tela.getContext('2d');
  const [img, marca] = [await abrir(foto), await abrir(etiqueta)];
  quadra(c, A, corDoIcone(img));

  icone(c, img, M + 24, 48, 290, nome);
  const x = M + 24 + 290 + 48;
  const larg = L - M - x - 20;
  c.textBaseline = 'middle';
  c.fillStyle = '#ffffff';
  let t = 92;
  while (t > 50) { c.font = fonte('inter', t, true); if (c.measureText(nome).width <= larg) break; t -= 4; }
  c.fillText(encurtar(c, nome, larg), x, 144);
  c.font = fonte('inter', 34);
  c.fillText(pessoas.length ? `${gente(pessoas.length)} no clube` : 'Ninguém entrou ainda', x, 220);
  if (marca) {
    const e = encaixe(marca, 300, 72);
    c.drawImage(marca, x, 262, e.w, e.h);
    c.font = fonte('inter', 24);
    c.fillText('aparece ao lado do nome de quem participa', x + e.w + 22, 262 + e.h / 2);
  }

  c.fillStyle = 'rgba(0,0,0,.28)';
  cx(c, M, 384, L - M * 2, linhas * 166 + 32, 18); c.fill();
  c.fillStyle = '#ffffff';
  c.textAlign = 'center';
  if (!casas) { c.font = fonte('inter', 32); c.fillText('Que tal ser a primeira pessoa?', L / 2, 384 + 99); }
  const passo = (L - M * 2 - 24) / POR_LINHA;
  for (let i = 0; i < casas; i++) {
    const px = M + 12 + passo * ((i % POR_LINHA) + 0.5);
    const py = 384 + 24 + Math.floor(i / POR_LINHA) * 166;
    const p = visiveis[i];
    if (p) fotoOuLetra(c, await abrir(p.avatar), px - 52, py, 104, p.nome, { destaque: '#3b4657' }, 52);
    else { c.beginPath(); c.arc(px, py + 52, 52, 0, 7); c.fillStyle = 'rgba(255,255,255,.18)'; c.fill(); c.fillStyle = '#ffffff'; c.font = fonte('inter', 34, true); c.fillText(`+${resto}`, px, py + 53); }
    c.fillStyle = '#ffffff';
    c.font = fonte('inter', 21);
    c.fillText(p ? encurtar(c, p.nome, passo - 14) : 'pessoas', px, py + 128);
  }
  return tela.encode('png');
}
