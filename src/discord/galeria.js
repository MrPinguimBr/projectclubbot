import { createHash } from 'node:crypto';
import { aliviarMemoria } from '../memoria.js';
import { Recentes } from '../recentes.js';
import { baixarDoDiscord } from '../imagens/index.js';
import { aplicarTema } from '../perfil.js';
import { itensDaLoja } from '../loja.js';
import { desenharClube, desenharMural } from '../render/clubes.js';
import { desenharConquistas } from '../render/colecao.js';
import { desenharItem, desenharVitrine } from '../render/loja.js';
import { desenharMissoes } from '../render/missoes.js';
import { desenharBoasVindas } from '../render/boasvindas.js';
import { desenharJornal } from '../render/jornal.js';
import { desenharBau } from '../render/baus.js';
import { PARTIDAS, desenharMenuDeJogos } from '../render/minigames.js';
import { desenharPerfil } from '../render/index.js';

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
      aliviarMemoria();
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

  const galeria = {
    /** Para outros desenhos, como as prévias do painel, entrarem na mesma fila. */
    comVaga,
    /** `tema` mostra como o perfil publicado ficaria em outro tema, sem mudar nada. */
    async desenhar(id, { tema, ...opcoes } = {}) {
      return comVaga(async () => {
        const d = await servicos.dadosDoDesenho(id, opcoes);
        if (tema) d.perfil = aplicarTema(d.perfil, tema);
        const banner = d.faixa ?? await avatar(d.bannerUrl, 6 * 1024 * 1024);
        const [proprio, ...amigos] = await Promise.all([d.retrato ?? avatar(d.avatarUrl), ...d.top8.map((a) => a.foto ?? avatar(a.avatarUrl))]);
        const chave = createHash('sha256').update(JSON.stringify([
          d.perfil, d.avatarUrl, d.top8.map((a) => [a.nome, a.avatarUrl, a.fotoId]), d.visitas, d.clube && [d.clube.id, d.clube.versao, d.clube.nome], d.contagem, d.conquistas, d.nivel, d.carteira, d.bannerUrl, Boolean(banner), Boolean(d.piclog), Boolean(d.retrato), Boolean(d.faixa), Boolean(d.papel), Boolean(proprio), amigos.map(Boolean),
        ])).digest('hex');
        const guardado = prontos.get(chave);
        if (guardado) return guardado;
        const png = await desenhar({ ...d, banner, fundo: d.papel, avatar: proprio, top8: d.top8.map((a, i) => ({ nome: a.nome, avatar: amigos[i] })) });
        prontos.set(chave, png);
        return png;
      });
    },
    // Usam o tema publicado da pessoa.
    conquistas: (id, ganhas) => comVaga(async () => desenharConquistas({ perfil: await servicos.perfil(id), ganhas })),

    /** `saldo`: { moedas, gemas, compras } de quem abriu a loja. */
    async vitrine(id, saldo) {
      const previas = {};
      for (const item of itensDaLoja('tema')) previas[item] = await galeria.desenhar(id, { tema: item.split(':')[1] });
      return comVaga(() => desenharVitrine({ ...saldo, previas }));
    },
    async item(id, item, saldo) {
      const [tipo, qual] = item.split(':');
      const previa = tipo === 'tema' ? await galeria.desenhar(id, { tema: qual }) : null;
      const { perfil, avatarUrl } = tipo === 'cor' ? await servicos.dadosDoDesenho(id) : {};
      return comVaga(async () => desenharItem(item, { ...saldo, previa, nome: perfil?.nome, avatar: await avatar(avatarUrl) }));
    },
    boasVindas: ({ nome, avatarUrl }) => comVaga(async () => desenharBoasVindas({ nome, avatar: await avatar(avatarUrl) })),
    jornal: (j) => comVaga(async () => desenharJornal(j, await servicos.fotosDoJornal(j.id))),
    missoes: (estado) => comVaga(() => desenharMissoes(estado)),
    bau: (estado, momento, bau) => comVaga(() => desenharBau(estado, momento, bau)),
    menuDeJogos: (estado) => comVaga(() => desenharMenuDeJogos(estado)),
    partida: (v) => comVaga(() => PARTIDAS[v.jogo](v)),
    mural: (lista) => comVaga(() => desenharMural(lista)),
    clube: (c) => comVaga(async () => desenharClube({ ...c, pessoas: await Promise.all(c.pessoas.map(async (p, i) => ({ nome: p.nome, avatar: i < 20 ? await avatar(p.avatar_url) : null }))) })),
  };
  return galeria;
}
