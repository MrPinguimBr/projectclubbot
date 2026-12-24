// Formato "Mensageiro": uma janela de conversa, com a lista de contatos à esquerda, as mensagens no meio e as imagens à direita.
import { corSobre } from '../perfil.js';
import { bola, cx, pinta } from './artes.js';
import { montar, temConteudo } from './blocos.js';
import { BLOCOS } from './catalogo.js';
import { desenharFoto } from './enfeites.js';
import { fonte } from './fontes.js';
import { nomeComClube } from './nome.js';
import { ALTURA_FAIXA, desenharFaixa } from './progresso.js';
import { encurtar, quebrar } from './texto.js';

export const L = 1920;
const M = 24; // da imagem até a janela
const W = L - M * 2;
const PAD = 20; // da janela até o conteúdo
const TITULO = 52;
const FOTO = 168;
const LISTA = 400;
const LADO = 440;
const NIVEL = 690;
const VAO = 16;
const X = M + PAD;
const DENTRO = W - PAD * 2;
const Y0 = M + TITULO + PAD;
const DICA = 40;
const RESPOSTA = 78;
const RODAPE = 48;
const NA_LISTA = ['top8', 'clubes'];
const NO_LADO = ['conquistas', 'piclog'];
export const BANNER = { x: X, y: Y0, w: DENTRO, h: 160, desce: 160 + VAO };

export function planejarMensageiro(regua, d, fotos, t, corte) {
  const p = d.perfil;
  const visiveis = p.blocos.filter((b) => b.visivel && temConteudo(b.id, d)).map((b) => b.id);
  const texto = (conteudo, tam, w, max, forte = false) => {
    regua.font = fonte(p.fonteTexto, tam, forte);
    return quebrar(regua, conteudo, w, max);
  };

  // ---------- topo: foto, nome e recado pessoal ----------
  const wTopo = DENTRO - FOTO - 28 - NIVEL - 28;
  const nome = nomeComClube(regua, p, fotos.clube, wTopo, 46);
  const linhas = [
    ...(p.status ? texto(p.status, 23, wTopo, 2).map((s) => ({ s })) : []),
    ...(p.humor ? texto(`Humor: ${p.humor}`, 21, wTopo, 2).map((s) => ({ s, menor: true })) : []),
  ];
  const hTexto = nome.t * 1.3 + linhas.length * 31;
  const hTopo = Math.max(FOTO, Math.ceil(hTexto) + 8);
  const yFaixa = Y0 + (hTopo - ALTURA_FAIXA) / 2;
  const yCorpo = Y0 + hTopo + VAO;

  const livre = Math.floor(fotos.H - yCorpo - VAO - RODAPE - M - fotos.desce);
  /** Cada parte da janela usa a maior letra que cabe nela. */
  const ajustar = (maior, fazer) => {
    let r;
    for (let k = maior; k >= 15; k -= 2) { r = fazer(k); if (r.h <= livre) break; }
    return r;
  };

  // ---------- lista de contatos e imagens ----------
  const coluna = (ids, w) => ajustar(23, (tl) => {
    const grupos = [];
    let y = 12;
    for (const id of visiveis.filter((b) => ids.includes(b))) {
      const corpo = montar(regua, id, d, fotos, tl, w - 36, corte);
      grupos.push({ y, titulo: id === 'top8' ? `${BLOCOS.top8} (${d.top8.length})` : BLOCOS[id], corpo });
      y += 40 + corpo.altura + 20;
    }
    return { grupos, w, h: y };
  });
  const lista = coluna(NA_LISTA, LISTA);
  const lado = coluna(NO_LADO, LADO);

  // ---------- conversa ----------
  const espaco = (x) => (x.grupos.length ? x.w + VAO : 0);
  const wConversa = DENTRO - espaco(lista) - espaco(lado);
  const wMsg = wConversa - 36 - 18;
  const conversa = ajustar(31, (tm) => {
    const passo = Math.round(tm * 1.42);
    const falas = [];
    let y = DICA + 18;
    const falar = (quem, corpo) => {
      falas.push({ y, quem, corpo });
      y += passo + corpo.altura + 28;
    };
    const mensagem = (conteudo, max) => {
      const partes = texto(conteudo, tm, wMsg, max);
      return {
        altura: partes.length * passo,
        desenhar(c, x, yy) {
          c.font = fonte(p.fonteTexto, tm);
          partes.forEach((l, i) => c.fillText(l, x, yy + passo * (i + 0.76)));
        },
      };
    };
    if (visiveis.includes('sobre')) falar([p.nome, 'diz:'], mensagem(p.sobre, Math.round(18 * corte)));
    else falar(['Robbie', 'diz:'], mensagem('Ninguém escreveu nada por aqui ainda. Para mudar o perfil, use /editar.', 4));
    return { falas, tm, passo, h: y + VAO + RESPOSTA };
  });
  const h = Math.max(lista.h, lado.h, conversa.h, livre);
  return {
    t, blocos: [], altura: Math.round(yCorpo + h + VAO + RODAPE + M) + fotos.desce,
    janela: { linhas, hTexto, hTopo, yFaixa, yCorpo, lista, lado, xConversa: X + espaco(lista), ...conversa, h, wConversa, clube: fotos.clube },
  };
}

/** A janela em si. Fica atrás de tudo e cobre a imagem inteira. */
export function desenharJanela(c, A, p) {
  const h = A - M * 2;
  c.save();
  c.shadowColor = 'rgba(16,48,92,.4)'; c.shadowBlur = 18; c.shadowOffsetY = 5;
  cx(c, M, M, W, h, 14); pinta(c, p.cores.borda);
  c.shadowColor = 'transparent';
  cx(c, M + 3, M + 3, W - 6, h - 6, 11);
  c.clip();
  const g = c.createLinearGradient(0, M, 0, M + 520);
  g.addColorStop(0, '#d3e7fa'); g.addColorStop(1, '#f1f7fd');
  c.fillStyle = g; c.fillRect(M, M, W, h);

  // Barra de título
  const azul = c.createLinearGradient(0, M, 0, M + TITULO);
  azul.addColorStop(0, '#2f74bd'); azul.addColorStop(1, p.cores.destaque);
  c.fillStyle = azul; c.fillRect(M, M, W, TITULO);
  const claro = corSobre(p.cores.destaque);
  c.fillStyle = claro;
  cx(c, M + 18, M + 15, 28, 19, 7); c.fill();
  c.beginPath(); c.moveTo(M + 24, M + 31); c.lineTo(M + 24, M + 41); c.lineTo(M + 34, M + 33); c.fill();
  c.fillStyle = p.cores.destaque;
  for (const x of [25, 32, 39]) { bola(c, M + x, M + 24.5, 2); c.fill(); }
  c.fillStyle = claro;
  c.textBaseline = 'middle';
  c.font = fonte(p.fonteTexto, 21, true);
  c.fillText(encurtar(c, `${p.nome} - Conversa`, W - 200), M + 58, M + TITULO / 2 + 1);
  c.strokeStyle = claro; c.lineWidth = 2.5;
  for (let i = 0; i < 3; i++) {
    const [x, y] = [M + W - 114 + i * 34, M + 14];
    cx(c, x, y, 26, 24, 5);
    if (i === 2) pinta(c, '#c93a2b');
    c.stroke();
    c.beginPath();
    if (i === 0) { c.moveTo(x + 7, y + 17); c.lineTo(x + 19, y + 17); }
    else if (i === 1) c.rect(x + 7, y + 7, 12, 10);
    else { c.moveTo(x + 8, y + 7); c.lineTo(x + 18, y + 17); c.moveTo(x + 18, y + 7); c.lineTo(x + 8, y + 17); }
    c.stroke();
  }
  c.restore();
}

function painel(c, x, y, w, h, p, cor) {
  cx(c, x, y, w, h, p.caixa.raio); pinta(c, cor);
  c.strokeStyle = p.cores.borda; c.lineWidth = 2; c.stroke();
}

export function desenharMensageiro(c, { janela: q }, d, foto, papel) {
  const p = d.perfil;
  c.save();
  // ---------- topo ----------
  desenharFoto(c, foto, X, Y0, FOTO, p.nome, p);
  const xt = X + FOTO + 28;
  const nome = nomeComClube(c, p, q.clube, DENTRO - FOTO - 28 - NIVEL - 28, 46);
  let y = Y0 + (q.hTopo - q.hTexto) / 2 + nome.t * 0.6;
  nome.desenhar(xt, y);
  y += nome.t * 0.7 + 15;
  c.textBaseline = 'middle';
  for (const l of q.linhas) {
    c.fillStyle = p.cores.texto;
    c.font = fonte(p.fonteTexto, l.menor ? 21 : 23);
    c.fillText(l.s, xt, y);
    y += 31;
  }

  // ---------- nível, moedas e gemas ----------
  const xn = X + DENTRO - NIVEL;
  painel(c, xn, q.yFaixa, NIVEL, ALTURA_FAIXA, p, p.cores.caixa);
  desenharFaixa(c, xn, q.yFaixa, NIVEL, p, d);

  // ---------- lista de contatos e imagens ----------
  for (const [x, { grupos, w }] of [[X, q.lista], [X + DENTRO - LADO, q.lado]]) {
    if (!grupos.length) continue;
    painel(c, x, q.yCorpo, w, q.h, p, p.cores.caixa);
    for (const g of grupos) {
      const gy = q.yCorpo + g.y;
      c.fillStyle = '#dcebfa'; c.fillRect(x + 1, gy, w - 2, 32);
      c.fillStyle = p.cores.titulo;
      c.beginPath(); c.moveTo(x + 16, gy + 12); c.lineTo(x + 28, gy + 12); c.lineTo(x + 22, gy + 21); c.fill();
      c.textBaseline = 'middle';
      c.font = fonte(p.fonteTexto, 19, true);
      c.fillText(g.titulo, x + 38, gy + 17);
      c.save();
      c.textBaseline = 'alphabetic';
      c.fillStyle = p.cores.texto;
      g.corpo.desenhar(c, x + 18, gy + 44);
      c.restore();
    }
  }

  // ---------- conversa ----------
  const xc = q.xConversa;
  const hMsg = q.h - RESPOSTA - VAO;
  painel(c, xc, q.yCorpo, q.wConversa, hMsg, p, p.cores.caixa);
  if (papel) {
    // Papel de parede da conversa, claro o bastante para ler por cima.
    c.save();
    cx(c, xc + 1, q.yCorpo + 1, q.wConversa - 2, hMsg - 2, p.caixa.raio); c.clip();
    const k = Math.max(q.wConversa / papel.width, hMsg / papel.height);
    c.globalAlpha = 0.3;
    c.drawImage(papel, xc + (q.wConversa - papel.width * k) / 2, q.yCorpo + (hMsg - papel.height * k) / 2, papel.width * k, papel.height * k);
    c.restore();
  }
  c.save();
  cx(c, xc + 1, q.yCorpo + 1, q.wConversa - 2, DICA, [p.caixa.raio, p.caixa.raio, 0, 0]); pinta(c, '#fff6d6');
  c.fillStyle = '#5c4a12';
  c.textBaseline = 'middle';
  c.font = fonte(p.fonteTexto, 17);
  c.fillText('Dica: nunca passe a sua senha em uma conversa.', xc + 18, q.yCorpo + DICA / 2 + 1);
  c.restore();
  for (const f of q.falas) {
    const fy = q.yCorpo + f.y;
    c.textBaseline = 'alphabetic';
    c.font = fonte(p.fonteTexto, q.tm);
    c.fillStyle = papel ? p.cores.titulo : '#5b6b80';
    const nome = encurtar(c, f.quem[0], q.wConversa - 44 - c.measureText(` ${f.quem[1]}`).width);
    c.fillText(`${nome} ${f.quem[1]}`, xc + 18, fy + q.passo * 0.76);
    c.fillStyle = p.cores.texto;
    f.corpo.desenhar(c, xc + 36, fy + q.passo + 6);
  }

  // ---------- resposta e barra de baixo ----------
  const yr = q.yCorpo + q.h - RESPOSTA;
  painel(c, xc, yr, q.wConversa, RESPOSTA, p, p.cores.caixa);
  c.textBaseline = 'middle';
  c.font = fonte(p.fonteTexto, 19);
  c.fillStyle = '#5b6b80';
  c.fillText('Responda pelo botão Recados', xc + 18, yr + RESPOSTA / 2 + 1);
  c.strokeStyle = p.cores.destaque; c.lineWidth = 2;
  const xCursor = xc + 28 + c.measureText('Responda pelo botão Recados').width;
  c.beginPath(); c.moveTo(xCursor, yr + 27); c.lineTo(xCursor, yr + RESPOSTA - 27); c.stroke();
  const yb = q.yCorpo + q.h + VAO + (RODAPE - 12) / 2;
  c.font = fonte(p.fonteTexto, 18);
  c.fillStyle = p.cores.texto;
  const { recados } = d.contagem;
  const n = (v, um, varios) => `${v.toLocaleString('pt-BR')} ${v === 1 ? um : varios}`;
  c.fillText(n(recados, 'recado', 'recados'), X + 2, yb);
  c.textAlign = 'right';
  c.fillText(n(d.visitas, 'visita', 'visitas'), X + DENTRO - 2, yb);
  c.restore();
}
