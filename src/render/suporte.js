// A imagem do painel de suporte: um balcão de atendimento com senha de papel.
import { createCanvas } from '@napi-rs/canvas';
import { bola, cx, pinta } from './artes.js';
import { carregarFontes, fonte } from './fontes.js';

const L = 1600;
const A = 520;

export async function desenharBalcao() {
  carregarFontes();
  const tela = createCanvas(L, A);
  const c = tela.getContext('2d');
  // Azulejos
  c.fillStyle = '#bfe0dc'; c.fillRect(0, 0, L, A);
  c.fillStyle = '#d5ece8';
  for (let y = 0; y < A; y += 80) for (let x = 0; x < L; x += 80) c.fillRect(x + 3, y + 3, 74, 74);
  c.fillStyle = '#e2574c'; c.fillRect(0, 372, L, 14);
  // Balcão
  c.save();
  c.shadowColor = 'rgba(20,50,60,.4)'; c.shadowBlur = 14; c.shadowOffsetY = -3;
  c.fillStyle = '#1f4e5f'; c.fillRect(0, 418, L, A);
  c.restore();
  c.fillStyle = '#f3efe2'; c.fillRect(0, 404, L, 26);
  c.fillStyle = 'rgba(255,255,255,.09)';
  for (let x = 40; x < L; x += 190) c.fillRect(x, 452, 160, 90);

  // Painel de senhas
  c.save();
  c.shadowColor = 'rgba(20,50,60,.45)'; c.shadowBlur = 14; c.shadowOffsetY = 8;
  cx(c, 70, 52, 980, 268, 22); pinta(c, '#16303b');
  c.restore();
  c.textBaseline = 'middle';
  c.fillStyle = '#ffd23f'; c.font = fonte('cartaz', 128); c.fillText('Atendimento', 118, 148);
  c.fillStyle = '#ffffff'; c.font = fonte('inter', 37);
  c.fillText('Abra um atendimento e fale com a staff em particular.', 120, 256);

  // Sininho
  const [sx, sy] = [1105, 404];
  c.beginPath(); c.roundRect(sx - 74, sy - 14, 148, 14, 5); pinta(c, '#3a2a1c');
  c.beginPath(); c.arc(sx, sy - 14, 60, Math.PI, 0); c.closePath(); pinta(c, '#f0b429');
  c.beginPath(); c.ellipse(sx - 22, sy - 44, 9, 20, 0.6, 0, 7); pinta(c, 'rgba(255,255,255,.6)');
  bola(c, sx, sy - 80, 10); pinta(c, '#b97d10');

  // Máquina com a senha saindo
  c.save();
  c.translate(1310, 0);
  c.shadowColor = 'rgba(20,50,60,.4)'; c.shadowBlur = 14; c.shadowOffsetX = 5; c.shadowOffsetY = 6;
  cx(c, -150, 40, 300, 150, 26); pinta(c, '#e2574c');
  c.shadowColor = 'transparent';
  cx(c, -112, 150, 224, 18, 9); pinta(c, '#7d231c');
  c.textAlign = 'center';
  c.fillStyle = '#ffffff'; c.font = fonte('inter', 32, true); c.fillText('Retire sua senha', 0, 96);
  c.shadowColor = 'rgba(20,50,60,.35)'; c.shadowBlur = 9; c.shadowOffsetY = 6;
  c.beginPath(); c.moveTo(-96, 160); c.lineTo(96, 160); c.lineTo(96, 366);
  for (let x = 96; x > -96; x -= 24) { c.lineTo(x - 12, 352); c.lineTo(x - 24, 366); }
  c.closePath(); pinta(c, '#fffdf4');
  c.shadowColor = 'transparent';
  c.fillStyle = '#5b6b70'; c.font = fonte('inter', 23); c.fillText('Project Club', 0, 192);
  c.fillStyle = '#16303b'; c.font = fonte('cartaz', 78); c.fillText('OLÁ!', 0, 278);
  c.fillStyle = '#5b6b70'; c.font = fonte('inter', 21); c.fillText('você é o próximo', 0, 330);
  c.restore();
  return tela.encode('png');
}
