import { createCanvas, loadImage } from '@napi-rs/canvas';
import { alturaTitulo, desenharAdesivo, desenharCaixa, desenharFoto, desenharFundo, desenharTitulo, fotoOuLetra } from './enfeites.js';
import { carregarFontes, fonte } from './fontes.js';
import { encurtar, quebrar } from './texto.js';
import { BLOCOS } from './catalogo.js';

const L = 1000;
const MARGEM = 44;
const VAO = 26;
const ALTURA_MAX = 1600;
const FOTO = 196;
const TOPO = MARGEM + 236 + VAO;
const RODAPE = 92;
const PAD = 22;

const abrir = async (bytes) => {
  if (!bytes) return null;
  try { return await loadImage(bytes); } catch { return null; }
};

/**
 * Desenha um perfil e devolve um PNG.
 * dados: { perfil, foto, fundo, avatar: Buffer|null, top8: [{ nome, avatar }], depoimento, clube: { nome, foto, etiqueta }|null, visitas }
 */
export async function desenharPerfil(dados) {
  carregarFontes();
  const p = dados.perfil;
  const [foto, fundo, ...amigos] = await Promise.all([
    abrir(dados.foto ?? dados.avatar), abrir(dados.fundo), ...dados.top8.map((a) => abrir(a.avatar)),
  ]);
  const emblema = await abrir(dados.clube?.foto);
  const etiqueta = await abrir(dados.clube?.etiqueta);
  const regua = createCanvas(10, 10).getContext('2d');

  let plano;
  // Primeiro diminui a letra; só depois corta linhas. "Ver em texto" mostra tudo.
  for (const [t, corte] of [[25, 1], [23, 1], [21, 1], [19, 1], [17, 1], [15, 1], [15, 0.6], [15, 0.4], [15, 0.25]]) {
    plano = planejar(regua, dados, { amigos, emblema }, t, corte);
    if (plano.altura <= ALTURA_MAX) break;
  }
  const A = Math.min(ALTURA_MAX, plano.altura);
  const tela = createCanvas(L, A);
  const c = tela.getContext('2d');
  desenharFundo(c, L, A, p.fundo, fundo);
  cabecalho(c, p, foto, dados.clube && { nome: dados.clube.nome, etiqueta, emblema });
  for (const b of plano.blocos) {
    desenharCaixa(c, b.x, b.y, b.w, b.h, p);
    desenharTitulo(c, b.x, b.y, b.w, b.titulo, plano.t, p);
    c.save();
    c.fillStyle = p.cores.texto;
    c.textBaseline = 'alphabetic';
    b.desenhar(c, b.x + PAD, b.y + b.topo, b.w - PAD * 2);
    c.restore();
  }
  rodape(c, A, dados.visitas, p);
  for (const a of p.adesivos) desenharAdesivo(c, a, L, A, createCanvas);
  return tela.encode('png');
}

function cabecalho(c, p, foto, clube) {
  const w = L - MARGEM * 2;
  desenharCaixa(c, MARGEM, MARGEM, w, 236, p);
  desenharFoto(c, foto, MARGEM + 20, MARGEM + 20, FOTO, p.nome, p);
  const x = MARGEM + 20 + FOTO + 28;
  // Deixa livre o canto onde o adesivo do topo costuma ficar.
  const larg = MARGEM + w - x - (p.adesivos.some((a) => a.pos === 'topo-dir') ? 62 : 24);
  c.save();
  c.textBaseline = 'middle';
  c.fillStyle = p.cores.titulo;
  let t = 54;
  // A etiqueta do clube acompanha o nome. Sem etiqueta própria, vale a foto do clube.
  const marca = () => {
    if (!clube) return { w: 0, h: 0, vao: 0 };
    const { etiqueta: e } = clube;
    const h = Math.max(34, t * 0.9);
    const escala = e ? Math.min(h / e.height, 190 / e.width) : 0;
    return e ? { w: e.width * escala, h: e.height * escala, vao: 14 } : { w: h, h, vao: 14 };
  };
  const largNome = () => larg - marca().w - marca().vao;
  do c.font = fonte(p.fonteTitulo, t, true); while (c.measureText(p.nome).width > largNome() && (t -= 3) > 26);
  const linhas = [];
  if (p.status) linhas.push(`“${p.status}”`);
  if (p.humor) linhas.push(`Humor: ${p.humor}`);
  c.font = fonte(p.fonteTexto, 25);
  const textos = linhas.flatMap((l) => quebrar(c, l, larg, linhas.length > 1 ? 2 : 3));
  const altura = t * 1.25 + (textos.length ? 10 + textos.length * 33 : 0);
  let y = MARGEM + 118 - altura / 2 + t * 0.62;
  c.font = fonte(p.fonteTitulo, t, true);
  const nome = encurtar(c, p.nome, largNome());
  c.fillText(nome, x, y);
  if (clube) {
    const m = marca();
    const mx = x + c.measureText(nome).width + m.vao;
    if (clube.etiqueta) c.drawImage(clube.etiqueta, mx, y - m.h / 2, m.w, m.h);
    else fotoOuLetra(c, clube.emblema, mx, y - m.h / 2, m.h, clube.nome, p.cores, m.h / 2);
    c.fillStyle = p.cores.titulo;
    c.font = fonte(p.fonteTitulo, t, true);
  }
  y += t * 0.62 + 27;
  c.fillStyle = p.cores.texto;
  c.font = fonte(p.fonteTexto, 25);
  for (const l of textos) { c.fillText(l, x, y); y += 33; }
  c.restore();
}

function planejar(regua, dados, fotos, t, corte) {
  const p = dados.perfil;
  const prontos = p.blocos.filter((b) => b.visivel && temConteudo(b.id, dados));
  if (!prontos.length) prontos.push({ id: 'vazio', coluna: 1 });
  const duas = new Set(prontos.map((b) => b.coluna)).size === 2;
  const larg = duas ? (L - MARGEM * 2 - VAO) / 2 : L - MARGEM * 2;
  const vao = VAO + (p.caixa.titulo === 'etiqueta' ? 12 : 0);
  const topo = alturaTitulo(p.caixa, t) + 6;
  const y = { 1: TOPO, 2: TOPO };
  if (p.caixa.titulo === 'etiqueta') y[1] = y[2] = TOPO + 8;
  const blocos = prontos.map((b) => {
    const col = duas ? b.coluna : 1;
    const corpo = montar(regua, b.id, dados, fotos, t, larg - PAD * 2, corte);
    const h = Math.round(topo + corpo.altura + PAD);
    const feito = { ...corpo, titulo: BLOCOS[b.id] ?? 'Sobre mim', topo, x: MARGEM + (col === 2 ? larg + VAO : 0), y: y[col], w: larg, h };
    y[col] += h + vao;
    return feito;
  });
  return { t, blocos, altura: Math.round(Math.max(y[1], y[2]) - vao + RODAPE) };
}

function temConteudo(id, d) {
  return { sobre: d.perfil.sobre, ouvindo: d.perfil.ouvindo, jogando: d.perfil.jogando, links: d.perfil.links.length, top8: d.top8.length, depoimento: d.depoimento, clubes: d.clube }[id];
}

function montar(regua, id, d, { amigos, emblema }, t, w, corte) {
  const p = d.perfil;
  const passo = Math.round(t * 1.42);
  const f = fonte(p.fonteTexto, t);
  const paragrafo = (texto, max, recuo = 0) => {
    regua.font = f;
    const linhas = quebrar(regua, texto, w - recuo, max);
    return {
      altura: linhas.length * passo,
      desenhar(c, x, y) {
        c.font = f;
        linhas.forEach((l, i) => c.fillText(l, x + recuo, y + passo * (i + 0.76)));
      },
    };
  };
  if (id === 'vazio') return paragrafo('Perfil novinho em folha. Quando quiser dar uma cara para ele, use /editar.', 4);
  if (id === 'sobre') return paragrafo(p.sobre, Math.round(18 * corte));
  if (id === 'jogando') return paragrafo(p.jogando, 3);
  if (id === 'links') return paragrafo(p.links.map((l) => `🔗 ${l.rotulo}`).join('\n'), corte < 1 ? 3 : 6);
  if (id === 'ouvindo') {
    const recuo = 52;
    const corpo = paragrafo(p.ouvindo, 3, recuo);
    return {
      altura: Math.max(corpo.altura, 40),
      desenhar(c, x, y) {
        c.fillStyle = p.cores.destaque;
        [16, 30, 22, 36].forEach((h, i) => c.fillRect(x + i * 10, y + 38 - h, 7, h));
        c.fillStyle = p.cores.texto;
        corpo.desenhar(c, x, y);
      },
    };
  }
  if (id === 'depoimento') {
    const corpo = paragrafo(`“${d.depoimento.texto}”`, Math.round(16 * corte));
    return {
      altura: corpo.altura + passo,
      desenhar(c, x, y) {
        corpo.desenhar(c, x, y);
        c.fillStyle = p.cores.titulo;
        c.font = fonte(p.fonteTexto, t, true);
        c.textAlign = 'right';
        c.fillText(encurtar(c, d.depoimento.autor, w), x + w, y + corpo.altura + passo * 0.8);
      },
    };
  }
  if (id === 'clubes') {
    const lado = 72;
    return {
      altura: lado,
      desenhar(c, x, y) {
        c.font = f;
        const linhas = quebrar(c, d.clube.nome, w - lado - 18, 2);
        c.textBaseline = 'middle';
        linhas.forEach((l, i) => c.fillText(l, x + lado + 18, y + lado / 2 + (i - (linhas.length - 1) / 2) * passo));
        fotoOuLetra(c, emblema, x, y, lado, d.clube.nome, p.cores, lado / 2);
        c.strokeStyle = p.cores.borda;
        c.lineWidth = 3;
        c.beginPath(); c.arc(x + lado / 2, y + lado / 2, lado / 2 - 1.5, 0, Math.PI * 2); c.stroke();
      },
    };
  }
  // top 8
  const vao = 14;
  const lado = Math.min(corte < 0.4 ? 72 : 130, (w - vao * 3) / 4);
  const letra = Math.max(15, Math.min(19, t - 3));
  const linhaH = lado + letra * 1.9;
  return {
    altura: Math.ceil(d.top8.length / 4) * linhaH - 4,
    desenhar(c, x, y) {
      const passoX = lado + (w - lado * 4) / 3;
      d.top8.forEach((a, i) => {
        const px = x + (i % 4) * passoX;
        const py = y + Math.floor(i / 4) * linhaH;
        fotoOuLetra(c, amigos[i], px, py, lado, a.nome, p.cores, Math.min(12, p.caixa.raio));
        c.font = fonte(p.fonteTexto, letra);
        c.fillStyle = p.cores.texto;
        c.textAlign = 'center';
        c.fillText(encurtar(c, a.nome, lado + vao - 4), px + lado / 2, py + lado + letra * 1.15);
      });
    },
  };
}

/** Contador de visitas de página antiga: um dígito por quadradinho. */
function rodape(c, A, visitas, p) {
  const digitos = String(visitas).padStart(5, '0');
  const w = digitos.length * 26;
  const x = (L - w) / 2;
  const y = A - 62;
  c.save();
  c.font = fonte('inter', 18, true);
  const rotulo = 'visitas';
  const lr = c.measureText(rotulo).width;
  c.beginPath(); c.roundRect(x - lr - 26, y - 6, w + lr + 34, 46, 6);
  c.fillStyle = p.cores.caixa; c.fill();
  c.strokeStyle = p.cores.borda; c.lineWidth = 2; c.stroke();
  c.textBaseline = 'middle';
  c.fillStyle = p.cores.texto;
  c.fillText(rotulo, x - lr - 13, y + 17);
  c.textAlign = 'center';
  c.font = fonte('pixel', 26);
  [...digitos].forEach((n, i) => {
    c.fillStyle = '#111111'; c.fillRect(x + i * 26 + 1, y, 24, 34);
    c.fillStyle = '#ffe9a8'; c.fillText(n, x + i * 26 + 13, y + 17);
  });
  c.restore();
}
