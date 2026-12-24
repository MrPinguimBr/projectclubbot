// A imagem do painel de suporte: um balcão de atendimento, com o texto de boas-vindas e os três passos.
// O Discord mostra a imagem com cerca de um terço do tamanho, então nenhuma letra tem menos de 32.
import { createCanvas } from '@napi-rs/canvas';
import { bola, cx, pinta } from './artes.js';
import { carregarFontes, fonte } from './fontes.js';

const L = 1600;
const A = 760;
const BALCAO = 500;
const NOITE = '#16303b';
const PASSOS = [['Clique no botão', 'aqui embaixo'], ['Conte o que houve', 'e escolha o assunto'], ['Fale com a staff', 'só vocês veem']];

function sombra(c, forca = 14) { c.shadowColor = 'rgba(20,50,60,.42)'; c.shadowBlur = forca; c.shadowOffsetY = 7; }

function luminaria(c, x) {
  const luz = c.createLinearGradient(0, 60, 0, BALCAO);
  luz.addColorStop(0, 'rgba(255,240,180,.6)'); luz.addColorStop(1, 'rgba(255,240,180,0)');
  c.beginPath(); c.moveTo(x - 52, 62); c.lineTo(x + 52, 62); c.lineTo(x + 250, BALCAO); c.lineTo(x - 250, BALCAO); c.closePath(); pinta(c, luz);
  c.fillStyle = NOITE; c.fillRect(x - 3, 0, 6, 26);
  bola(c, x, 62, 17); pinta(c, '#fff4c2');
  c.beginPath(); c.moveTo(x - 24, 22); c.lineTo(x + 24, 22); c.lineTo(x + 62, 64); c.lineTo(x - 62, 64); c.closePath(); pinta(c, '#e2574c');
}

export async function desenharBalcao() {
  carregarFontes();
  const tela = createCanvas(L, A);
  const c = tela.getContext('2d');
  c.textBaseline = 'middle';

  // ---------- parede ----------
  c.fillStyle = '#b5dad5'; c.fillRect(0, 0, L, A);
  c.fillStyle = '#cfe9e5';
  for (let y = 0; y < BALCAO; y += 80) for (let x = 0; x < L; x += 80) c.fillRect(x + 2, y + 2, 76, 76);
  c.fillStyle = '#e2574c'; c.fillRect(0, 440, L, 16);
  for (const x of [300, 850, 1330]) luminaria(c, x);

  // ---------- placa com o texto ----------
  c.save();
  sombra(c, 18);
  cx(c, 60, 96, 1050, 326, 26); pinta(c, NOITE);
  c.restore();
  cx(c, 74, 110, 1022, 298, 18); c.strokeStyle = '#ffd23f'; c.lineWidth = 5; c.stroke();
  c.fillStyle = '#ffd23f'; c.font = fonte('cartaz', 118); c.fillText('Precisa de ajuda?', 116, 190);
  c.fillStyle = '#ffffff'; c.font = fonte('inter', 40);
  ['Dúvida, problema ou sugestão: conte para a gente.', 'A staff do Project Club responde por aqui.'].forEach((s, i) => c.fillText(s, 118, 290 + i * 58));

  // ---------- máquina de senha ----------
  c.save();
  c.translate(1356, 0);
  c.save(); sombra(c); cx(c, -170, 96, 340, 156, 28); pinta(c, '#e2574c'); c.restore();
  cx(c, -126, 208, 252, 20, 10); pinta(c, '#7d231c');
  c.textAlign = 'center';
  c.fillStyle = '#ffffff'; c.font = fonte('inter', 35, true); c.fillText('Retire sua senha', 0, 152);
  c.save(); sombra(c, 9);
  c.beginPath(); c.moveTo(-108, 218); c.lineTo(108, 218); c.lineTo(108, 420);
  for (let x = 108; x > -108; x -= 27) { c.lineTo(x - 13.5, 405); c.lineTo(x - 27, 420); }
  c.closePath(); pinta(c, '#fffdf4');
  c.restore();
  c.fillStyle = NOITE; c.font = fonte('cartaz', 92); c.fillText('OLÁ!', 0, 308);
  c.fillStyle = '#4b5d63'; c.font = fonte('inter', 32); c.fillText('sua vez', 0, 372);
  c.restore();

  // ---------- balcão com os três passos ----------
  c.save(); sombra(c, 16); c.shadowOffsetY = -3; c.fillStyle = '#1f4e5f'; c.fillRect(0, BALCAO, L, A); c.restore();
  c.fillStyle = '#f3efe2'; c.fillRect(0, BALCAO - 16, L, 32);
  c.fillStyle = '#d3cbb2'; c.fillRect(0, BALCAO + 12, L, 5);
  const w = 472, vao = 32, h = 168, y = 556;
  PASSOS.forEach(([forte, leve], i) => {
    const x = 60 + i * (w + vao);
    c.save(); sombra(c, 10); cx(c, x, y, w, h, 18); pinta(c, '#fffdf4'); c.restore();
    bola(c, x + 62, y + h / 2, 38); pinta(c, '#e2574c');
    c.textAlign = 'center'; c.fillStyle = '#ffffff'; c.font = fonte('cartaz', 52); c.fillText(String(i + 1), x + 60, y + h / 2 + 3);
    c.textAlign = 'left';
    c.fillStyle = NOITE; c.font = fonte('inter', 37, true); c.fillText(forte, x + 116, y + 62);
    c.fillStyle = '#4b5d63'; c.font = fonte('inter', 33); c.fillText(leve, x + 116, y + 112);
  });

  // ---------- sininho ----------
  const [sx, sy] = [1148, BALCAO - 16];
  c.save(); sombra(c, 8); cx(c, sx - 70, sy - 14, 140, 14, 5); pinta(c, '#3a2a1c'); c.restore();
  c.beginPath(); c.arc(sx, sy - 14, 56, Math.PI, 0); c.closePath(); pinta(c, '#f0b429');
  c.beginPath(); c.ellipse(sx - 22, sy - 42, 8, 18, 0.6, 0, 7); pinta(c, 'rgba(255,255,255,.65)');
  bola(c, sx, sy - 76, 10); pinta(c, '#b97d10');
  return tela.encode('png');
}
