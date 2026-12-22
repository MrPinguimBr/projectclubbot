import { createHash } from 'node:crypto';
import { loadImage } from '@napi-rs/canvas';
import { baixarDoDiscord } from '../imagens/index.js';
import { desenharAlbum, desenharConquistas, desenharPacote } from '../render/colecao.js';
import { desenharPerfil } from '../render/index.js';

/** Guarda os últimos N itens usados. */
class Recentes {
  #mapa = new Map();
  constructor(limite) { this.limite = limite; }
  get(k) {
    const v = this.#mapa.get(k);
    if (v !== undefined) { this.#mapa.delete(k); this.#mapa.set(k, v); }
    return v;
  }
  set(k, v) {
    this.#mapa.set(k, v);
    if (this.#mapa.size > this.limite) this.#mapa.delete(this.#mapa.keys().next().value);
  }
  get size() { return this.#mapa.size; }
}

/** Junta os dados, busca as fotos e desenha, um por vez, para caber em 512 MB. */
export function criarGaleria(servicos, { buscar = fetch, desenhar = desenharPerfil } = {}) {
  const prontos = new Recentes(50);
  const avatares = new Recentes(200);
  let ativos = 0;
  const fila = [];

  async function comVaga(fn) {
    if (ativos >= 1) await new Promise((r) => fila.push(r));
    else ativos++;
    try {
      return await fn();
    } finally {
      const proximo = fila.shift();
      if (proximo) proximo(); // passa a vaga adiante sem soltá-la
      else ativos--;
    }
  }

  async function avatar(url, limite = 2 * 1024 * 1024) {
    if (!url) return null;
    const guardado = avatares.get(url);
    if (guardado) return guardado;
    try {
      const bytes = await baixarDoDiscord(url, { limite, buscar });
      avatares.set(url, bytes);
      return bytes;
    } catch {
      return null; // sem foto, o desenho usa a inicial do nome
    }
  }

  async function visual(id) {
    const d = await servicos.dadosDoDesenho(id);
    return { perfil: d.perfil, fundo: d.fundo && (await loadImage(d.fundo).catch(() => null)) };
  }

  return {
    async desenhar(id, opcoes) {
      return comVaga(async () => {
        const d = await servicos.dadosDoDesenho(id, opcoes);
        const banner = d.banner ?? (await avatar(d.bannerUrl, 6 * 1024 * 1024));
        const [proprio, ...amigos] = await Promise.all([avatar(d.foto ? null : d.avatarUrl), ...d.top8.map((a) => avatar(a.avatarUrl))]);
        const chave = createHash('sha256').update(JSON.stringify([
          d.perfil, d.avatarUrl, d.top8, d.depoimento, d.visitas, d.clube && [d.clube.id, d.clube.versao, d.clube.nome], d.contagem, d.conquistas, d.bannerUrl, Boolean(banner), Boolean(d.piclog), Boolean(d.foto), Boolean(d.fundo), Boolean(proprio), amigos.map(Boolean),
        ])).digest('hex');
        const guardado = prontos.get(chave);
        if (guardado) return guardado;
        const png = await desenhar({ ...d, banner, avatar: proprio, top8: d.top8.map((a, i) => ({ nome: a.nome, avatar: amigos[i] })) });
        prontos.set(chave, png);
        return png;
      });
    },
    // Usam as cores e o fundo do perfil publicado da pessoa.
    album: (id, serie, quantidades) => comVaga(async () => desenharAlbum({ ...(await visual(id)), serie, quantidades })),
    pacote: (id, figurinhas) => comVaga(async () => desenharPacote({ ...(await visual(id)), figurinhas })),
    conquistas: (id, ganhas) => comVaga(async () => desenharConquistas({ ...(await visual(id)), ganhas })),
  };
}
