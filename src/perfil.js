import { ErroUsuario } from './erros.js';
import {
  BLOCOS, FIGURINHAS, BORDAS, FONTES, FORMATOS, MAX_ADESIVOS, MOLDURAS, PADROES, POSICOES, TEMAS, TITULOS,
} from './render/catalogo.js';

export const LIMITES = {
  nome: 32, status: 80, humor: 80, sobre: 500, ouvindo: 80, jogando: 80,
  links: 3, rotulo: 30, url: 200, legenda: 80, clube: 32, recado: 300, depoimento: 500, motivo: 300,
};
const HEX = /^#[0-9a-f]{6}$/;

/** Tira caracteres invisíveis de controle e pilhas de acentos que quebram a tela. */
export function limparTexto(texto, limite, { linhas = false } = {}) {
  let t = String(texto ?? '').normalize('NFC').replace(/\r\n?/g, '\n');
  t = t.replace(linhas ? /[^\P{Cc}\n]/gu : /\p{Cc}/gu, ' ');
  t = t.replace(/[\u202a-\u202e\u2066-\u2069]/g, '').replace(/(\p{M}{3})\p{M}+/gu, '$1');
  t = t.replace(/\n{3,}/g, '\n\n').trim();
  return [...t].slice(0, limite).join('').trim();
}

export function lerCor(texto) {
  let t = String(texto ?? '').trim().toLowerCase().replace(/^#?/, '#');
  if (/^#[0-9a-f]{3}$/.test(t)) t = '#' + [...t.slice(1)].map((c) => c + c).join('');
  if (!HEX.test(t)) throw new ErroUsuario(`"${limparTexto(texto, 20)}" não é uma cor. Use um código como #ff66cc.`);
  return t;
}

/** Uma linha por link, no formato: nome | endereço */
export function lerLinks(texto) {
  const linhas = String(texto ?? '').split('\n').map((l) => l.trim()).filter(Boolean);
  if (linhas.length > LIMITES.links) throw new ErroUsuario(`Use no máximo ${LIMITES.links} links, um por linha.`);
  return linhas.map((linha) => {
    const corte = linha.indexOf('|');
    const url = (corte < 0 ? linha : linha.slice(corte + 1)).trim();
    const endereco = lerUrl(url);
    if (!endereco) throw new ErroUsuario('Cada link precisa começar com https:// e ter até 200 caracteres.');
    const rotulo = limparTexto(corte < 0 ? '' : linha.slice(0, corte), LIMITES.rotulo);
    return { rotulo: rotulo || new URL(endereco).hostname.slice(0, LIMITES.rotulo), url: endereco };
  });
}

function lerUrl(texto) {
  try {
    const u = new URL(texto);
    // Usuário e senha no endereço servem para disfarçar o site verdadeiro.
    if (u.protocol !== 'https:' || u.username || u.password || u.href.length > LIMITES.url) return null;
    return u.href;
  } catch {
    return null;
  }
}

export function perfilPadrao(nome) {
  return normalizar({ nome, ...aparencia('janela') });
}

function aparencia(tema) {
  const { fundo, cores, caixa, fonteTitulo, fonteTexto, moldura, adesivos, formato = 'classico' } = structuredClone(TEMAS[tema]);
  return { tema, formato, fundo, cores, caixa, fonteTitulo, fonteTexto, moldura, adesivos };
}

export function aplicarTema(perfil, tema) {
  if (!Object.hasOwn(TEMAS, tema)) throw new ErroUsuario('Esse tema não existe.');
  return { ...perfil, ...aparencia(tema) };
}

/** Única porta de entrada de dados do perfil: o que sai daqui é sempre desenhável. */
export function normalizar(p = {}) {
  const tema = um(p.tema, TEMAS, 'janela');
  const base = aparencia(tema);
  const cor = (valor, padrao) => (HEX.test(valor ?? '') ? valor : padrao);
  const f = p.fundo ?? {};
  const cx = p.caixa ?? {};

  const blocos = [];
  for (const b of Array.isArray(p.blocos) ? p.blocos : []) {
    if (Object.hasOwn(BLOCOS, b?.id ?? '') && !blocos.some((x) => x.id === b.id)) {
      blocos.push({ id: b.id, coluna: b.coluna === 2 ? 2 : 1, visivel: b.visivel !== false });
    }
  }
  for (const id of Object.keys(BLOCOS)) {
    if (!blocos.some((b) => b.id === id)) {
      blocos.push({ id, coluna: ['conquistas', 'top8', 'depoimento', 'clubes'].includes(id) ? 2 : 1, visivel: true });
    }
  }

  const adesivos = [];
  for (const a of Array.isArray(p.adesivos) ? p.adesivos : base.adesivos) {
    const valido = Object.hasOwn(FIGURINHAS, a?.id ?? '') && Object.hasOwn(POSICOES, a?.pos ?? '');
    if (valido && adesivos.length < MAX_ADESIVOS && !adesivos.some((x) => x.pos === a.pos)) {
      adesivos.push({ id: a.id, pos: a.pos });
    }
  }

  const tipo = ['cor', 'degrade', 'padrao', 'imagem'].includes(f.tipo) ? f.tipo : base.fundo.tipo;
  return {
    tema,
    formato: um(p.formato, FORMATOS, base.formato),
    nome: limparTexto(p.nome, LIMITES.nome) || 'Sem nome',
    status: limparTexto(p.status, LIMITES.status),
    humor: limparTexto(p.humor, LIMITES.humor),
    sobre: limparTexto(p.sobre, LIMITES.sobre, { linhas: true }),
    ouvindo: limparTexto(p.ouvindo, LIMITES.ouvindo),
    jogando: limparTexto(p.jogando, LIMITES.jogando),
    links: (Array.isArray(p.links) ? p.links : [])
      .map((l) => ({ rotulo: limparTexto(l?.rotulo, LIMITES.rotulo) || 'Link', url: lerUrl(l?.url) }))
      .filter((l) => l.url)
      .slice(0, LIMITES.links),
    fundo: {
      tipo,
      cor: cor(f.cor, base.fundo.cor),
      cor2: cor(f.cor2, base.fundo.cor2),
      padrao: um(f.padrao, PADROES, base.fundo.padrao ?? 'estrelas'),
      imagem: typeof f.imagem === 'string' ? f.imagem : null,
    },
    cores: Object.fromEntries(Object.entries(base.cores).map(([k, v]) => [k, cor(p.cores?.[k], v)])),
    caixa: {
      opacidade: Number.isFinite(cx.opacidade) ? Math.min(1, Math.max(0, cx.opacidade)) : base.caixa.opacidade,
      raio: Number.isFinite(cx.raio) ? Math.min(30, Math.max(0, cx.raio)) : base.caixa.raio,
      borda: um(cx.borda, BORDAS, base.caixa.borda),
      titulo: um(cx.titulo, TITULOS, base.caixa.titulo),
    },
    fonteTitulo: um(p.fonteTitulo, FONTES, base.fonteTitulo),
    fonteTexto: um(p.fonteTexto, FONTES, base.fonteTexto),
    moldura: um(p.moldura, MOLDURAS, base.moldura),
    foto: typeof p.foto === 'string' ? p.foto : null,
    banner: ['discord', 'nenhum'].includes(p.banner?.tipo) ? { tipo: p.banner.tipo } : typeof p.banner?.imagem === 'string' ? { tipo: 'imagem', imagem: p.banner.imagem } : { tipo: 'discord' },
    piclog: typeof p.piclog === 'string' ? p.piclog : null,
    legenda: limparTexto(p.legenda, LIMITES.legenda),
    blocos,
    adesivos,
  };
}

function um(valor, opcoes, padrao) {
  return Object.hasOwn(opcoes, valor ?? '') ? valor : padrao;
}

export function moverBloco(perfil, id, direcao) {
  const blocos = perfil.blocos.map((b) => ({ ...b }));
  const i = blocos.findIndex((b) => b.id === id);
  if (i < 0) return perfil;
  // Pula os blocos da outra coluna: na tela, subir é trocar com o vizinho de cima.
  let j = i + direcao;
  while (blocos[j] && blocos[j].coluna !== blocos[i].coluna) j += direcao;
  if (blocos[j]) [blocos[i], blocos[j]] = [blocos[j], blocos[i]];
  return { ...perfil, blocos };
}

export function textosDoPerfil(p) {
  return [p.nome, p.status, p.humor, p.sobre, p.ouvindo, p.jogando, p.legenda, ...p.links.flatMap((l) => [l.rotulo, l.url])];
}

const canais = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
function luz(rgb) {
  const [r, g, b] = rgb.map((v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrasteRgb(a, b) {
  const [x, y] = [luz(a), luz(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
}
export const contraste = (a, b) => contrasteRgb(canais(a), canais(b));
export const corSobre = (hex) => (contraste(hex, '#ffffff') >= contraste(hex, '#111111') ? '#ffffff' : '#111111');

/** Devolve um aviso quando o texto fica difícil de ler, ou null. */
export function avisoDeLeitura(p) {
  const { texto, caixa } = p.cores;
  const fundos = p.fundo.tipo === 'imagem' ? ['#000000', '#ffffff']
    : p.fundo.tipo === 'cor' ? [p.fundo.cor] : [p.fundo.cor, p.fundo.cor2];
  if (contraste(texto, caixa) < 4) return 'O texto está quase da cor da caixa. Escolha cores mais distantes entre si.';
  const pior = Math.min(...fundos.map((f) => {
    const [a, b] = [canais(caixa), canais(f)];
    return contrasteRgb(canais(texto), a.map((v, i) => v * p.caixa.opacidade + b[i] * (1 - p.caixa.opacidade)));
  }));
  return pior < 4 ? 'O fundo pode atrapalhar a leitura. Deixe a caixa menos transparente.' : null;
}
