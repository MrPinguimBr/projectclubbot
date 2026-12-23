import { PassThrough, Readable, pipeline } from 'node:stream';
import { ErroUsuario } from '../erros.js';
import { limparTexto } from '../perfil.js';
import { Recentes } from '../recentes.js';

const API = 'https://api.audius.co/v1';
const NOME = 'ProjectClubRobbie';
const MAX_ARQUIVO = 25 * 1024 * 1024;
const MAX_DURACAO = 3600;
const HOSTS_DO_DISCORD = new Set(['cdn.discordapp.com', 'media.discordapp.net']);

/** De onde vêm as músicas: o catálogo aberto do Audius ou um MP3 que a pessoa enviou. */
export function criarFontes({ buscar = fetch } = {}) {
  const buscas = new Recentes(100);

  async function api(caminho, params = {}) {
    let r;
    try {
      r = await buscar(`${API}${caminho}?${new URLSearchParams({ ...params, app_name: NOME })}`, { signal: AbortSignal.timeout(8000) });
    } catch { throw new ErroUsuario('O Audius não respondeu. Tente de novo em instantes.'); }
    if (r.status === 404) return null;
    if (!r.ok) throw new ErroUsuario(`O Audius está com problemas (erro ${r.status}). Tente de novo em instantes.`);
    return (await r.json()).data ?? null;
  }

  /** Abre um endereço e guarda até 8 MB adiante, para a música não engasgar com a internet. */
  async function abrir(url) {
    // O prazo vale só até a resposta começar: a música inteira demora mais que isso.
    const corte = new AbortController();
    const prazo = setTimeout(() => corte.abort(), 20_000);
    const r = await buscar(url, { signal: corte.signal }).catch((erro) => { throw new Error(`não abriu: ${erro.message}`); }).finally(() => clearTimeout(prazo));
    if (!r.ok || !r.body) { await r.body?.cancel(); throw new Error(`não abriu: erro ${r.status}`); }
    const folga = new PassThrough({ highWaterMark: 8 * 1024 * 1024 });
    pipeline(Readable.fromWeb(r.body), folga, () => {}); // quem lê `folga` recebe o erro
    return folga;
  }

  const serve = (t) => t && t.is_streamable !== false && t.access?.stream !== false && t.duration > 0 && t.duration <= MAX_DURACAO;
  const faixa = (t) => ({
    id: String(t.id), titulo: limparTexto(t.title, 120) || 'Sem título', artista: limparTexto(t.user?.name, 80) || 'Artista desconhecido', duracao: t.duration,
    capa: /^https:\/\//.test(t.artwork?.['480x480'] ?? '') ? t.artwork['480x480'] : null,
    link: t.permalink?.startsWith('/') ? `https://audius.co${t.permalink}` : null, fonte: 'Audius',
    abrir: () => abrir(`${API}/tracks/${encodeURIComponent(t.id)}/stream?app_name=${NOME}`),
  });

  async function procurar(texto) {
    const chave = texto.toLowerCase();
    const achadas = buscas.get(chave) ?? buscas.set(chave, ((await api('/tracks/search', { query: texto, limit: 15 })) ?? []).filter(serve).slice(0, 10).map(faixa));
    return achadas;
  }

  /** texto: nome da música, link do Audius ou `audius:ID`, que vem das sugestões. */
  async function escolher(texto) {
    const t = limparTexto(texto, 200);
    if (!t) throw new ErroUsuario('Escreva o nome da música ou envie um MP3.');
    if (/^audius:\w+$/.test(t)) {
      const achada = await api(`/tracks/${t.slice(7)}`);
      if (!serve(achada)) throw new ErroUsuario('Essa música não está mais disponível. Escolha outra.');
      return faixa(achada);
    }
    if (/^https?:\/\//i.test(t)) {
      let host = '';
      try { host = new URL(t).hostname.replace(/^www\./, ''); } catch { /* cai na mensagem abaixo */ }
      if (/(^|\.)(youtube\.com|youtu\.be)$/.test(host)) throw new ErroUsuario('O YouTube não deixa bots tocarem o áudio dele. Procure a música pelo nome, que eu busco no Audius, ou envie o MP3 em **arquivo**.');
      if (host !== 'audius.co') throw new ErroUsuario('Só abro links do Audius. Procure pelo nome ou envie o MP3 em **arquivo**.');
      const achada = await api('/resolve', { url: t });
      if (!serve(achada)) throw new ErroUsuario('Esse link não é de uma música que eu possa tocar.');
      return faixa(achada);
    }
    const [primeira] = await procurar(t);
    if (!primeira) throw new ErroUsuario('Não achei essa música no Audius. Tente outro nome ou envie o MP3 em **arquivo**.');
    return primeira;
  }

  function doArquivo(a) {
    const url = new URL(a.url);
    if (url.protocol !== 'https:' || !HOSTS_DO_DISCORD.has(url.hostname)) throw new ErroUsuario('Envie o arquivo direto no comando.');
    if (!/\.mp3$/i.test(a.name ?? '')) throw new ErroUsuario('Só toco arquivos MP3.');
    if (a.size > MAX_ARQUIVO) throw new ErroUsuario('O arquivo passa de 25 MB. Envie um menor.');
    return {
      id: `arquivo:${a.id}`, titulo: limparTexto(a.name.replace(/\.mp3$/i, '').replace(/[_-]+/g, ' '), 120) || 'Arquivo enviado',
      artista: 'Arquivo enviado', duracao: null, capa: null, link: null, fonte: 'Arquivo', abrir: () => abrir(a.url),
    };
  }
  return { procurar, escolher, doArquivo };
}
