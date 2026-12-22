// Desenhos originais usados em adesivos, figurinhas e conquistas.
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
  disquete(c) {
    c.beginPath(); for (const [x, y] of [[-42, -42], [32, -42], [42, -32], [42, 42], [-42, 42]]) c.lineTo(x, y); c.closePath(); pinta(c, '#2b59c3');
    c.fillStyle = '#c9d1dc'; c.fillRect(-22, -42, 42, 27); c.fillStyle = '#2b59c3'; c.fillRect(4, -38, 10, 19);
    c.fillStyle = '#ffffff'; c.fillRect(-30, -4, 60, 46); c.fillStyle = '#f0386b'; c.fillRect(-30, -4, 60, 9);
    c.fillStyle = '#9aa6b8'; for (const y of [14, 23, 32]) c.fillRect(-23, y, 46, 3);
  },
  cd(c) {
    bola(c, 0, 0, 46); pinta(c, '#dfe5ee');
    for (const [cor, a] of [['#ff9be3', -0.5], ['#9be7ff', 0.15], ['#d9ff9b', 0.8], ['#ffd59b', 2.7], ['#b79bff', 3.4]]) {
      c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 44, a, a + 0.5); c.closePath(); pinta(c, cor);
    }
    bola(c, 0, 0, 16); pinta(c, '#f7f9fc'); bola(c, 0, 0, 7); pinta(c, '#6d7788');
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
  caveira(c) {
    bola(c, 0, -8, 38); pinta(c, '#fbfaf5'); cx(c, -22, 14, 44, 28, 7); pinta(c, '#fbfaf5');
    for (const x of [-15, 15]) { bola(c, x, -6, 11); pinta(c, '#1a1a1a'); }
    c.beginPath(); c.moveTo(0, 6); c.lineTo(-6, 16); c.lineTo(6, 16); c.closePath(); pinta(c, '#1a1a1a');
    c.fillStyle = '#1a1a1a'; for (const x of [-10, 0, 10]) c.fillRect(x - 1.5, 26, 3, 16);
  },
  flor(c) {
    for (let i = 0; i < 6; i++) { const a = (i * TAU) / 6; bola(c, Math.cos(a) * 26, Math.sin(a) * 26, 19); pinta(c, '#ff8fc0'); }
    bola(c, 0, 0, 17); pinta(c, '#ffd23f');
  },
  cursor(c) {
    c.beginPath(); for (const [x, y] of [[-24, -46], [-24, 30], [-7, 14], [5, 42], [19, 36], [7, 9], [30, 9]]) c.lineTo(x, y);
    c.closePath(); pinta(c, '#ffffff'); c.strokeStyle = '#14181f'; c.lineWidth = 6; c.lineJoin = 'round'; c.stroke();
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
  vinil(c) {
    bola(c, 0, 0, 47); pinta(c, '#1b1b20'); c.strokeStyle = '#3c3c46'; c.lineWidth = 2; for (const r of [40, 33, 26]) { bola(c, 0, 0, r); c.stroke(); }
    c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 45, -1.1, -0.6); c.closePath(); pinta(c, '#4a4a57');
    bola(c, 0, 0, 18); pinta(c, '#e8483f'); bola(c, 0, 0, 4); pinta(c, '#ffffff');
  },
  spray(c) {
    cx(c, -20, -18, 40, 66, 7); pinta(c, '#d9dee8'); c.fillStyle = '#19a88f'; c.fillRect(-20, 0, 40, 32);
    c.beginPath(); c.moveTo(-20, -16); c.quadraticCurveTo(0, -38, 20, -16); c.closePath(); pinta(c, '#9aa6b8');
    cx(c, -8, -44, 16, 16, 3); pinta(c, '#e23d80'); for (const [x, y, r] of [[-22, -40, 5], [-34, -46, 4], [-34, -33, 6], [-45, -38, 4]]) { bola(c, x, y, r); pinta(c, '#e23d80'); }
    c.save(); c.translate(0, 16); estrela(c, 12); pinta(c, '#ffffff'); c.restore();
  },
  skate(c) {
    c.save(); c.rotate(-0.35);
    c.beginPath(); c.moveTo(-48, -16); c.quadraticCurveTo(-40, 0, -28, 0); c.lineTo(28, 0); c.quadraticCurveTo(40, 0, 48, -16); c.lineTo(48, -5); c.quadraticCurveTo(42, 12, 28, 12); c.lineTo(-28, 12); c.quadraticCurveTo(-42, 12, -48, -5); c.closePath(); pinta(c, '#ff7a3d');
    c.fillStyle = '#ffd23f'; c.fillRect(-26, 3, 52, 4);
    for (const x of [-24, 24]) { c.fillStyle = '#8b94a6'; c.fillRect(x - 5, 12, 10, 7); bola(c, x, 25, 10); pinta(c, '#2d2a32'); bola(c, x, 25, 4); pinta(c, '#ffffff'); }
    c.restore();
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
  guitarra(c) {
    c.save(); c.rotate(0.65); c.fillStyle = '#5b3a22'; c.fillRect(-5, -50, 10, 60); c.fillStyle = '#2d2a32'; c.fillRect(-9, -50, 18, 13);
    c.beginPath(); c.moveTo(-10, 2); c.quadraticCurveTo(-32, -6, -28, 14); c.quadraticCurveTo(-34, 48, 0, 48); c.quadraticCurveTo(34, 48, 28, 14); c.quadraticCurveTo(32, -6, 10, 2); c.closePath(); pinta(c, '#d8261c');
    cx(c, -14, 10, 28, 24, 5); pinta(c, '#fdf6e3'); c.fillStyle = '#2d2a32'; c.fillRect(-11, 15, 22, 5); c.fillRect(-11, 25, 22, 5); c.restore();
  },
  gato(c) {
    c.beginPath(); for (const [x, y] of [[-38, -6], [-36, -46], [-12, -28], [12, -28], [36, -46], [38, -6]]) c.lineTo(x, y); c.closePath(); pinta(c, '#4a4560');
    c.beginPath(); c.ellipse(0, 6, 42, 36, 0, 0, TAU); pinta(c, '#4a4560');
    for (const x of [-16, 16]) { c.beginPath(); c.ellipse(x, 0, 9, 11, 0, 0, TAU); pinta(c, '#d9f26a'); c.fillStyle = '#1a1a1a'; c.fillRect(x - 2, -8, 4, 16); }
    c.beginPath(); c.moveTo(-5, 14); c.lineTo(5, 14); c.lineTo(0, 20); c.closePath(); pinta(c, '#ff8fc0');
    c.strokeStyle = '#ffffff'; c.lineWidth = 2; for (const e of [-1, 1]) for (const y of [14, 22]) { c.beginPath(); c.moveTo(e * 14, y); c.lineTo(e * 38, y + (y - 18)); c.stroke(); }
  },
  lua(c) {
    c.beginPath(); c.arc(-2, 0, 44, 0.75, -0.95); c.quadraticCurveTo(-22, 2, 30, 30); c.closePath(); pinta(c, '#ffe08a');
    for (const [x, y, r] of [[-28, -8, 6], [-20, 18, 4], [-14, -26, 4]]) { bola(c, x, y, r); pinta(c, '#f2c24e'); }
    c.save(); c.translate(28, -14); estrela(c, 12); pinta(c, '#ffffff'); c.restore();
  },
  dado(c) {
    c.beginPath(); for (const [x, y] of [[0, -46], [42, -24], [0, -2], [-42, -24]]) c.lineTo(x, y); c.closePath(); pinta(c, '#ffffff');
    c.beginPath(); for (const [x, y] of [[-42, -24], [0, -2], [0, 46], [-42, 22]]) c.lineTo(x, y); c.closePath(); pinta(c, '#dfe3ee');
    c.beginPath(); for (const [x, y] of [[42, -24], [0, -2], [0, 46], [42, 22]]) c.lineTo(x, y); c.closePath(); pinta(c, '#c2c9da');
    for (const [x, y] of [[0, -24], [-30, -6], [-12, 28], [-21, 11], [12, 12], [30, 14]]) { c.beginPath(); c.ellipse(x, y, 5, y === -24 ? 3.5 : 6, 0, 0, TAU); pinta(c, '#d8261c'); }
  },
  cogumelo(c) {
    cx(c, -17, 0, 34, 44, 12); pinta(c, '#fdf0d8'); c.beginPath(); c.moveTo(-46, 8); c.bezierCurveTo(-46, -62, 46, -62, 46, 8); c.quadraticCurveTo(0, 20, -46, 8); c.closePath(); pinta(c, '#8a4fd3');
    for (const [x, y, r] of [[-20, -12, 9], [12, -28, 7], [24, -4, 8]]) { bola(c, x, y, r); pinta(c, '#e9d9ff'); }
  },
  fantasma(c) {
    c.beginPath(); c.moveTo(-34, 44); c.lineTo(-34, -8); c.bezierCurveTo(-34, -58, 34, -58, 34, -8); c.lineTo(34, 44);
    for (const [a, b] of [[23, 11], [0, -11], [-23, -34]]) c.quadraticCurveTo(a, 26, b, 44); c.closePath(); pinta(c, '#e8ecff');
    for (const x of [-12, 12]) { c.beginPath(); c.ellipse(x, -10, 6, 9, 0, 0, TAU); pinta(c, '#2b2f52'); }
    c.beginPath(); c.ellipse(0, 10, 6, 8, 0, 0, TAU); pinta(c, '#2b2f52'); for (const x of [-22, 22]) { bola(c, x, 4, 5); pinta(c, '#ffb3cf'); }
  },
  camera(c) {
    cx(c, -46, -24, 92, 62, 9); pinta(c, '#2d3a4a'); c.fillStyle = '#c9d1dc'; c.fillRect(-46, -10, 92, 10); cx(c, -18, -38, 36, 18, 5); pinta(c, '#2d3a4a');
    bola(c, 0, 8, 24); pinta(c, '#ffffff'); bola(c, 0, 8, 19); pinta(c, '#3f8fc4'); bola(c, -6, 2, 6); pinta(c, '#d6f1ff'); bola(c, 34, -16, 5); pinta(c, '#ffd23f');
  },
  trofeu(c) {
    c.strokeStyle = '#d99a1c'; c.lineWidth = 7; for (const e of [-1, 1]) { c.beginPath(); c.arc(e * 27, -20, 14, 0, TAU); c.stroke(); }
    c.beginPath(); c.moveTo(-28, -42); c.lineTo(28, -42); c.quadraticCurveTo(28, 10, 0, 14); c.quadraticCurveTo(-28, 10, -28, -42); c.closePath(); pinta(c, '#ffd23f');
    c.fillStyle = '#d99a1c'; c.fillRect(-6, 12, 12, 16); cx(c, -24, 28, 48, 15, 4); pinta(c, '#6b4423'); c.save(); c.translate(0, -18); estrela(c, 14); pinta(c, '#ffffff'); c.restore();
  },

  // ---------- Criaturas de Fita: bichos inventados para o Robbie ----------
  disquetuga(c) {
    for (const [x, y] of [[-30, 32], [22, 32]]) { c.beginPath(); c.ellipse(x, y, 11, 9, 0, 0, TAU); pinta(c, '#5fae74'); }
    c.beginPath(); c.ellipse(37, 6, 13, 12, 0, 0, TAU); pinta(c, '#7cc98d'); olho(c, 41, 3, 4);
    c.beginPath(); c.moveTo(-46, 26); c.lineTo(-52, 33); c.lineTo(-38, 32); c.closePath(); pinta(c, '#5fae74');
    c.beginPath(); c.moveTo(-44, 28); c.bezierCurveTo(-46, -52, 32, -52, 32, 28); c.closePath(); pinta(c, '#e2674a');
    cx(c, -20, -31, 28, 17, 3); pinta(c, '#f6d9c9'); c.fillStyle = '#a63d25'; c.fillRect(-3, -28, 6, 11);
    cx(c, -30, -4, 48, 25, 3); pinta(c, '#fff6ea'); c.fillStyle = '#e8a893'; for (const y of [3, 10]) c.fillRect(-24, y, 36, 3);
    c.fillStyle = '#a63d25'; c.fillRect(-46, 25, 80, 6);
  },
  cabolesma(c) {
    c.beginPath(); c.moveTo(-46, 38); c.quadraticCurveTo(-24, 18, 14, 24); c.quadraticCurveTo(26, 22, 25, -8); c.quadraticCurveTo(44, -16, 45, 6); c.quadraticCurveTo(46, 38, 18, 38); c.closePath(); pinta(c, '#f2b8d0');
    c.strokeStyle = '#f2b8d0'; c.lineWidth = 5; for (const [x, a] of [[31, 26], [40, 46]]) { c.beginPath(); c.moveTo(x, -8); c.lineTo(a, -30); c.stroke(); }
    for (const x of [26, 46]) { cx(c, x - 5, -42, 10, 13, 3); pinta(c, '#59606e'); }
    olho(c, 38, 3, 4);
    c.lineCap = 'round'; for (const [cor, l] of [['#2b3140', 12], ['#5b6a8c', 6]]) {
      c.strokeStyle = cor; c.lineWidth = l; c.beginPath();
      for (let a = 0; a < 15.5; a += 0.2) c.lineTo(-13 + Math.cos(a) * (3 + a * 1.85), -3 + Math.sin(a) * (3 + a * 1.85));
      c.stroke();
    }
    c.lineCap = 'butt';
  },
  fitossauro(c) {
    c.beginPath(); c.moveTo(-28, 24); c.quadraticCurveTo(-54, 26, -50, -6); c.quadraticCurveTo(-42, 10, -26, 4); c.closePath(); pinta(c, '#6a58c9');
    for (const x of [-20, 6]) { cx(c, x, 24, 15, 23, 6); pinta(c, '#5a49b3'); }
    cx(c, 6, -46, 40, 27, 11); pinta(c, '#7f6de0'); cx(c, 8, -30, 18, 26, 6); pinta(c, '#7f6de0'); olho(c, 24, -36, 4.5);
    c.fillStyle = '#ffffff'; for (const x of [31, 38]) { c.beginPath(); c.moveTo(x, -20); c.lineTo(x + 6, -20); c.lineTo(x + 3, -14); c.fill(); }
    cx(c, -34, -10, 62, 40, 7); pinta(c, '#7f6de0'); cx(c, -28, -4, 50, 26, 4); pinta(c, '#fbe9b7');
    cx(c, -21, 4, 36, 12, 6); pinta(c, '#3a2f7a'); for (const x of [-14, 8]) { bola(c, x, 10, 4.5); pinta(c, '#ffffff'); bola(c, x, 10, 1.8); pinta(c, '#3a2f7a'); }
    for (const x of [-26, -14, -2]) { c.beginPath(); c.moveTo(x, -9); c.lineTo(x + 6, -21); c.lineTo(x + 12, -9); c.closePath(); pinta(c, '#ff9f45'); }
  },
  pilhoca(c) {
    c.fillStyle = '#e8853a'; for (const x of [-14, 6]) { c.fillRect(x, 34, 5, 11); c.fillRect(x - 4, 43, 13, 4); }
    c.fillStyle = '#aab3c0'; c.fillRect(-9, -48, 18, 11);
    cx(c, -26, -39, 52, 76, 11); pinta(c, '#3d4454'); c.save(); cx(c, -26, -39, 52, 76, 11); c.clip(); c.fillStyle = '#f0a23a'; c.fillRect(-26, -39, 52, 42); c.restore();
    for (const e of [-1, 1]) { c.beginPath(); c.ellipse(e * 30, 8, 8, 18, e * 0.35, 0, TAU); pinta(c, '#5b6478'); }
    olho(c, -10, -18, 5); olho(c, 10, -18, 5);
    c.beginPath(); c.moveTo(-7, -9); c.lineTo(7, -9); c.lineTo(0, 0); c.closePath(); pinta(c, '#fff1d6');
    c.fillStyle = '#ffffff'; c.fillRect(-9, 17, 18, 4); c.fillRect(-2, 10, 4, 18);
  },
  botonho(c) {
    c.beginPath(); c.moveTo(-44, 38); c.bezierCurveTo(-54, -14, -30, -46, 0, -46); c.bezierCurveTo(30, -46, 54, -14, 44, 38); c.quadraticCurveTo(30, 28, 20, 38); c.quadraticCurveTo(8, 46, 0, 38); c.quadraticCurveTo(-10, 28, -20, 38); c.quadraticCurveTo(-32, 46, -44, 38); c.closePath(); pinta(c, '#35b8b0');
    c.beginPath(); c.ellipse(-20, -26, 13, 7, -0.6, 0, TAU); pinta(c, '#9be8e2');
    olho(c, -13, -8, 6); olho(c, 13, -8, 6); c.strokeStyle = '#17302f'; c.lineWidth = 3; c.beginPath(); c.arc(0, -1, 7, 0.3, 2.84); c.stroke();
    c.fillStyle = '#17605c'; c.fillRect(-32, 17, 18, 6); c.fillRect(-26, 11, 6, 18); bola(c, 18, 23, 5); pinta(c, '#ffd23f'); bola(c, 30, 14, 5); pinta(c, '#ff5c8a');
  },
  modemorcego(c) {
    for (const e of [-1, 1]) {
      c.beginPath(); c.moveTo(e * 12, -8); c.quadraticCurveTo(e * 30, -38, e * 50, -20); c.quadraticCurveTo(e * 46, 0, e * 49, 20); c.quadraticCurveTo(e * 39, 8, e * 32, 21); c.quadraticCurveTo(e * 24, 10, e * 12, 21); c.closePath(); pinta(c, '#46366e');
      c.strokeStyle = '#8d74cf'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(e * 14, -4); c.lineTo(e * 44, -15); c.moveTo(e * 14, 2); c.lineTo(e * 33, 14); c.stroke();
      c.strokeStyle = '#2d2348'; c.lineWidth = 5; c.beginPath(); c.moveTo(e * 11, -22); c.lineTo(e * 17, -47); c.stroke(); bola(c, e * 17, -46, 4); pinta(c, '#ff5c8a');
    }
    cx(c, -21, -26, 42, 58, 15); pinta(c, '#5f4a94'); olho(c, -9, -10, 6); olho(c, 9, -10, 6);
    c.fillStyle = '#ffffff'; for (const x of [-7, 3]) { c.beginPath(); c.moveTo(x, 2); c.lineTo(x + 5, 2); c.lineTo(x + 2.5, 9); c.fill(); }
    ['#5fd35f', '#ffd23f', '#5fd35f'].forEach((cor, i) => { bola(c, -10 + i * 10, 20, 3.5); pinta(c, cor); });
  },
  vinilula(c) {
    c.lineCap = 'round'; c.lineWidth = 9; [-26, -13, 0, 13, 26].forEach((x, i) => { c.strokeStyle = i % 2 ? '#e8567c' : '#ff7a9a'; c.beginPath(); c.moveTo(x * 0.8, 14); c.quadraticCurveTo(x * 1.5, 30, x * 1.1 + (i % 2 ? 7 : -7), 44); c.stroke(); }); c.lineCap = 'butt';
    bola(c, 0, -12, 36); pinta(c, '#1d1b26'); c.strokeStyle = '#45415a'; c.lineWidth = 1.8; for (const r of [31, 26]) { bola(c, 0, -12, r); c.stroke(); }
    c.beginPath(); c.moveTo(0, -12); c.arc(0, -12, 34, -1.2, -0.75); c.closePath(); pinta(c, '#5d5878');
    bola(c, 0, -12, 20); pinta(c, '#ff7a9a'); olho(c, -8, -14, 5); olho(c, 8, -14, 5);
    c.beginPath(); c.arc(0, -6, 4, 0, Math.PI); pinta(c, '#5a1530');
  },
  auroraia(c) {
    c.strokeStyle = '#4b2fa8'; c.lineWidth = 5; c.lineCap = 'round'; c.beginPath(); c.moveTo(0, 20); c.quadraticCurveTo(-8, 36, 6, 48); c.stroke(); c.lineCap = 'butt';
    const g = c.createLinearGradient(-50, 0, 50, 0); g.addColorStop(0, '#ff6fc4'); g.addColorStop(0.35, '#7a5cff'); g.addColorStop(0.65, '#2fb6ff'); g.addColorStop(1, '#ff9d5c');
    c.beginPath(); c.moveTo(-9, -38); c.quadraticCurveTo(0, -30, 9, -38); c.quadraticCurveTo(16, -28, 24, -24); c.quadraticCurveTo(40, -18, 50, 6); c.quadraticCurveTo(24, 4, 8, 26); c.lineTo(-8, 26); c.quadraticCurveTo(-24, 4, -50, 6); c.quadraticCurveTo(-40, -18, -24, -24); c.quadraticCurveTo(-16, -28, -9, -38); c.closePath(); c.fillStyle = g; c.fill();
    c.beginPath(); c.ellipse(0, -4, 12, 24, 0, 0, TAU); c.globalAlpha = 0.35; pinta(c, '#ffffff'); c.globalAlpha = 1;
    for (const [x, y, r] of [[-30, -6, 4], [30, -6, 4], [-20, -14, 2.5], [20, -14, 2.5], [0, 12, 3]]) { c.save(); c.translate(x, y); estrela(c, r * 1.7, 4, 0.3); pinta(c, '#ffffff'); c.restore(); }
    olho(c, -7, -20, 4); olho(c, 7, -20, 4);
  },
};
