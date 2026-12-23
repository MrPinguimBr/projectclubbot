// Desenhos originais usados nas conquistas e nos fundos.
const TAU = Math.PI * 2;

// ---------- formas ----------
export function estrela(c, r, pontas = 5, dentro = 0.45) {
  c.beginPath();
  for (let i = 0; i < pontas * 2; i++) {
    const a = (i * Math.PI) / pontas - Math.PI / 2;
    const d = i % 2 ? r * dentro : r;
    c.lineTo(Math.cos(a) * d, Math.sin(a) * d);
  }
  c.closePath();
}
export function coracao(c, r) {
  c.beginPath();
  c.moveTo(0, r * 0.9);
  c.bezierCurveTo(-r * 1.5, -r * 0.1, -r * 0.8, -r * 1.15, 0, -r * 0.4);
  c.bezierCurveTo(r * 0.8, -r * 1.15, r * 1.5, -r * 0.1, 0, r * 0.9);
  c.closePath();
}
export const cx = (c, x, y, w, h, r = 0) => { c.beginPath(); c.roundRect(x, y, w, h, r); };
export const bola = (c, x, y, r) => { c.beginPath(); c.arc(x, y, r, 0, TAU); };
export const pinta = (c, cor) => { c.fillStyle = cor; c.fill(); };

/** Olho preto com brilho. */
function olho(c, x, y, r) {
  bola(c, x, y, r); pinta(c, '#1a1724'); bola(c, x - r * 0.3, y - r * 0.35, r * 0.38); pinta(c, '#ffffff');
}

// ---------- artes: cada uma cabe em um quadrado de -50 a 50 ----------
export const ARTES = {
  estrela(c) { estrela(c, 48); pinta(c, '#ffd23f'); c.save(); c.scale(0.6, 0.6); estrela(c, 48); pinta(c, '#ffe98a'); c.restore(); },
  coracao(c) { coracao(c, 44); pinta(c, '#f0386b'); c.beginPath(); c.ellipse(-20, -18, 6, 11, 0.7, 0, TAU); pinta(c, '#ffc2d3'); },
  raio(c) {
    c.beginPath();
    for (const [x, y] of [[12, -48], [-30, 6], [-4, 6], [-14, 48], [32, -10], [4, -10]]) c.lineTo(x, y);
    c.closePath(); pinta(c, '#ffd500');
  },
  cassete(c) {
    cx(c, -48, -32, 96, 64, 7); pinta(c, '#2d2a32'); cx(c, -39, -24, 78, 40, 4); pinta(c, '#ffb238');
    c.fillStyle = '#e8483f'; c.fillRect(-39, -9, 78, 7);
    cx(c, -25, -7, 50, 18, 9); pinta(c, '#2d2a32');
    for (const x of [-15, 15]) { bola(c, x, 2, 7); pinta(c, '#ffffff'); bola(c, x, 2, 3); pinta(c, '#2d2a32'); }
    c.beginPath(); for (const [x, y] of [[-24, 32], [-18, 20], [18, 20], [24, 32]]) c.lineTo(x, y); c.closePath(); pinta(c, '#57525f');
  },
  controle(c) {
    cx(c, -48, -24, 96, 48, 22); pinta(c, '#7a5cff');
    c.fillStyle = '#1f1836'; c.fillRect(-37, -5, 26, 10); c.fillRect(-29, -13, 10, 26);
    bola(c, 18, 6, 7); pinta(c, '#ffd23f'); bola(c, 34, -6, 7); pinta(c, '#ff5c8a');
  },
  flor(c) {
    for (let i = 0; i < 6; i++) { const a = (i * TAU) / 6; bola(c, Math.cos(a) * 26, Math.sin(a) * 26, 19); pinta(c, '#ff8fc0'); }
    bola(c, 0, 0, 17); pinta(c, '#ffd23f');
  },
  tv(c) {
    c.strokeStyle = '#3a3f4b'; c.lineWidth = 5; c.beginPath(); c.moveTo(-20, -46); c.lineTo(0, -26); c.lineTo(22, -46); c.stroke();
    cx(c, -46, -28, 92, 68, 9); pinta(c, '#b5703c'); cx(c, -38, -20, 58, 52, 12); pinta(c, '#22303a');
    cx(c, -34, -16, 50, 44, 9); pinta(c, '#7fe0d4'); c.fillStyle = '#ffffff'; for (const y of [-8, 4, 16]) c.fillRect(-28, y, 38, 3);
    for (const y of [-8, 10]) { bola(c, 33, y, 6); pinta(c, '#ffd23f'); }
    c.fillStyle = '#3a3f4b'; c.fillRect(-32, 40, 12, 7); c.fillRect(20, 40, 12, 7);
  },
  celular(c) {
    c.save(); c.rotate(0.12); c.fillStyle = '#8b94a6'; c.fillRect(12, -50, 8, 20);
    cx(c, -25, -38, 50, 86, 12); pinta(c, '#3d5fa8'); cx(c, -18, -29, 36, 30, 4); pinta(c, '#b9e36a');
    c.fillStyle = '#2f4a16'; c.fillRect(-12, -20, 16, 4); c.fillRect(-12, -12, 24, 4);
    for (let i = 0; i < 9; i++) { cx(c, -18 + (i % 3) * 13, 9 + Math.floor(i / 3) * 12, 10, 8, 3); pinta(c, '#dfe7f7'); }
    c.restore();
  },
  modem(c) {
    c.strokeStyle = '#3a3f4b'; c.lineWidth = 5; c.beginPath(); c.moveTo(-30, -4); c.lineTo(-38, -40); c.moveTo(30, -4); c.lineTo(38, -40); c.stroke();
    cx(c, -48, -8, 96, 38, 7); pinta(c, '#e9e3d2'); cx(c, -48, 14, 96, 16, 7); pinta(c, '#cfc6ad');
    ['#5fd35f', '#5fd35f', '#ffb238', '#e8483f'].forEach((cor, i) => { bola(c, -30 + i * 14, 5, 4.5); pinta(c, cor); });
    c.strokeStyle = '#2b9fd8'; c.lineWidth = 5; for (const r of [11, 21]) { c.beginPath(); c.arc(0, -14, r, Math.PI * 1.2, Math.PI * 1.8); c.stroke(); }
  },
  fone(c) {
    c.strokeStyle = '#2d2a32'; c.lineWidth = 9; c.beginPath(); c.arc(0, 4, 36, Math.PI, 0); c.stroke();
    for (const e of [-1, 1]) { cx(c, e * 36 - 12, 0, 24, 42, 9); pinta(c, '#2d2a32'); cx(c, e * 30 - 8, 4, 16, 34, 7); pinta(c, '#19c2c9'); }
  },
  boton(c) {
    bola(c, 0, 0, 44); pinta(c, '#b51f3a'); bola(c, 0, 0, 38); pinta(c, '#f0386b');
    c.fillStyle = '#ffffff'; c.beginPath(); for (const [x, y] of [[-20, -18], [-6, -18], [0, -2], [6, -18], [20, -18], [6, 6], [6, 24], [-6, 24], [-6, 6]]) c.lineTo(x, y); c.closePath(); c.fill();
    c.beginPath(); c.ellipse(-18, -24, 12, 6, -0.7, 0, TAU); c.globalAlpha = 0.45; pinta(c, '#ffffff'); c.globalAlpha = 1;
  },
  lua(c) {
    c.beginPath(); c.arc(-2, 0, 44, 0.75, -0.95); c.quadraticCurveTo(-22, 2, 30, 30); c.closePath(); pinta(c, '#ffe08a');
    for (const [x, y, r] of [[-28, -8, 6], [-20, 18, 4], [-14, -26, 4]]) { bola(c, x, y, r); pinta(c, '#f2c24e'); }
    c.save(); c.translate(28, -14); estrela(c, 12); pinta(c, '#ffffff'); c.restore();
  },
  camera(c) {
    cx(c, -46, -24, 92, 62, 9); pinta(c, '#2d3a4a'); c.fillStyle = '#c9d1dc'; c.fillRect(-46, -10, 92, 10); cx(c, -18, -38, 36, 18, 5); pinta(c, '#2d3a4a');
    bola(c, 0, 8, 24); pinta(c, '#ffffff'); bola(c, 0, 8, 19); pinta(c, '#3f8fc4'); bola(c, -6, 2, 6); pinta(c, '#d6f1ff'); bola(c, 34, -16, 5); pinta(c, '#ffd23f');
  },

  // ---------- Criaturas de Fita: bichos inventados para o Robbie ----------
};
