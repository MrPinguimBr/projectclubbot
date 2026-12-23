// Formato "Ficha": foto e contadores à esquerda, dados em tabela no meio e duas colunas de cartões à direita.
import { repartir } from './colunas.js';
import { montar, temConteudo } from './blocos.js';
import { BLOCOS } from './catalogo.js';
import { alturaTitulo, desenharCaixa, desenharFoto } from './enfeites.js';
import { fonte } from './fontes.js';
import { nomeComEtiqueta } from './nome.js';
import { desenharBarra, desenharIcone, numero } from './progresso.js';
import { encurtar, quebrar } from './texto.js';

export const L = 1600;
export const M = 30;
export const VAO = 18;
const ESQ = 240;
const DIR = 360;
const PAD = 18;
const NA_TABELA = ['sobre', 'ouvindo', 'jogando', 'links'];

export function planejarFicha(regua, d, fotos, tamanho, corte) {
  const p = d.perfil;
  const t = Math.min(22, tamanho);
  const passo = Math.round(t * 1.4);
  const visiveis = p.blocos.filter((b) => b.visivel && temConteudo(b.id, d));
  const cartoes = visiveis.filter((b) => !NA_TABELA.includes(b.id));
  const direitas = Math.min(2, cartoes.length);
  const xMeio = M + ESQ + VAO;
  const wMeio = L - M - xMeio - direitas * (DIR + VAO);

  // ---------- tabela do meio ----------
  const f = fonte(p.fonteTexto, t);
  const w = wMeio - PAD * 2;
  const nome = nomeComEtiqueta(regua, p, fotos.clube, w, 40);
  regua.font = f;
  const status = p.status ? quebrar(regua, `“${p.status}”`, w, 3) : [];
  const dados = [
    ...(p.humor ? [['Humor', p.humor, 3]] : []),
    ...visiveis.filter((b) => NA_TABELA.includes(b.id)).map((b) => ({
      sobre: ['Sobre mim', p.sobre, Math.max(4, Math.round(20 * corte))],
      ouvindo: ['Ouvindo', p.ouvindo, 3],
      jogando: ['Jogando', p.jogando, 3],
      links: ['Links', p.links.map((l) => `🔗 ${l.rotulo}`).join('\n'), corte < 1 ? 3 : 6],
    }[b.id])),
  ];
  if (!dados.length && !cartoes.length) dados.push(['Sobre mim', 'Perfil novinho em folha. Para mudar, use /editar.', 4]);
  regua.font = fonte(p.fonteTexto, t, true);
  const wRotulo = Math.min(w * 0.36, Math.max(0, ...dados.map(([r]) => regua.measureText(r).width)) + 24);
  regua.font = f;
  const linhas = dados.map(([rotulo, texto, max]) => {
    const partes = quebrar(regua, texto, w - wRotulo - 20, max);
    return { rotulo, partes, h: partes.length * passo + 14 };
  });
  const topoTabela = 24 + nome.t * 1.2 + (status.length ? status.length * passo + 6 : 0) + 12;
  const hFicha = Math.round(topoTabela + linhas.reduce((n, l) => n + l.h, 0) + PAD);

  // ---------- cartões ----------
  const vao = VAO + (p.caixa.titulo === 'etiqueta' ? 14 : 0);
  const alto = M + (p.caixa.titulo === 'etiqueta' ? 12 : 0);
  const y = [M + hFicha + vao, alto, alto].slice(0, 1 + direitas);
  const larguras = [wMeio, DIR, DIR].slice(0, 1 + direitas);
  const tb = Math.min(20, t);
  const topo = alturaTitulo(p.caixa, tb) + 6;
  const corpos = cartoes.map(({ id }) => {
    const [meio, lado] = [wMeio, DIR].map((larg) => montar(regua, id, d, fotos, tb, larg - PAD * 2, corte));
    return [meio, lado, lado];
  });
  const altura1 = (corpo) => Math.round(topo + corpo.altura + PAD);
  const onde = repartir(cartoes.map((b, i) => ({ alturas: corpos[i].map(altura1), coluna: b.coluna })), y, 1, vao);
  const blocos = cartoes.map(({ id }, i) => {
    const k = onde[i];
    const corpo = corpos[i][k];
    const b = { ...corpo, titulo: BLOCOS[id], topo, pad: PAD, x: k ? L - M - DIR - (direitas - k) * (DIR + VAO) : xMeio, y: y[k], w: larguras[k], h: altura1(corpo) };
    y[k] += b.h + vao;
    return b;
  });

  // ---------- cartão da foto ----------
  regua.font = fonte(p.fonteTitulo, 22, true);
  const nomeCurto = quebrar(regua, p.nome, ESQ - 32, 2);
  const hFoto = 14 + (ESQ - 28) + 14 + nomeCurto.length * 28 + 12 + 5 * 38 + (d.nivel ? 74 : 0) + 10;

  const altura = Math.round(Math.max(M + hFicha, M + hFoto, ...blocos.map((b) => b.y + b.h)) + M);
  for (const b of blocos) b.y += fotos.desce;
  return { t: tb, blocos, altura: altura + fotos.desce, ficha: { x: xMeio, w: wMeio, h: hFicha, t, passo, status, linhas, wRotulo, topoTabela, clube: fotos.clube }, foto: { h: hFoto, nomeCurto } };
}

export function desenharFicha(c, { ficha: q, foto: q2 }, d, foto) {
  const p = d.perfil;
  // Foto, nome e contadores
  desenharCaixa(c, M, M, ESQ, q2.h, p);
  desenharFoto(c, foto, M + 14, M + 14, ESQ - 28, p.nome, p);
  c.save();
  c.textBaseline = 'middle';
  c.textAlign = 'center';
  c.fillStyle = p.cores.titulo;
  c.font = fonte(p.fonteTitulo, 22, true);
  let y = M + 14 + (ESQ - 28) + 14 + 14;
  for (const l of q2.nomeCurto) { c.fillText(l, M + ESQ / 2, y); y += 28; }
  if (d.nivel) {
    c.textAlign = 'left';
    c.font = fonte(p.fonteTitulo, 20, true);
    c.fillText(`Nível ${d.nivel.nivel}`, M + 18, y + 8);
    desenharBarra(c, M + 18, y + 24, ESQ - 36, 14, d.nivel, p);
    c.textAlign = 'right';
    c.fillStyle = p.cores.texto;
    c.font = fonte(p.fonteTexto, 15);
    c.fillText(`${numero(d.nivel.noNivel)} de ${numero(d.nivel.precisa)} XP`, M + ESQ - 18, y + 52);
    y += 74;
  }
  y += 14;
  for (const [rotulo, n] of [['recados', d.contagem.recados], ['depoimentos', d.contagem.depoimentos], ['visitas', d.visitas], ['moedas', d.carteira.moedas], ['gemas', d.carteira.gemas]]) {
    const icone = Object.hasOwn(d.carteira, rotulo);
    c.fillStyle = p.cores.borda;
    c.fillRect(M + 16, y - 16, ESQ - 32, 1.5);
    c.fillStyle = p.cores.texto;
    c.textAlign = 'left';
    c.font = fonte(p.fonteTexto, 18);
    if (icone) desenharIcone(c, rotulo, M + 28, y + 4, 22);
    c.fillText(rotulo, M + (icone ? 46 : 18), y + 4);
    c.textAlign = 'right';
    c.fillStyle = p.cores.titulo;
    c.font = fonte(p.fonteTexto, 20, true);
    c.fillText(encurtar(c, numero(n), 90), M + ESQ - 18, y + 4);
    y += 38;
  }

  // Ficha em tabela
  desenharCaixa(c, q.x, M, q.w, q.h, p);
  const x = q.x + PAD;
  const w = q.w - PAD * 2;
  const nome = nomeComEtiqueta(c, p, q.clube, w, 40);
  nome.desenhar(x, M + 24 + nome.t * 0.55);
  c.textAlign = 'left';
  c.fillStyle = p.cores.texto;
  c.font = fonte(p.fonteTexto, q.t);
  y = M + 24 + nome.t * 1.2 + q.passo / 2;
  for (const l of q.status) { c.fillText(l, x, y); y += q.passo; }
  y = M + q.topoTabela;
  q.linhas.forEach((l, i) => {
    if (i % 2 === 0) {
      c.globalAlpha = 0.1;
      c.fillStyle = p.cores.destaque;
      c.fillRect(x, y, w, l.h);
      c.globalAlpha = 1;
    }
    c.textAlign = 'left';
    c.fillStyle = p.cores.titulo;
    c.font = fonte(p.fonteTexto, q.t, true);
    c.fillText(encurtar(c, l.rotulo, q.wRotulo - 12), x + 8, y + 7 + q.passo / 2);
    c.fillStyle = p.cores.texto;
    c.font = fonte(p.fonteTexto, q.t);
    l.partes.forEach((parte, k) => c.fillText(parte, x + q.wRotulo + 10, y + 7 + q.passo * (k + 0.5)));
    y += l.h;
  });
  c.restore();
}
