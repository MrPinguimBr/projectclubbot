// Imagens dos minigames: o menu e uma imagem para cada jogo.
// O Discord mostra a imagem com cerca de um terço do tamanho, então nenhuma letra tem menos de 32.
import { createCanvas } from '@napi-rs/canvas';
import { BALOES, ERROS_MEMORIA, JOGOS, LADO, LADO_MEMORIA, PAS, PISTAS, PREMIO_MAXIMO, nomeDaCasa } from '../jogos.js';
import { ARTES, bola, coracao, cx, estrela, pinta } from './artes.js';
import { carregarFontes, fonte } from './fontes.js';
import { desenharIcone, numero } from './progresso.js';

const L = 1600;
const A = 900;
const TINTA = '#3b2413';
const PAPEL = '#f3dfb2';
const FELTRO = '#14684a';
const OURO = '#ffd23f';
export const COR_DA_PISTA = { pelando: '#d62f2f', quente: '#ef7d22', morno: '#f2c230', frio: '#4f9fd8' };

function sombra(c, forca = 18, y = 8) { c.shadowColor = 'rgba(0,0,0,.4)'; c.shadowBlur = forca; c.shadowOffsetY = y; }
function com(c, fn) { c.save(); fn(); c.restore(); }
function escrever(c, texto, x, y, fnt, cor, lado = 'left') { c.font = fnt; c.fillStyle = cor; c.textAlign = lado; c.fillText(texto, x, y); }
function folha() {
  carregarFontes();
  const tela = createCanvas(L, A);
  const c = tela.getContext('2d');
  c.textBaseline = 'middle';
  return [tela, c];
}

// ---------- cartas ----------
function naipe(c, qual, x, y, r) {
  com(c, () => {
    c.translate(x, y);
    c.fillStyle = qual === 'copas' || qual === 'ouros' ? '#cf2b35' : '#1c1b22';
    const cabo = () => { c.beginPath(); c.moveTo(0, r * 0.1); c.quadraticCurveTo(r * 0.05, r * 0.8, r * 0.45, r); c.lineTo(-r * 0.45, r); c.quadraticCurveTo(-r * 0.05, r * 0.8, 0, r * 0.1); c.fill(); };
    if (qual === 'copas') { coracao(c, r); c.fill(); }
    if (qual === 'ouros') { c.beginPath(); c.moveTo(0, -r * 1.05); c.lineTo(r * 0.8, 0); c.lineTo(0, r * 1.05); c.lineTo(-r * 0.8, 0); c.closePath(); c.fill(); }
    if (qual === 'paus') { for (const [a, b] of [[0, -0.5], [-0.48, 0.2], [0.48, 0.2]]) { bola(c, a * r, b * r, r * 0.46); c.fill(); } cabo(); }
    if (qual === 'espadas') { com(c, () => { c.rotate(Math.PI); c.translate(0, r * 0.1); coracao(c, r * 0.95); c.fill(); }); cabo(); }
  });
}

const CW = 210;
const CH = 294;
/** `carta` null é a carta virada. (x, y) é o canto de cima. */
function desenharCarta(c, carta, x, y) {
  com(c, () => { sombra(c, 14, 6); cx(c, x, y, CW, CH, 18); pinta(c, '#fffdf6'); });
  if (!carta) {
    com(c, () => {
      cx(c, x + 12, y + 12, CW - 24, CH - 24, 10); pinta(c, '#8c2f39'); c.clip();
      c.strokeStyle = '#d98a6c'; c.lineWidth = 5;
      for (let i = -CH; i < CW + CH; i += 34) { c.beginPath(); c.moveTo(x + i, y); c.lineTo(x + i + CH, y + CH); c.moveTo(x + i, y + CH); c.lineTo(x + i + CH, y); c.stroke(); }
    });
    bola(c, x + CW / 2, y + CH / 2, 46); pinta(c, '#fffdf6');
    escrever(c, '?', x + CW / 2, y + CH / 2 + 4, fonte('cartaz', 70), '#8c2f39', 'center');
    return;
  }
  const cor = ['copas', 'ouros'].includes(carta.naipe) ? '#cf2b35' : '#1c1b22';
  escrever(c, carta.figura, x + 42, y + 48, fonte('inter', carta.figura === '10' ? 54 : 64, true), cor, 'center');
  naipe(c, carta.naipe, x + 42, y + 104, 20);
  naipe(c, carta.naipe, x + CW / 2 + 22, y + CH / 2 + 46, 66);
}

function desenharMao(c, cartas, x, y, largura) {
  const passo = cartas.length > 1 ? Math.min(CW + 22, (largura - CW) / (cartas.length - 1)) : 0;
  cartas.forEach((k, i) => desenharCarta(c, k, x + i * passo, y));
}

// ---------- peças comuns ----------
/** Uma linha com o ícone da moeda no meio do texto. Devolve onde ela termina. */
function comMoeda(c, antes, valor, depois, x, y, tam, cor) {
  c.font = fonte('inter', tam, true); c.fillStyle = cor; c.textAlign = 'left';
  c.fillText(antes, x, y);
  x += c.measureText(antes).width + tam;
  desenharIcone(c, 'moedas', x, y, tam * 1.35);
  x += tam * 0.85;
  const fim = `${valor}${depois}`;
  c.fillText(fim, x, y);
  return x + c.measureText(fim).width;
}

function fraseDoPremio({ fim, premio, recebeu }) {
  if (fim !== 'ganhou') return null;
  if (recebeu === premio) return [`${recebeu}`, ' moedas'];
  return recebeu ? [`${recebeu}`, ' (limite do dia)'] : null;
}

// ---------- menu ----------
function ilha(c, x, y, e = 1) {
  com(c, () => {
    c.translate(x, y); c.scale(e, e);
    c.beginPath(); c.moveTo(-210, 10); c.bezierCurveTo(-220, -110, -90, -120, -30, -96); c.bezierCurveTo(60, -140, 220, -90, 206, 14); c.bezierCurveTo(200, 110, 60, 96, 0, 104); c.bezierCurveTo(-90, 124, -200, 100, -210, 10); c.closePath();
    pinta(c, '#d8b36a'); c.strokeStyle = TINTA; c.lineWidth = 6; c.stroke();
    c.setLineDash([22, 16]); c.lineWidth = 8; c.lineCap = 'round';
    c.beginPath(); c.moveTo(-150, 50); c.bezierCurveTo(-90, -50, -20, 70, 40, 10); c.bezierCurveTo(60, -10, 76, -24, 96, -28); c.stroke(); c.setLineDash([]);
    c.strokeStyle = '#d62f2f'; c.lineWidth = 18;
    c.beginPath(); c.moveTo(108, -58); c.lineTo(152, -14); c.moveTo(152, -58); c.lineTo(108, -14); c.stroke();
    for (const [px, py] of [[-120, -34], [-64, -56]]) {
      c.strokeStyle = TINTA; c.lineWidth = 9; c.beginPath(); c.moveTo(px, py + 34); c.quadraticCurveTo(px + 8, py + 8, px, py - 12); c.stroke();
      for (const a of [-2.7, -2, -1.1, -0.4]) { com(c, () => { c.translate(px, py - 14); c.rotate(a); c.beginPath(); c.ellipse(22, 0, 26, 9, 0, 0, 7); pinta(c, '#3f8a45'); }); }
    }
  });
}

export function desenharMenuDeJogos({ moedas, hoje, limite, jogos }) {
  const [tela, c] = folha();
  c.fillStyle = '#2b2350'; c.fillRect(0, 0, L, A);
  c.fillStyle = 'rgba(255,255,255,.055)';
  for (let y = 0; y < 12; y++) for (let x = 0; x < 21; x++) { com(c, () => { c.translate(x * 80 + (y % 2) * 40, y * 80); c.rotate(Math.PI / 4); c.fillRect(-14, -14, 28, 28); }); }

  escrever(c, 'Minigames', 60, 92, fonte('cartaz', 120), OURO);
  com(c, () => {
    c.font = fonte('inter', 46, true);
    const w = c.measureText(numero(moedas)).width + 140;
    cx(c, L - 60 - w, 50, w, 84, 42); pinta(c, 'rgba(0,0,0,.35)');
    desenharIcone(c, 'moedas', L - 60 - w + 52, 92, 60);
    escrever(c, numero(moedas), L - 60 - w + 96, 93, fonte('inter', 46, true), '#ffffff');
  });

  const W = 724, H = 270, LADO_ARTE = 238;
  const CARTOES = {
    tesouro: [PAPEL, TINTA, '#8cc7cf', 'Siga as pistas até o baú.', (x, y) => ilha(c, x, y, 0.5)],
    palavra: ['#1f6fb2', '#ffffff', '#9fd4f2', 'Descubra letra por letra.', (x, y) => {
      balao(c, x - 50, y - 26, 0.62, 0); balao(c, x + 52, y - 40, 0.62, 1); balao(c, x, y - 58, 0.7, 2);
      ['A', '?', 'B'].forEach((l, i) => { cx(c, x - 100 + i * 68, y + 48, 62, 66, 10); pinta(c, '#ffffff'); escrever(c, l, x - 69 + i * 68, y + 84, fonte('cartaz', 50), '#1f6fb2', 'center'); });
    }],
    memoria: ['#b93a5a', '#ffffff', '#f3a9a4', 'Ache os 8 pares.', (x, y) => {
      [['coracao', -56, -54], [null, 56, -54], [null, -56, 54], ['coracao', 56, 54]].forEach(([f, dx, dy]) => cartaDaMemoria(c, f, x + dx - 48, y + dy - 48, 96));
    }],
    blackjack: [FELTRO, '#ffffff', '#1d8a62', 'Chegue perto de 21.', (x, y) => {
      [['K', 'ouros', -0.2, -46], ['A', 'espadas', 0.14, 44]].forEach(([figura, n, giro, dx]) => com(c, () => { c.translate(x + dx, y); c.rotate(giro); c.scale(0.62, 0.62); desenharCarta(c, { figura, naipe: n }, -CW / 2, -CH / 2); }));
    }],
  };
  Object.entries(JOGOS).forEach(([jogo, nome], i) => {
    const [x, y] = [60 + (i % 2) * 756, 170 + Math.floor(i / 2) * 302];
    const [fundo, cor, ceu, frase, arte] = CARTOES[jogo];
    com(c, () => { sombra(c, 24, 10); cx(c, x, y, W, H, 28); pinta(c, fundo); });
    com(c, () => { cx(c, x, y, W, H, 28); c.clip(); c.fillStyle = ceu; c.fillRect(x, y, LADO_ARTE, H); cx(c, x, y, LADO_ARTE, H); c.clip(); arte(x + LADO_ARTE / 2, y + H / 2); });
    const m = x + LADO_ARTE + 30;
    escrever(c, nome, m, y + 62, fonte('cartaz', 62), cor);
    escrever(c, frase, m, y + 128, fonte('inter', 35), cor);
    comMoeda(c, 'Até', PREMIO_MAXIMO[jogo], '', m, y + 212, 36, cor);
    const { aberta, vitorias } = jogos[jogo];
    const selo = aberta ? 'Continuar' : vitorias ? `${numero(vitorias)} ${vitorias === 1 ? 'vitória' : 'vitórias'}` : 'Novo';
    c.font = fonte('inter', 33, true);
    const w = c.measureText(selo).width + 44;
    cx(c, x + W - 24 - w, y + 182, w, 60, 30); pinta(c, cor);
    escrever(c, selo, x + W - 24 - w / 2, y + 213, fonte('inter', 33, true), fundo, 'center');
  });

  escrever(c, 'Perder não custa nada.', 60, 812, fonte('inter', 40, true), '#ffffff');
  const cheio = hoje >= limite;
  escrever(c, cheio ? 'Prêmio de hoje completo!' : `Prêmio de hoje: ${hoje} de ${limite}`, L - 60, 790, fonte('inter', 38, true), OURO, 'right');
  cx(c, 816, 822, W, 30, 15); pinta(c, 'rgba(0,0,0,.4)');
  if (hoje) { cx(c, 816, 822, Math.max(30, W * Math.min(1, hoje / limite)), 30, 15); pinta(c, OURO); }
  return tela.encode('png');
}

// ---------- caça ao tesouro ----------
function bau(c, x, y, e = 1) {
  com(c, () => {
    c.translate(x, y); c.scale(e, e); c.lineWidth = 5; c.strokeStyle = TINTA;
    cx(c, -46, -40, 92, 40, [28, 28, 0, 0]); pinta(c, '#a8602c'); c.stroke();
    cx(c, -50, -4, 100, 44, 6); pinta(c, '#8a4a1f'); c.stroke();
    for (const dx of [-24, 0, 24]) { bola(c, dx, -4, 13); pinta(c, OURO); c.lineWidth = 3; c.stroke(); }
    cx(c, -10, 8, 20, 22, 4); pinta(c, OURO); c.stroke();
  });
}

export function desenharTesouro(v) {
  const [tela, c] = folha();
  c.fillStyle = '#5aa7b3'; c.fillRect(0, 0, L, A);
  c.strokeStyle = 'rgba(255,255,255,.3)'; c.lineWidth = 5; c.lineCap = 'round';
  for (let y = 40; y < A; y += 78) for (let x = (y % 156 === 40 ? 20 : 90); x < L; x += 150) { c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 17, y - 15, x + 34, y); c.quadraticCurveTo(x + 51, y + 15, x + 68, y); c.stroke(); }

  // mapa
  const [X, Y, T] = [112, 100, 150];
  com(c, () => { sombra(c, 24, 10); cx(c, 28, 24, 860, 852, 26); pinta(c, PAPEL); });
  for (let i = 0; i < LADO; i++) {
    escrever(c, 'ABCDE'[i], X + i * T + T / 2, 66, fonte('cartaz', 58), TINTA, 'center');
    escrever(c, String(i + 1), 72, Y + i * T + T / 2 + 2, fonte('cartaz', 58), TINTA, 'center');
  }
  for (let casa = 0; casa < LADO * LADO; casa++) {
    const [x, y] = [X + (casa % LADO) * T, Y + Math.floor(casa / LADO) * T];
    const feita = v.cavadas.find((k) => k.casa === casa);
    cx(c, x + 5, y + 5, T - 10, T - 10, 14); pinta(c, (casa % LADO + Math.floor(casa / LADO)) % 2 ? '#d9b873' : '#e2c484');
    const [mx, my] = [x + T / 2, y + T / 2];
    if (feita?.pista === 'bau' || casa === v.bau) {
      cx(c, x + 5, y + 5, T - 10, T - 10, 14); pinta(c, '#fff2b8'); c.strokeStyle = feita ? '#2c8a4b' : TINTA; c.lineWidth = 8; c.stroke();
      bau(c, mx, my, 1.05);
    } else if (feita) {
      const cor = COR_DA_PISTA[feita.pista];
      cx(c, x + 5, y + 5, T - 10, T - 10, 14); pinta(c, cor);
      c.beginPath(); c.ellipse(mx, y + 52, 40, 22, 0, 0, 7); pinta(c, 'rgba(45,25,10,.6)');
      escrever(c, PISTAS[feita.pista], mx, y + 108, fonte('inter', 34, true), feita.pista === 'morno' || feita.pista === 'quente' ? TINTA : '#ffffff', 'center');
    } else {
      // Enfeite que depende só da casa, para o mapa não mudar entre uma jogada e outra nem dar pista.
      c.fillStyle = 'rgba(120,80,30,.35)';
      for (let k = 0; k < 4; k++) { bola(c, x + 30 + ((casa * 37 + k * 53) % 92), y + 30 + ((casa * 61 + k * 41) % 92), 4); c.fill(); }
    }
  }

  // lateral
  const [px, pw] = [930, 622];
  com(c, () => { sombra(c, 20, 8); cx(c, px, 24, pw, 852, 26); pinta(c, TINTA); });
  const m = px + 44;
  escrever(c, 'Caça ao tesouro', m, 92, fonte('cartaz', 76), OURO);
  escrever(c, 'Pás', m, 178, fonte('inter', 40, true), '#ffffff');
  for (let i = 0; i < PAS; i++) com(c, () => {
    c.translate(m + 142 + i * 84, 178); c.rotate(0.5); c.globalAlpha = i < v.pas ? 1 : 0.22;
    c.strokeStyle = '#d99a54'; c.lineWidth = 9; c.beginPath(); c.moveTo(0, -36); c.lineTo(0, 10); c.moveTo(-13, -36); c.lineTo(13, -36); c.stroke();
    c.beginPath(); c.moveTo(-17, 4); c.lineTo(17, 4); c.lineTo(15, 26); c.quadraticCurveTo(0, 48, -15, 26); c.closePath(); pinta(c, '#dfe5ea');
  });

  const ultima = v.cavadas.at(-1);
  const [titulo, cor] = v.fim === 'ganhou' ? ['Achou o baú!', OURO]
    : v.fim ? [`Estava em ${nomeDaCasa(v.bau)}`, '#ffffff']
      : ultima ? [`${nomeDaCasa(ultima.casa)}: ${PISTAS[ultima.pista]}`, COR_DA_PISTA[ultima.pista]] : ['Onde cavar?', '#ffffff'];
  cx(c, m, 244, pw - 88, 196, 20); pinta(c, 'rgba(255,255,255,.1)');
  escrever(c, titulo, m + 32, 314, fonte('cartaz', 68), cor);
  const premio = fraseDoPremio(v);
  if (premio) comMoeda(c, 'Ganhou', premio[0], premio[1], m + 32, 388, 38, '#ffffff');
  else escrever(c, v.fim === 'ganhou' ? 'O prêmio de hoje já acabou.' : v.fim ? 'Quase! Tente outro mapa.' : ultima ? 'Escolha a próxima casa.' : 'Escolha uma casa do mapa.', m + 32, 388, fonte('inter', 36), '#ffffff');

  escrever(c, 'Distância até o baú', m, 498, fonte('inter', 38, true), '#ffffff');
  [['pelando', '1 passo'], ['quente', '2 passos'], ['morno', '3 ou 4 passos'], ['frio', '5 ou mais']].forEach(([id, d], i) => {
    const y = 564 + i * 62;
    cx(c, m, y - 23, 46, 46, 10); pinta(c, COR_DA_PISTA[id]);
    escrever(c, PISTAS[id], m + 68, y, fonte('inter', 36, true), '#ffffff');
    escrever(c, d, m + 262, y, fonte('inter', 36), '#ffffff');
  });
  escrever(c, 'Passo não anda na diagonal.', m, 822, fonte('inter', 34), '#e6cfa3');
  return tela.encode('png');
}

// ---------- blackjack ----------
const FIM = { ganhou: 'Você ganhou!', perdeu: 'Robbie venceu', empate: 'Empate', estourou: 'Estourou!' };

export function desenharBlackjack(v) {
  const [tela, c] = folha();
  c.fillStyle = '#5a3420'; c.fillRect(0, 0, L, A);
  cx(c, 22, 22, L - 44, A - 44, 44); pinta(c, FELTRO);
  cx(c, 44, 44, L - 88, A - 88, 30); c.strokeStyle = 'rgba(255,255,255,.28)'; c.lineWidth = 5; c.stroke();

  const mao = (nome, soma, cartas, y, vale) => {
    escrever(c, nome, 90, y, fonte('cartaz', 64), '#ffffff');
    c.font = fonte('cartaz', 64);
    const x = 90 + c.measureText(nome).width + 30;
    c.font = fonte('inter', 46, true);
    const w = c.measureText(soma).width + 48;
    cx(c, x, y - 36, w, 70, 35); pinta(c, vale ? OURO : 'rgba(0,0,0,.4)');
    escrever(c, soma, x + w / 2, y + 1, fonte('inter', 46, true), vale ? '#1c1b22' : '#ffffff', 'center');
    desenharMao(c, cartas, 90, y + 48, 900);
  };
  mao('Robbie', v.fim ? String(v.somaDaMesa) : `${v.somaDaMesa} + ?`, v.mesa, 96, v.fim === 'perdeu' || v.fim === 'estourou');
  mao('Você', String(v.soma), v.eu, 500, !v.fim || v.fim === 'ganhou');

  const [px, pw] = [1046, 464];
  com(c, () => { sombra(c, 20, 8); cx(c, px, 90, pw, 720, 28); pinta(c, '#0c3a2a'); });
  const m = px + pw / 2;
  for (const [i, n] of ['espadas', 'copas', 'paus', 'ouros'].entries()) { bola(c, m - 135 + i * 90, 168, 38); pinta(c, '#fffdf6'); naipe(c, n, m - 135 + i * 90, 168, 20); }
  escrever(c, 'Blackjack', m, 278, fonte('cartaz', 92), OURO, 'center');
  escrever(c, v.fim ? FIM[v.fim] : 'Sua vez', m, 398, fonte('cartaz', 66), '#ffffff', 'center');
  const premio = fraseDoPremio(v);
  if (premio) {
    desenharIcone(c, 'moedas', m, 500, 96);
    escrever(c, premio.join(''), m, 590, fonte('inter', 38, true), '#ffffff', 'center');
  } else {
    const frases = v.fim === 'ganhou' ? ['O prêmio de hoje', 'já acabou.'] : v.fim === 'estourou' ? ['Passou de 21.', 'Não custou nada.'] : v.fim === 'empate' ? ['As duas mãos', 'valem o mesmo.'] : v.fim ? ['Não custou nada.', 'Tente outra vez.'] : ['Peça outra carta', 'ou pare aqui.'];
    frases.forEach((s, i) => escrever(c, s, m, 482 + i * 52, fonte('inter', 40), '#ffffff', 'center'));
  }
  c.fillStyle = 'rgba(255,255,255,.22)'; c.fillRect(px + 48, 650, pw - 96, 4);
  escrever(c, 'O Robbie para no 17.', m, 698, fonte('inter', 35), '#cfe9dc', 'center');
  escrever(c, 'O ás vale 1 ou 11.', m, 750, fonte('inter', 35), '#cfe9dc', 'center');
  if (v.fim === 'ganhou') for (const [x, y, r] of [[px + 104, 470, 24], [px + pw - 104, 500, 28], [px + 120, 540, 18]]) com(c, () => { c.translate(x, y); estrela(c, r); pinta(c, OURO); });
  return tela.encode('png');
}

// ---------- jogo da memória ----------
/** `figura` null é a carta virada para baixo. */
function cartaDaMemoria(c, figura, x, y, t, { achada = false, acesa = false } = {}) {
  com(c, () => { sombra(c, 10, 5); cx(c, x, y, t, t, t * 0.12); pinta(c, figura ? '#fffaf0' : '#2f3f7d'); });
  if (figura) {
    if (achada || acesa) { cx(c, x + 4, y + 4, t - 8, t - 8, t * 0.1); c.strokeStyle = achada ? '#2c8a4b' : '#ef7d22'; c.lineWidth = 9; c.stroke(); }
    com(c, () => { c.translate(x + t / 2, y + t / 2); c.scale(t / 145, t / 145); ARTES[figura](c); });
    return;
  }
  cx(c, x + t * 0.09, y + t * 0.09, t * 0.82, t * 0.82, t * 0.08); c.strokeStyle = '#8fa2e8'; c.lineWidth = Math.max(3, t * 0.025); c.stroke();
  com(c, () => { c.translate(x + t / 2, y + t / 2); estrela(c, t * 0.24); pinta(c, '#8fa2e8'); });
}

export function desenharMemoria(v) {
  const [tela, c] = folha();
  c.fillStyle = '#b93a5a'; c.fillRect(0, 0, L, A);
  c.fillStyle = 'rgba(255,255,255,.07)';
  for (let x = 0; x < L; x += 160) c.fillRect(x, 0, 80, A);

  const [X, Y, T] = [112, 100, 190];
  com(c, () => { sombra(c, 24, 10); cx(c, 28, 24, 860, 852, 26); pinta(c, '#f7d9cf'); });
  for (let i = 0; i < LADO_MEMORIA; i++) {
    escrever(c, 'ABCD'[i], X + i * T + T / 2, 66, fonte('cartaz', 58), '#5c1a2c', 'center');
    escrever(c, String(i + 1), 72, Y + i * T + T / 2 + 2, fonte('cartaz', 58), '#5c1a2c', 'center');
  }
  v.cartas.forEach((f, n) => cartaDaMemoria(c, f, X + (n % LADO_MEMORIA) * T + 7, Y + Math.floor(n / LADO_MEMORIA) * T + 5, T - 14, { achada: v.achadas.includes(n), acesa: v.viradas.includes(n) }));

  const [px, pw] = [930, 622];
  com(c, () => { sombra(c, 20, 8); cx(c, px, 24, pw, 852, 26); pinta(c, '#4a1424'); });
  const m = px + 44;
  escrever(c, 'Memória', m, 114, fonte('cartaz', 84), OURO);
  const pares = v.achadas.length / 2;
  escrever(c, `Pares: ${pares} de ${v.cartas.length / 2}`, m, 204, fonte('inter', 44, true), '#ffffff');

  const errou = !v.fim && v.viradas.length === 2;
  const acertou = !v.fim && !v.viradas.length && pares > 0;
  const titulo = v.fim === 'ganhou' ? 'Achou todos!' : v.fim ? 'Não deu!' : errou ? 'Não é par' : acertou ? 'É um par!' : v.viradas.length ? 'E a outra?' : 'Vire uma carta';
  cx(c, m, 268, pw - 88, 200, 20); pinta(c, 'rgba(255,255,255,.1)');
  escrever(c, titulo, m + 32, 336, fonte('cartaz', 72), v.fim === 'ganhou' || acertou ? OURO : '#ffffff');
  const premio = fraseDoPremio(v);
  if (premio) comMoeda(c, 'Ganhou', premio[0], premio[1], m + 32, 414, 38, '#ffffff');
  else escrever(c, v.fim === 'ganhou' ? 'O prêmio de hoje já acabou.' : v.fim ? 'Não custou nada.' : errou ? 'Guarde onde elas estão.' : v.viradas.length ? 'Ache a carta igual.' : 'Escolha pelo botão.', m + 32, 414, fonte('inter', 36), '#ffffff');

  escrever(c, 'Chances', m, 540, fonte('inter', 40, true), '#ffffff');
  for (let i = 0; i < ERROS_MEMORIA; i++) com(c, () => { c.translate(m + 40 + (i % 4) * 112, 624 + Math.floor(i / 4) * 92); c.globalAlpha = i < v.restam ? 1 : 0.2; coracao(c, 32); pinta(c, i < v.restam ? '#ff6b86' : '#ffffff'); });
  escrever(c, 'Par errado custa uma chance.', m, 812, fonte('inter', 35), '#f2bfc6');
  return tela.encode('png');
}

// ---------- palavra secreta ----------
const CORES_DE_BALAO = ['#e8463f', '#ffd23f', '#3fa65a', '#f08a2c', '#d95aa5', '#7a5bd0'];
function balao(c, x, y, e, i) {
  com(c, () => {
    c.translate(x, y); c.scale(e, e);
    c.strokeStyle = 'rgba(20,50,80,.6)'; c.lineWidth = 4;
    c.beginPath(); c.moveTo(0, 74); c.bezierCurveTo(16, 100, -16, 124, 0, 156); c.stroke();
    c.beginPath(); c.moveTo(0, 74); c.bezierCurveTo(-34, 58, -58, 20, -58, -12); c.arc(0, -12, 58, Math.PI, 0); c.bezierCurveTo(58, 20, 34, 58, 0, 74); c.closePath(); pinta(c, CORES_DE_BALAO[i % 6]);
    c.beginPath(); c.moveTo(0, 68); c.lineTo(13, 88); c.lineTo(-13, 88); c.closePath(); c.fill();
    c.beginPath(); c.ellipse(-24, -34, 9, 19, 0.5, 0, 7); pinta(c, 'rgba(255,255,255,.6)');
  });
}
function estouro(c, x, y) {
  com(c, () => {
    c.translate(x, y - 6); c.strokeStyle = 'rgba(20,50,80,.4)'; c.lineWidth = 8; c.lineCap = 'round';
    for (let k = 0; k < 8; k++) { c.rotate(Math.PI / 4); c.beginPath(); c.moveTo(0, 26); c.lineTo(0, 48); c.stroke(); }
  });
}

export function desenharPalavra(v) {
  const [tela, c] = folha();
  const ceu = c.createLinearGradient(0, 0, 0, A);
  ceu.addColorStop(0, '#7cc4ee'); ceu.addColorStop(1, '#d9f0fb');
  c.fillStyle = ceu; c.fillRect(0, 0, L, A);
  for (const [x, y, e] of [[210, 330, 1.1], [1420, 390, 1.2]]) com(c, () => {
    c.translate(x, y); c.scale(e, e); c.fillStyle = '#d3ecfa';
    for (const [dx, dy, r] of [[-70, 10, 38], [-22, -14, 54], [40, -4, 46], [84, 16, 32]]) { bola(c, dx, dy, r); c.fill(); }
    c.fillRect(-70, 10, 154, 38);
  });
  const AZUL = '#143d63';
  escrever(c, 'Palavra secreta', 64, 96, fonte('cartaz', 104), AZUL);
  c.font = fonte('inter', 46, true);
  const dica = `Dica: ${v.dica}`;
  const w = c.measureText(dica).width + 64;
  cx(c, 64, 174, w, 84, 42); pinta(c, AZUL);
  escrever(c, dica, 96, 217, fonte('inter', 46, true), '#ffffff');
  for (let i = 0; i < BALOES; i++) { const [x, y] = [L - 110 - (BALOES - 1 - i) * 132, 118 + (i % 2) * 34]; if (i < v.baloes) balao(c, x, y, 1, i); else estouro(c, x, y); }

  // a palavra
  const n = v.casas.length;
  const passo = Math.min(150, (L - 128) / n);
  const x0 = (L - passo * n) / 2;
  v.casas.forEach((l, i) => {
    const faltou = v.faltaram[i];
    com(c, () => { sombra(c, 10, 6); cx(c, x0 + i * passo + 6, 372, passo - 12, 176, 18); pinta(c, l ? (faltou ? '#ffd9d4' : '#ffffff') : '#e6f3fb'); });
    if (l) escrever(c, l, x0 + (i + 0.5) * passo, 468, fonte('cartaz', 112), faltou ? '#c23127' : AZUL, 'center');
    else { cx(c, x0 + i * passo + 24, 516, passo - 48, 10, 5); pinta(c, AZUL); }
  });

  // rodapé
  com(c, () => { sombra(c, 16, -2); c.fillStyle = AZUL; c.fillRect(0, 610, L, A - 610); });
  const titulo = v.fim === 'ganhou' ? 'Acertou!' : v.fim ? 'Os balões acabaram!' : v.tentadas.length ? (v.tentadas.at(-1).certa ? `Tem ${v.tentadas.at(-1).letra}!` : `Não tem ${v.tentadas.at(-1).letra}`) : 'Escolha uma letra';
  escrever(c, titulo, 64, 684, fonte('cartaz', 82), v.fim === 'ganhou' ? OURO : '#ffffff');
  const premio = fraseDoPremio(v);
  if (premio) comMoeda(c, 'Ganhou', premio[0], premio[1], 64, 790, 46, '#ffffff');
  else if (v.fim) escrever(c, v.fim === 'ganhou' ? 'O prêmio de hoje já acabou.' : 'Não custou nada. Tente outra palavra.', 64, 790, fonte('inter', 42), '#ffffff');
  else {
    const erradas = v.tentadas.filter((x) => !x.certa).map((x) => x.letra);
    escrever(c, erradas.length ? `Erradas: ${erradas.join('  ')}` : 'Cada letra errada estoura um balão.', 64, 772, fonte('inter', 44, true), '#ffffff');
    escrever(c, 'O botão A vale para Á, Â e Ã. O C vale para Ç.', 64, 842, fonte('inter', 35), '#bfe0f5');
  }
  return tela.encode('png');
}

export const PARTIDAS = { tesouro: desenharTesouro, palavra: desenharPalavra, memoria: desenharMemoria, blackjack: desenharBlackjack };
