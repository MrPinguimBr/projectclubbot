import { ErroUsuario } from './erros.js';
import { ADESIVOS, BLOCOS, FIGURINHAS, MAX_ADESIVOS, POSICOES, TEMAS } from './render/catalogo.js';

export const LIMITES = {
  nome: 32, status: 80, humor: 80, sobre: 500, ouvindo: 80, jogando: 80,
  links: 3, rotulo: 30, url: 200, legenda: 80, clube: 32, recado: 300, depoimento: 500, motivo: 300,
};

/** Tira caracteres invisíveis de controle e pilhas de acentos que quebram a tela. */
export function limparTexto(texto, limite, { linhas = false } = {}) {
  let t = String(texto ?? '').normalize('NFC').replace(/\r\n?/g, '\n');
  t = t.replace(linhas ? /[^\P{Cc}\n]/gu : /\p{Cc}/gu, ' ');
  t = t.replace(/[\u202a-\u202e\u2066-\u2069]/g, '').replace(/(\p{M}{3})\p{M}+/gu, '$1');
  t = t.replace(/\n{3,}/g, '\n\n').trim();
  return [...t].slice(0, limite).join('').trim();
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

/** O tema é um pacote fechado: fundo, cores, fontes, moldura, caixas e formato vêm juntos. */
function aparencia(tema) {
  const { fundo, cores, caixa, fonteTitulo, fonteTexto, moldura, adesivos, formato = 'classico' } = structuredClone(TEMAS[tema]);
  return { tema, formato, fundo, cores, caixa, fonteTitulo, fonteTexto, moldura, adesivos };
}

export function aplicarTema(perfil, tema) {
  if (!Object.hasOwn(TEMAS, tema)) throw new ErroUsuario('Esse tema não existe.');
  const novo = aparencia(tema);
  // Os adesivos são da pessoa. Só troca se ela ainda estiver com os que vieram no tema.
  const mexeu = JSON.stringify(perfil.adesivos) !== JSON.stringify(TEMAS[perfil.tema]?.adesivos);
  return { ...perfil, ...novo, adesivos: mexeu ? perfil.adesivos : novo.adesivos };
}

/**
 * Única porta de entrada de dados do perfil: o que sai daqui é sempre desenhável.
 * A aparência vem só do tema; peças soltas de versões antigas são ignoradas.
 */
export function normalizar(p = {}) {
  const tema = um(p.tema, TEMAS, 'janela');
  const base = aparencia(tema);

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
    const valido = (Object.hasOwn(ADESIVOS, a?.id ?? '') || Object.hasOwn(FIGURINHAS, a?.id ?? '')) && Object.hasOwn(POSICOES, a?.pos ?? '');
    if (valido && adesivos.length < MAX_ADESIVOS && !adesivos.some((x) => x.pos === a.pos)) {
      adesivos.push({ id: a.id, pos: a.pos });
    }
  }

  return {
    ...base,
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

/** Para quem cria temas: diz o que atrapalha a leitura, ou null. Os testes exigem null em todos. */
export function avisoDeLeitura(p) {
  const { texto, caixa } = p.cores;
  const fundos = p.fundo.tipo === 'cor' ? [p.fundo.cor] : [p.fundo.cor, p.fundo.cor2];
  if (contraste(texto, caixa) < 4) return 'O texto está quase da cor da caixa. Escolha cores mais distantes entre si.';
  const pior = Math.min(...fundos.map((f) => {
    const [a, b] = [canais(caixa), canais(f)];
    return contrasteRgb(canais(texto), a.map((v, i) => v * p.caixa.opacidade + b[i] * (1 - p.caixa.opacidade)));
  }));
  return pior < 4 ? 'O fundo pode atrapalhar a leitura. Deixe a caixa menos transparente.' : null;
}
