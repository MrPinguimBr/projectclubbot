import { createCanvas, loadImage } from '@napi-rs/canvas';
import { ErroUsuario } from '../erros.js';
import { conferirImagem } from './index.js';

const T = 256;
const UTIL = 206; // sobra espaço para a borda e a luz em volta

/**
 * Prepara a arte de uma figurinha: tira o fundo liso, corta as sobras e centraliza.
 * fundo: true/false, ou null para decidir sozinho. pronto: ocupa a folha toda, sem espaço para borda.
 */
export async function prepararArte(bytes, { fundo = null, tolerancia = 30, pixel = null, pronto = false } = {}) {
  conferirImagem(bytes);
  let img;
  try { img = await loadImage(bytes); } catch { throw new ErroUsuario('Não consegui abrir essa imagem. Ela pode estar corrompida.'); }
  const e = Math.min(1, 1024 / Math.max(img.width, img.height));
  const [w, h] = [Math.max(1, Math.round(img.width * e)), Math.max(1, Math.round(img.height * e))];
  const folha = createCanvas(w, h);
  const x = folha.getContext('2d');
  x.drawImage(img, 0, 0, w, h);
  const im = x.getImageData(0, 0, w, h);
  const d = im.data;

  let vazado = 0;
  for (let i = 3; i < d.length; i += 4) if (d[i] < 200) vazado++;
  const cantos = [0, w - 1, (h - 1) * w, h * w - 1].map((p) => [d[p * 4], d[p * 4 + 1], d[p * 4 + 2]]);
  const liso = vazado < w * h * 0.005 && cantos.every((c) => c.every((v, i) => Math.abs(v - cantos[0][i]) < 24));
  const tirou = fundo ?? liso;
  if (tirou) { tirarFundo(d, w, h, cantos[0], Math.min(120, Math.max(2, Number(tolerancia) || 30))); x.putImageData(im, 0, 0); }

  let [a, b, c, f] = [w, h, -1, -1];
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (d[(j * w + i) * 4 + 3] > 24) { a = Math.min(a, i); c = Math.max(c, i); b = Math.min(b, j); f = Math.max(f, j); }
  if (c < 0) throw new ErroUsuario('Não sobrou nada da imagem. Desligue "Tirar o fundo" ou diminua quanto tirar.');
  const [cw, ch] = [c - a + 1, f - b + 1];
  const k = Math.min((pronto ? T : UTIL) / cw, (pronto ? T : UTIL) / ch);
  const nitido = pixel ?? Math.max(img.width, img.height) <= 160;
  const saida = createCanvas(T, T);
  const s = saida.getContext('2d');
  s.imageSmoothingEnabled = !nitido;
  s.imageSmoothingQuality = 'high';
  s.drawImage(folha, a, b, cw, ch, (T - cw * k) / 2, (T - ch * k) / 2, cw * k, ch * k);
  return { png: await saida.encode('png'), folha: saida, fundo: tirou, pixel: nitido };
}

/** Apaga, a partir das beiradas, tudo o que tem quase a mesma cor do canto. */
function tirarFundo(d, w, h, ref, tol) {
  const limite = tol * tol * 3;
  const visto = new Uint8Array(w * h);
  const fila = new Int32Array(w * h);
  let n = 0;
  const por = (p) => {
    if (visto[p]) return;
    const i = p * 4;
    const [a, b, c] = [d[i] - ref[0], d[i + 1] - ref[1], d[i + 2] - ref[2]];
    if (d[i + 3] < 8 || a * a + b * b + c * c <= limite) { visto[p] = 1; fila[n++] = p; }
  };
  for (let i = 0; i < w; i++) { por(i); por((h - 1) * w + i); }
  for (let j = 0; j < h; j++) { por(j * w); por(j * w + w - 1); }
  for (let k = 0; k < n; k++) {
    const p = fila[k];
    const px = p % w;
    d[p * 4 + 3] = 0;
    if (px) por(p - 1);
    if (px < w - 1) por(p + 1);
    if (p >= w) por(p - w);
    if (p < w * (h - 1)) por(p + w);
  }
}
