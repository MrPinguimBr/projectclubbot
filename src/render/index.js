import { createCanvas, loadImage } from '@napi-rs/canvas';
import { alturaTitulo, desenharCaixa, desenharFoto, desenharFundo, desenharTitulo } from './enfeites.js';
import { carregarFontes, fonte } from './fontes.js';
import { quebrar } from './texto.js';
import { montar, temConteudo } from './blocos.js';
import { BLOCOS } from './catalogo.js';
import { desenharBanner } from './banner.js';
import { papelDeParede } from './papel.js';
import { repartir } from './colunas.js';
import { L as LARGURA_FICHA, M as M_FICHA, VAO as VAO_FICHA, desenharFicha, planejarFicha } from './ficha.js';
import { BANNER as BANNER_JANELA, L as LARGURA_JANELA, desenharJanela, desenharMensageiro, planejarMensageiro } from './mensageiro.js';
import { DESCE as DESCE_TEATRO, L as LARGURA_TEATRO, desenharFaixaDoBanner, desenharPalco, desenharCartoes, desenharPlaca, desenharPlateia, planejarTeatro } from './teatro.js';
import { ALTURA_FAIXA, desenharFaixa } from './progresso.js';
import { nomeComClube } from './nome.js';

/** Toda imagem de perfil sai deste tamanho, em qualquer tema e com qualquer conteúdo. */
export const TAMANHO = { largura: 1600, altura: 900 };
// Cada formato é desenhado nesta largura e depois reduzido para o tamanho padrão.
const LARGURA = { classico: 1900, ficha: LARGURA_FICHA, mensageiro: LARGURA_JANELA, teatro: LARGURA_TEATRO };
const L = LARGURA.classico;
const MARGEM = 40;
const VAO = 26;
const COLUNA = (L - MARGEM * 2 - VAO * 3) / 4; // com 3 colunas a página é mais estreita, e tudo sai maior
const CABECALHO = COLUNA * 2 + VAO; // foto, nome e nível ocupam duas das quatro colunas
const BANNER = 206; // quanto o banner empurra o resto para baixo
const FOTO = 196;
const FAIXA = MARGEM + 236 + VAO;
const TOPO = FAIXA + ALTURA_FAIXA + VAO;
const RODAPE = 92;
const PAD = 22;

const abrir = async (bytes) => {
  if (!bytes) return null;
  try { return await loadImage(bytes); } catch { return null; }
};

/**
 * Desenha um perfil e devolve um PNG.
 * dados: { perfil, avatar: Buffer|null, top8: [{ nome, avatar }], clube: { nome, foto }|null, piclog: Buffer|null, banner: Buffer|null, fundo: Buffer|null, conquistas: [id], visitas, contagem: { recados, depoimentos }, nivel: { nivel, noNivel, precisa }|null, carteira: { moedas, gemas } }
 */
export async function desenharPerfil(dados) {
  carregarFontes();
  const p = dados.perfil;
  const [foto, ...amigos] = await Promise.all([
    abrir(dados.avatar), ...dados.top8.map((a) => abrir(a.avatar)),
  ]);
  const emblema = await abrir(dados.clube?.foto);
  const piclog = await abrir(dados.piclog);
  const banner = await abrir(dados.banner);
  const imagemDeFundo = await abrir(dados.fundo);
  const papel = imagemDeFundo && papelDeParede(imagemDeFundo, TAMANHO.largura, TAMANHO.altura, p);
  const clube = dados.clube && { nome: dados.clube.nome, emblema };
  const ehFicha = p.formato === 'ficha';
  const ehJanela = p.formato === 'mensageiro';
  const ehTeatro = p.formato === 'teatro';
  const planejarFormato = ehTeatro ? planejarTeatro : ehJanela ? planejarMensageiro : ehFicha ? planejarFicha : planejar;
  const desce = !banner ? 0 : ehTeatro ? DESCE_TEATRO : ehJanela ? BANNER_JANELA.desce : BANNER + (ehFicha ? VAO_FICHA : 0);
  const regua = createCanvas(10, 10).getContext('2d');

  const classico = !ehFicha && !ehJanela && !ehTeatro;
  const alturaPara = (w) => (w * TAMANHO.altura) / TAMANHO.largura;
  let plano, W, H;
  // Letra grande quando sobra espaço. Quando falta, diminui a letra e só depois corta linhas. "Ver em texto" mostra tudo.
  const tentativas = [[31, 1], [28, 1], [25, 1], [23, 1], [21, 1], [19, 1], [17, 1], [15, 1], [17, 0.75], [15, 0.75], [15, 0.55], [15, 0.4], [15, 0.25]];
  for (const [t, corte, colunas = 4] of [...(classico ? [[31, 1, 3], [28, 1, 3], [25, 1, 3]] : []), ...tentativas]) {
    W = classico ? MARGEM * 2 + COLUNA * colunas + VAO * (colunas - 1) : LARGURA[p.formato];
    H = alturaPara(W);
    plano = planejarFormato(regua, dados, { amigos, emblema, piclog, clube, desce, H, colunas }, t, corte);
    if (plano.altura <= H) break;
  }
  const tela = createCanvas(TAMANHO.largura, TAMANHO.altura);
  const c = tela.getContext('2d');
  // Se nem assim couber, encolhe a página inteira em vez de cortar embaixo.
  const escala = (TAMANHO.largura / W) * Math.min(1, H / plano.altura);
  c.scale(escala, escala);
  const [LT, AT] = [TAMANHO.largura / escala, TAMANHO.altura / escala];
  if (papel) c.drawImage(papel, 0, 0, LT, AT);
  else desenharFundo(c, LT, AT, p.fundo);
  // O palco e a janela ocupam a página toda; os outros ficam no meio.
  const cheia = ehTeatro || ehJanela;
  const A = cheia ? AT : plano.altura;
  c.translate((LT - W) / 2, cheia ? 0 : (AT - A) / 2);
  if (ehTeatro) {
    desenharPalco(c, A, p, Boolean(papel));
    if (banner) desenharFaixaDoBanner(c, banner, p);
  } else if (ehJanela) {
    desenharJanela(c, A, p);
    const { x, y, w, h } = BANNER_JANELA;
    if (banner) {
      desenharCaixa(c, x, y, w, h, p);
      desenharBanner(c, banner, x, y, w, h, p, { inteiro: true });
    }
  } else if (ehFicha && banner) {
    desenharCaixa(c, M_FICHA, M_FICHA, W - M_FICHA * 2, BANNER, p);
    desenharBanner(c, banner, M_FICHA, M_FICHA, W - M_FICHA * 2, BANNER, p, { inteiro: true });
  } else if (!ehFicha) {
    // Banner e nome dividem o mesmo cartão.
    desenharCaixa(c, MARGEM, MARGEM, CABECALHO, 236 + desce, p);
    if (banner) desenharBanner(c, banner, MARGEM, MARGEM, CABECALHO, desce + 22, p);
  }
  c.save();
  c.translate(0, desce);
  if (ehTeatro) desenharPlaca(c, dados, foto, clube);
  else if (ehJanela) desenharMensageiro(c, plano, dados, foto, papel);
  else if (ehFicha) desenharFicha(c, plano, dados, foto);
  else {
    cabecalho(c, p, foto, clube, Boolean(banner));
    desenharCaixa(c, MARGEM, FAIXA, CABECALHO, ALTURA_FAIXA, p);
    desenharFaixa(c, MARGEM, FAIXA, CABECALHO, p, dados);
  }
  c.restore();
  for (const b of plano.blocos) {
    desenharCaixa(c, b.x, b.y, b.w, b.h, p);
    desenharTitulo(c, b.x, b.y, b.w, b.titulo, plano.t, p);
    c.save();
    c.fillStyle = p.cores.texto;
    c.textBaseline = 'alphabetic';
    b.desenhar(c, b.x + (b.pad ?? PAD), b.y + b.topo);
    c.restore();
  }
  if (ehTeatro) desenharCartoes(c, plano, p);
  if (ehTeatro) desenharPlateia(c, A, dados.visitas, p);
  else if (!ehFicha && !ehJanela) rodape(c, W, A, dados.visitas, p);
  return tela.encode('png');
}

function cabecalho(c, p, foto, clube, comBanner) {
  const w = CABECALHO;
  // Com banner, a foto sobe e fica com um pedaço por cima dele.
  desenharFoto(c, foto, MARGEM + 24, MARGEM + (comBanner ? -10 : 20), FOTO, p.nome, p);
  const x = MARGEM + 20 + FOTO + 28;
  const larg = MARGEM + w - x - 24;
  c.save();
  c.textBaseline = 'middle';
  const nome = nomeComClube(c, p, clube, larg, 54);
  const { t } = nome;
  const linhas = [];
  if (p.status) linhas.push(`“${p.status}”`);
  if (p.humor) linhas.push(`Humor: ${p.humor}`);
  c.font = fonte(p.fonteTexto, 25);
  const textos = linhas.flatMap((l) => quebrar(c, l, larg, linhas.length > 1 ? 2 : 3));
  const altura = t * 1.25 + (textos.length ? 10 + textos.length * 33 : 0);
  let y = MARGEM + (comBanner ? 130 : 118) - altura / 2 + t * 0.62;
  nome.desenhar(x, y);
  y += t * 0.62 + 27;
  c.fillStyle = p.cores.texto;
  c.font = fonte(p.fonteTexto, 25);
  for (const l of textos) { c.fillText(l, x, y); y += 33; }
  c.restore();
}

function planejar(regua, dados, fotos, t, corte) {
  const p = dados.perfil;
  const prontos = p.blocos.filter((b) => b.visivel && temConteudo(b.id, dados));
  if (!prontos.length) prontos.push({ id: 'vazio', coluna: 2 });
  const etiqueta = p.caixa.titulo === 'etiqueta';
  const vao = VAO + (etiqueta ? 12 : 0);
  const topo = alturaTitulo(p.caixa, t) + 6;
  const abaixo = TOPO + fotos.desce + (etiqueta ? 8 : 0);
  // As da direita começam no alto, ao lado do cabeçalho.
  const alto = MARGEM + (etiqueta ? 10 : 0);
  const y = [abaixo, abaixo, alto, alto].slice(0, fotos.colunas);
  const corpos = prontos.map((b) => montar(regua, b.id, dados, fotos, t, COLUNA - PAD * 2, corte));
  const alturas = corpos.map((corpo) => Math.round(topo + corpo.altura + PAD));
  const onde = repartir(prontos.map((b, i) => ({ alturas: y.map(() => alturas[i]), coluna: b.coluna })), y, 2, vao);
  const blocos = prontos.map((b, i) => {
    const k = onde[i];
    const feito = { ...corpos[i], titulo: BLOCOS[b.id] ?? 'Sobre mim', topo, x: MARGEM + k * (COLUNA + VAO), y: y[k], w: COLUNA, h: alturas[i] };
    y[k] += alturas[i] + vao;
    return feito;
  });
  const fim = Math.max(TOPO + fotos.desce - VAO, ...blocos.map((b) => b.y + b.h));
  return { t, blocos, altura: Math.round(fim + RODAPE) };
}

/** Contador de visitas de página antiga: um dígito por quadradinho. */
function rodape(c, W, A, visitas, p) {
  const digitos = String(visitas).padStart(5, '0');
  const w = digitos.length * 26;
  const x = (W - w) / 2;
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
