// A tela do baú diário: o baú à esquerda, o que saiu à direita e a trilha até o mega-baú embaixo.
// As artes são do Project Club e ficam em src/render/baus, em 640 por 640. Nenhuma letra tem menos de 32.
import { fileURLToPath } from 'node:url';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { DIARIO, RARIDADES, SEQUENCIA } from '../baus.js';
import { bola, cx, pinta } from './artes.js';
import { carregarFontes, fonte } from './fontes.js';
import { desenharIcone, numero } from './progresso.js';

const L = 1600;
const A = 900;
const NOITE = '#1b2145';
const ARCO = ['#ff5a5a', '#ffa53d', '#ffe14d', '#66d96b', '#4fc3ff', '#b57bff'];
const arte = (nome) => loadImage(fileURLToPath(new URL(`./baus/${nome}.webp`, import.meta.url)));

/**
 * estado: o de verBau. momento: 'pronto' (ainda não abriu), 'suspense' (fechado, já com a raridade) ou 'aberto'.
 * bau: { raridade, moedas, gemas, mega }, menos em 'pronto'.
 */
export async function desenharBau(estado, momento, bau) {
  carregarFontes();
  const tela = createCanvas(L, A);
  const c = tela.getContext('2d');
  c.textBaseline = 'middle';
  const com = (fn) => { c.save(); fn(); c.restore(); };
  const escrever = (t, x, y, f, cor, lado = 'left') => { c.font = f; c.fillStyle = cor; c.textAlign = lado; c.fillText(t, x, y); };
  const raridade = bau && RARIDADES[bau.raridade];
  const ultra = bau?.raridade === 'ultralendario';
  const CX = 420, CY = 400;

  // ---------- fundo com raios na cor da raridade ----------
  c.fillStyle = NOITE; c.fillRect(0, 0, L, A);
  com(() => {
    c.translate(CX, CY + 30);
    for (let i = 0; i < 18; i++) {
      c.rotate(Math.PI / 9);
      c.beginPath(); c.moveTo(0, 0); c.lineTo(-170, -1500); c.lineTo(170, -1500); c.closePath();
      c.globalAlpha = momento === 'pronto' ? 0.07 : 0.2;
      pinta(c, ultra ? ARCO[i % 6] : raridade?.cor ?? '#ffffff');
    }
  });
  const luz = c.createRadialGradient(CX, CY + 30, 40, CX, CY + 30, 470);
  luz.addColorStop(0, 'rgba(255,255,255,.4)'); luz.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = luz; c.fillRect(0, 0, 940, A);

  // ---------- topo ----------
  escrever(bau?.mega ? 'Mega-baú' : 'Baú diário', 60, 78, fonte('cartaz', 82), '#ffd23f');
  com(() => {
    c.font = fonte('inter', 44, true);
    const [m, g] = [numero(estado.moedas), numero(estado.gemas)];
    const w = c.measureText(m).width + c.measureText(g).width + 230;
    const x = L - 60 - w;
    cx(c, x, 36, w, 84, 42); pinta(c, 'rgba(0,0,0,.45)');
    desenharIcone(c, 'moedas', x + 54, 78, 58);
    escrever(m, x + 94, 79, fonte('inter', 44, true), '#ffffff');
    const x2 = x + 94 + c.measureText(m).width + 62;
    desenharIcone(c, 'gemas', x2, 78, 58);
    escrever(g, x2 + 40, 79, fonte('inter', 44, true), '#ffffff');
  });

  // ---------- baú ----------
  com(() => { c.beginPath(); c.ellipse(CX, CY + 252, 270, 34, 0, 0, 7); pinta(c, 'rgba(0,0,0,.4)'); });
  const T = 560;
  if (momento === 'pronto') {
    // Só a sombra: a raridade é surpresa.
    const s = createCanvas(T, T);
    const x = s.getContext('2d');
    x.drawImage(await arte('lendario-fechado'), 0, 0, T, T);
    x.globalCompositeOperation = 'source-in';
    x.fillStyle = '#0d1129'; x.fillRect(0, 0, T, T);
    c.drawImage(s, CX - T / 2, CY - T / 2);
    escrever('?', CX, CY + 12, fonte('cartaz', 290), '#ffd23f', 'center');
  } else {
    const nome = bau.mega ? `mega-${momento === 'aberto' ? 'aberto' : bau.raridade}` : `${bau.raridade}-${momento === 'aberto' ? 'aberto' : 'fechado'}`;
    c.drawImage(await arte(nome), CX - T / 2, CY - T / 2, T, T);
  }

  // ---------- lado direito ----------
  const X = 800;
  if (momento === 'pronto') {
    escrever('O que vai sair hoje?', X, 208, fonte('cartaz', 76), '#ffffff');
    Object.entries(RARIDADES).forEach(([id, r], i) => {
      const y = 292 + i * 62;
      if (id === 'ultralendario') { const g = c.createLinearGradient(X, 0, X + 44, 0); ARCO.forEach((k, n) => g.addColorStop(n / 5, k)); cx(c, X, y - 22, 44, 44, 10); pinta(c, g); } else { cx(c, X, y - 22, 44, 44, 10); pinta(c, r.cor); }
      escrever(r.nome, X + 68, y + 1, fonte('inter', 40, true), '#ffffff');
      escrever(`${DIARIO[id].peso}%`, X + 500, y + 1, fonte('inter', 40), '#cdd4f5', 'right');
    });
  } else {
    let cor = raridade.cor;
    c.font = fonte('cartaz', 112);
    if (ultra) { cor = c.createLinearGradient(X, 0, X + c.measureText(raridade.nome).width, 0); ARCO.forEach((k, n) => cor.addColorStop(n / 5, k)); }
    escrever(raridade.nome, X, 270, fonte('cartaz', 112), cor);
    if (momento === 'suspense') escrever('Abrindo...', X, 400, fonte('inter', 60, true), '#ffffff');
    else {
      escrever('Você ganhou', X, 366, fonte('inter', 44, true), '#cdd4f5');
      let y = 462;
      for (const [q, n, um, varios] of [['moedas', bau.moedas, 'moeda', 'moedas'], ['gemas', bau.gemas, 'gema', 'gemas']]) {
        if (!n) continue;
        desenharIcone(c, q, X + 46, y, 92);
        escrever(numero(n), X + 116, y + 2, fonte('cartaz', 92), '#ffffff');
        const w = c.measureText(numero(n)).width;
        escrever(n === 1 ? um : varios, X + 116 + w + 24, y + 10, fonte('inter', 46), '#cdd4f5');
        y += 112;
      }
    }
  }

  // ---------- trilha ----------
  c.fillStyle = 'rgba(0,0,0,.42)'; c.fillRect(0, 700, L, A - 700);
  const [y, passo, x0] = [780, 242, 130];
  c.fillStyle = 'rgba(255,255,255,.22)'; c.fillRect(x0, y - 5, passo * SEQUENCIA, 10);
  if (estado.feitos) { c.fillStyle = '#3fbf6b'; c.fillRect(x0, y - 5, passo * (estado.feitos === SEQUENCIA ? SEQUENCIA : estado.feitos - 1), 10); }
  for (let d = 1; d <= SEQUENCIA; d++) {
    const x = x0 + passo * (d - 1);
    const feito = d <= estado.feitos;
    const agora = estado.podeAbrir && d === estado.feitos + 1;
    bola(c, x, y, 42); pinta(c, feito ? '#3fbf6b' : '#39427a');
    if (agora) { c.strokeStyle = '#ffd23f'; c.lineWidth = 8; bola(c, x, y, 42); c.stroke(); }
    if (feito) { c.strokeStyle = '#ffffff'; c.lineWidth = 11; c.lineCap = c.lineJoin = 'round'; c.beginPath(); c.moveTo(x - 18, y + 2); c.lineTo(x - 5, y + 16); c.lineTo(x + 20, y - 14); c.stroke(); }
    else escrever(String(d), x, y + 3, fonte('cartaz', 48), '#ffffff', 'center');
    escrever(agora ? 'Hoje' : `Dia ${d}`, x, y + 74, fonte('inter', 34, agora), agora ? '#ffd23f' : '#cdd4f5', 'center');
  }
  const xm = x0 + passo * SEQUENCIA + 30;
  c.drawImage(await arte('mega-ultralendario'), xm - 104, y - 140, 208, 208);
  escrever(estado.megas ? (estado.megas === 1 ? 'Pronto!' : `${estado.megas} prontos!`) : 'Mega-baú', xm, y + 74, fonte('inter', 34, true), estado.megas ? '#ffd23f' : '#ffffff', 'center');
  return tela.encode('png');
}
