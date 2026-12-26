// O Penguin Times em imagem. Desenho próprio: papel, manchete, coluna lateral e verso.
// Cada bloco se desenha em (x, y, largura) e devolve onde terminou; a página é cortada no fim do conteúdo.
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { PARTES, dataPorExtenso, lerConversa, lerEventos, paginas } from '../jornal.js';
import { bola, cx, pinta } from './artes.js';
import { carregarFontes, fonte } from './fontes.js';
import { encurtar, quebrar } from './texto.js';

const L = 1400;
const M = 50;
const ALTO = 4600;
const PAPEL = '#f3f0e7';
const TINTA = '#23262b';
const CINZA = '#666a70';
const AZUL = '#17426b';
const VERMELHO = '#c23b2a';

function pinguim(c, x, y, e) {
  c.save(); c.translate(x, y); c.scale(e, e);
  c.beginPath(); c.ellipse(-20, 62, 20, 9, 0, 0, 7); c.ellipse(20, 62, 20, 9, 0, 0, 7); pinta(c, '#f0932b');
  for (const s of [-1, 1]) { c.beginPath(); c.ellipse(s * 45, 12, 11, 34, s * -0.35, 0, 7); pinta(c, '#1c2a3a'); }
  c.beginPath(); c.moveTo(0, -66); c.bezierCurveTo(44, -66, 50, -20, 50, 14); c.bezierCurveTo(50, 50, 28, 62, 0, 62); c.bezierCurveTo(-28, 62, -50, 50, -50, 14); c.bezierCurveTo(-50, -20, -44, -66, 0, -66); pinta(c, '#1c2a3a');
  c.beginPath(); c.ellipse(0, 24, 33, 36, 0, 0, 7); pinta(c, '#ffffff');
  for (const s of [-1, 1]) { bola(c, s * 15, -30, 11); pinta(c, '#ffffff'); bola(c, s * 13, -29, 5); pinta(c, '#111111'); }
  c.beginPath(); c.moveTo(-13, -18); c.lineTo(13, -18); c.lineTo(0, -3); c.closePath(); pinta(c, '#f0932b');
  c.restore();
}

export async function desenharJornal(jornal, fotos) {
  carregarFontes();
  const { dados } = jornal;
  const imagens = {};
  for (const id of Object.keys(PARTES)) {
    const bytes = fotos[dados[id]?.foto];
    // Uma foto que não abre não impede o jornal de sair.
    if (bytes) imagens[id] = await loadImage(bytes).catch(() => null);
  }
  const folhas = paginas(dados);
  const prontas = [];
  for (const [n, folha] of folhas.entries()) prontas.push(await pagina(jornal, folha, n, folhas, imagens));
  return prontas;
}

async function pagina({ dados, numero, data }, { principal, lateral }, n, folhas, imagens) {
  const tela = createCanvas(L, ALTO);
  const c = tela.getContext('2d');
  c.fillStyle = PAPEL; c.fillRect(0, 0, L, ALTO);
  c.textBaseline = 'alphabetic';

  /** Texto corrido. Devolve o y depois da última linha. */
  const corrido = (t, x, y, w, tam, { forte = false, cor = TINTA, alto = 1.36, max = 60, f = 'inter', lado = 'left' } = {}) => {
    c.font = fonte(f, tam, forte); c.fillStyle = cor; c.textAlign = lado;
    for (const l of quebrar(c, t, w, max)) { y += tam * (l ? alto : 0.6); c.fillText(l, lado === 'center' ? x + w / 2 : x, y - tam * 0.3); }
    c.textAlign = 'left';
    return y;
  };
  const colunas = (t, x, y, w, tam) => {
    const lw = (w - 36) / 2;
    c.font = fonte('inter', tam); c.fillStyle = TINTA; c.textAlign = 'left';
    const linhas = quebrar(c, t, lw, 90);
    if (linhas.length < 7) return corrido(t, x, y, w, tam); // pouco texto partido em dois fica estranho
    const altura = (l) => tam * (l ? 1.36 : 0.6);
    const total = linhas.reduce((s, l) => s + altura(l), 0);
    let [px, py, feito, fim] = [x, y, 0, y];
    for (const l of linhas) {
      if (px === x && feito >= total / 2) { px = x + lw + 36; py = y; if (!l) continue; }
      py += altura(l); feito += altura(l);
      c.fillText(l, px, py - tam * 0.3);
      fim = Math.max(fim, py);
    }
    return fim;
  };
  const foto = (img, x, y, w, h, legenda, raio = 12) => {
    c.save();
    cx(c, x, y, w, h, raio); c.clip();
    const k = Math.max(w / img.width, h / img.height);
    c.drawImage(img, x + (w - img.width * k) / 2, y + (h - img.height * k) / 2, img.width * k, img.height * k);
    if (legenda) {
      c.font = fonte('inter', 28, true);
      const linhas = quebrar(c, legenda, w - 40, 3);
      const f = linhas.length * 36 + 22;
      c.fillStyle = 'rgba(18,22,28,.82)'; c.fillRect(x, y + h - f, w, f);
      c.fillStyle = '#ffffff';
      linhas.forEach((l, i) => c.fillText(l, x + 20, y + h - f + 40 + i * 36));
    }
    c.restore();
    cx(c, x, y, w, h, raio); c.strokeStyle = TINTA; c.lineWidth = 4; c.stroke();
    return y + h;
  };
  const fio = (x, y, w, g = 3) => { c.fillStyle = TINTA; c.fillRect(x, y, w, g); };
  const assinatura = (autor, x, y, w) => (autor ? corrido(`Por ${autor}`, x, y, w, 27, { forte: true, cor: VERMELHO, max: 1 }) + 6 : y);

  // ---------- cabeçalho ----------
  let topo;
  const rodapeDoTopo = `Edição nº ${numero}   ·   ${dataPorExtenso(data)}`;
  if (n === 0) {
    fio(M, 34, L - 2 * M, 8); fio(M, 48, L - 2 * M, 3);
    pinguim(c, M + 86, 142, 1.12);
    c.fillStyle = TINTA; c.textAlign = 'center';
    let tam = 170;
    while ((c.font = fonte('lora', tam, true)) && c.measureText('Penguin Times').width > L - 2 * M - 200) tam -= 4;
    c.fillText('Penguin Times', L / 2 + 84, 192);
    c.fillStyle = TINTA; c.fillRect(M, 236, L - 2 * M, 56);
    c.fillStyle = '#ffffff'; c.font = fonte('inter', 29, true); c.textAlign = 'left';
    c.fillText('O jornal do Project Club', M + 22, 274);
    c.textAlign = 'right'; c.fillText(rodapeDoTopo, L - M - 22, 274);
    topo = 330;
  } else {
    fio(M, 34, L - 2 * M, 8);
    c.fillStyle = TINTA; c.fillRect(M, 48, L - 2 * M, 62);
    c.fillStyle = '#ffffff'; c.font = fonte('lora', 38, true); c.textAlign = 'left'; c.fillText('Penguin Times', M + 22, 92);
    c.font = fonte('inter', 27, true); c.textAlign = 'right'; c.fillText(`${rodapeDoTopo}   ·   Verso`, L - M - 22, 89);
    topo = 146;
  }
  c.textAlign = 'left';

  // ---------- blocos da coluna principal ----------
  const materia = (id, x, y, w, grande) => {
    const d = dados[id];
    y = corrido(d.titulo, x, y, w, grande ? 82 : 58, { f: 'cartaz', alto: 1.1, max: 3 }) + 8;
    const img = imagens[id];
    if (img && !grande) {
      // Foto em pé ao lado do texto.
      const fw = Math.round(w * 0.4);
      const y1 = foto(img, x, y + 10, fw, Math.round(fw * 1.22), d.legenda);
      const x2 = x + fw + 30;
      return Math.max(y1, corrido(d.texto, x2, assinatura(d.autor, x2, y + 2, w - fw - 30), w - fw - 30, 29));
    }
    if (img) y = foto(img, x, y + 10, w, Math.round(w * 0.54), d.legenda) + 14;
    return colunas(d.texto, x, assinatura(d.autor, x, y, w), w, 29);
  };
  const BLOCOS = {
    capa: (x, y, w) => materia('capa', x, y, w, true),
    materia: (x, y, w) => materia('materia', x, y, w, false),
    verso: (x, y, w) => materia('verso', x, y, w, true),
    eventos(x, y, w) {
      const d = dados.eventos;
      const img = imagens.eventos;
      const lw = img ? Math.round(w * 0.56) : w;
      const y0 = y + 6;
      const comeco = y0 + 78;
      const itens = lerEventos(d.texto);
      // Mede desenhando fora da tela de verdade: primeiro a caixa, depois o texto por cima.
      const escreverLista = () => {
        let yy = comeco + 12;
        for (const e of itens) {
          if (e.quando) yy = corrido(e.quando, x + 26, yy, lw - 52, 26, { forte: true, cor: VERMELHO, max: 2 });
          yy = corrido(e.titulo, x + 26, yy, lw - 52, 33, { forte: true, max: 3, alto: 1.25 });
          if (e.detalhe) yy = corrido(e.detalhe, x + 26, yy, lw - 52, 27, { cor: CINZA, max: 4 });
          yy += 16;
        }
        return yy;
      };
      const fim = Math.max(escreverLista(), img ? comeco + Math.round((w - lw) * 1.05) : 0);
      const faixa = d.faixa ? (() => { c.font = fonte('inter', 30, true); return quebrar(c, d.faixa, w - 130, 3); })() : [];
      const total = fim + (faixa.length ? faixa.length * 40 + 34 : 0) - y0;
      c.save();
      cx(c, x, y0, w, total, 16); pinta(c, '#ffffff'); c.clip();
      c.fillStyle = TINTA; c.fillRect(x, y0, w, 78);
      c.fillStyle = '#ffffff'; c.font = fonte('cartaz', 48); c.fillText('Próximos eventos', x + 26, y0 + 56);
      escreverLista();
      if (img) foto(img, x + lw, comeco, w - lw, fim - comeco, d.legenda, 0);
      if (faixa.length) {
        c.fillStyle = AZUL; c.fillRect(x, fim, w, 200);
        c.fillStyle = '#ffffff'; c.font = fonte('inter', 30, true);
        faixa.forEach((l, i) => c.fillText(l, x + 100, fim + 46 + i * 40));
        bola(c, x + 52, fim + 17 + faixa.length * 20, 25); pinta(c, '#ffd23f');
        c.fillStyle = AZUL; c.font = fonte('cartaz', 40); c.textAlign = 'center'; c.fillText('!', x + 52, fim + 31 + faixa.length * 20); c.textAlign = 'left';
      }
      c.restore();
      cx(c, x, y0, w, total, 16); c.strokeStyle = TINTA; c.lineWidth = 5; c.stroke();
      return y0 + total;
    },
    segredos(x, y, w) {
      const d = dados.segredos;
      const img = imagens.segredos;
      const y0 = y + 6;
      const fw = img ? 300 : 0;
      const lw = w - 160 - (img ? fw + 30 : 0);
      const texto = () => corrido(d.texto, x + 80, corrido(d.titulo, x + 80, y0 + 168, lw, 46, { f: 'cartaz', alto: 1.12, max: 3 }) + 10, lw, 31, { f: 'maquina', alto: 1.42 });
      const fim = Math.max(texto(), img ? y0 + 190 + fw : 0);
      cx(c, x, y0, w, fim - y0 + 90, 16); pinta(c, '#21384a');
      // Fechaduras no fundo
      c.save(); cx(c, x, y0, w, fim - y0 + 90, 16); c.clip(); c.fillStyle = 'rgba(255,255,255,.07)';
      for (let py = y0 + 40; py < fim + 120; py += 120) for (let px = x + 50 + ((py - y0) % 240 > 100 ? 60 : 0); px < x + w; px += 130) { bola(c, px, py, 17); c.fill(); c.beginPath(); c.moveTo(px - 8, py + 8); c.lineTo(px + 8, py + 8); c.lineTo(px + 15, py + 46); c.lineTo(px - 15, py + 46); c.closePath(); c.fill(); }
      c.restore();
      c.fillStyle = '#ffd23f'; c.font = fonte('cartaz', 70); c.fillText('Segredos', x + 44, y0 + 90);
      c.fillStyle = '#cfe0ec'; c.font = fonte('inter', 28); c.textAlign = 'right'; c.fillText('Não conte para ninguém!', x + w - 44, y0 + 84); c.textAlign = 'left';
      c.save(); c.shadowColor = 'rgba(0,0,0,.4)'; c.shadowBlur = 18; c.shadowOffsetY = 8;
      cx(c, x + 44, y0 + 130, w - 88, fim - y0 - 96, 6); pinta(c, '#fdf8dc'); c.restore();
      c.fillStyle = 'rgba(236,180,60,.75)'; c.fillRect(x + w / 2 - 80, y0 + 114, 160, 36);
      texto();
      if (img) foto(img, x + w - 80 - fw, y0 + 184, fw, fw, '', 6);
      return fim + 96;
    },
  };

  // ---------- blocos da coluna lateral ----------
  const conversa = (t, x, y, w) => {
    for (const [i, g] of lerConversa(t).entries()) {
      if (i && g.pergunta) { c.fillStyle = 'rgba(35,38,43,.3)'; c.fillRect(x, y + 16, w, 2); y += 20; }
      if (g.pergunta) y = corrido(g.pergunta, x, y, w, 27, { forte: true, max: 12 });
      if (g.resposta) y = corrido(g.resposta, x, y, w, 27, { max: 60 });
    }
    return y;
  };
  const LATERAIS = {
    coluna(x, y, w) {
      const img = imagens.coluna;
      if (img) { y = foto(img, x, y + 4, w, Math.round(w * 0.72), '') + 6; }
      y = corrido(dados.coluna.titulo, x, y, w, 46, { f: 'cartaz', alto: 1.1, max: 3 }) + 4;
      return conversa(dados.coluna.texto, x, y, w);
    },
    piadas: (x, y, w) => conversa(dados.piadas.texto, x, corrido('Piadas', x, y, w, 52, { f: 'cartaz', alto: 1.1 }) + 2, w),
  };
  const indice = (x, y, w) => {
    fio(x, y, w, 5);
    y = corrido('Nesta edição', x, y + 6, w, 32, { forte: true });
    folhas.forEach((f, i) => {
      for (const id of [...f.principal, ...f.lateral]) {
        c.fillStyle = 'rgba(35,38,43,.25)'; c.fillRect(x, y + 6, w, 2);
        const alto = y + 44;
        c.font = fonte('inter', 27); c.fillStyle = TINTA;
        c.fillText(encurtar(c, dados[id].titulo || PARTES[id].nome, w - 100), x, alto);
        c.fillStyle = VERMELHO; c.font = fonte('inter', 25, true); c.textAlign = 'right'; c.fillText(i ? 'verso' : 'capa', x + w, alto); c.textAlign = 'left';
        y += 48;
      }
    });
    return y;
  };

  // ---------- montagem ----------
  const comLateral = n === 0 || lateral.length > 0;
  const lw = 356;
  const w = comLateral ? L - 2 * M - lw - 60 : L - 2 * M;
  let y1 = topo;
  for (const [i, id] of principal.entries()) {
    if (i) { if (!['eventos', 'segredos'].includes(id)) fio(M, y1 + 26, w, 3); y1 += 40; }
    y1 = BLOCOS[id](M, y1, w);
  }
  let y2 = topo;
  if (comLateral) {
    const x = L - M - lw;
    if (n === 0) y2 = indice(x, y2, lw) + 34;
    for (const id of lateral) y2 = LATERAIS[id](x, y2, lw) + 40;
  }
  const fim = Math.min(ALTO - 90, Math.max(y1, y2, topo + 200) + 40);
  if (comLateral) { c.fillStyle = 'rgba(35,38,43,.35)'; c.fillRect(L - M - lw - 31, topo, 2, fim - topo - 20); }
  c.fillStyle = PAPEL; c.fillRect(0, fim, L, ALTO - fim);
  fio(M, fim, L - 2 * M, 3);
  c.fillStyle = CINZA; c.font = fonte('inter', 25); c.textAlign = 'center';
  c.fillText(n === 0 && folhas.length > 1 ? 'Continua no verso' : 'Penguin Times · feito no Project Club', L / 2, fim + 40);

  const corte = createCanvas(L, Math.round(fim + 66));
  corte.getContext('2d').drawImage(tela, 0, 0);
  return corte.encode('jpeg', 90);
}
