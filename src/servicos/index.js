import { randomUUID } from 'node:crypto';
import { ErroUsuario } from '../erros.js';
import { criarColecao } from './colecao.js';
import { criarServicosDoSuporte } from './suporte.js';
import { criarServicosDaCarteira } from './carteira.js';
import { criarServicosDeNiveis } from './niveis.js';
import { criarServicosDosBaus } from './baus.js';
import { criarServicosDasBoasVindas } from './boasvindas.js';
import { criarServicosDoJornal } from './jornais.js';
import { criarServicosDosMinigames } from './minigames.js';
import { criarServicosDasMissoes } from './missoes.js';
import { criarServicosDoPainel } from './painel.js';
import { criarServicosDoProjectNet } from './projectnet.js';
import { IMAGENS, LIMITES, imagensDoPerfil, limparTexto, normalizar, perfilPadrao, textosDoPerfil } from '../perfil.js';

const MIN = 60_000;
const DIA = 24 * 60 * MIN;
export const POR_PAGINA = 5;

/** Todas as regras do bot. Não conhece o Discord. `agora` e `sortear` podem ser trocados nos testes. */
export function criarServicos(bd, { agora = () => new Date(), sortear } = {}) {
  const antes = (ms) => new Date(agora().getTime() - ms);
  const um = async (q, sql, params) => (await q(sql, params))[0] ?? null;

  // ---------- membros ----------
  async function garantirMembro({ id, nome, avatar, entrouEm }) {
    await bd.q(
      `insert into membros (id, nome, avatar_url, entrou_em) values ($1, $2, $3, $4)
       on conflict (id) do update set nome = $2, avatar_url = $3,
         entrou_em = coalesce($4, membros.entrou_em), saiu_em = null`,
      [id, limparTexto(nome, LIMITES.nome) || 'Sem nome', avatar ?? null, entrouEm ?? null],
    );
  }

  const saiu = (id) => bd.q('update membros set saiu_em = $2 where id = $1', [id, agora()]);

  /** Atualiza só quem já usa o bot; não cria cadastro de quem nunca apareceu. */
  const atualizarMembro = ({ id, nome, avatar }) =>
    bd.q('update membros set nome = $2, avatar_url = $3, saiu_em = null where id = $1', [
      id, limparTexto(nome, LIMITES.nome) || 'Sem nome', avatar ?? null,
    ]);

  async function membro(id) {
    const m = await um(bd.q, 'select * from membros where id = $1 and saiu_em is null', [id]);
    if (!m) throw new ErroUsuario('Esse perfil não está disponível.');
    return m;
  }

  // ---------- travas comuns ----------
  async function exigirAtivo(id) {
    const s = await um(bd.q, 'select * from suspensoes where membro = $1 and (ate is null or ate > $2)', [id, agora()]);
    if (!s) return;
    const prazo = s.ate ? `até <t:${Math.floor(new Date(s.ate).getTime() / 1000)}:f>` : 'até a staff liberar';
    throw new ErroUsuario(`Você está sem poder editar e escrever ${prazo}. Motivo: ${s.motivo}`);
  }

  const simplificar = (t) => t.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
  const palavras = async () => (await um(bd.q, "select valor from configuracao where chave = 'palavras'"))?.valor ?? [];

  async function exigirTextoLimpo(textos) {
    const lista = await palavras();
    if (!lista.length) return;
    const tudo = ` ${simplificar(textos.join(' \n ')).replace(/[^\p{L}\p{N}]+/gu, ' ')} `;
    if (lista.some((p) => tudo.includes(` ${simplificar(p).replace(/[^\p{L}\p{N}]+/gu, ' ').trim()} `))) {
      throw new ErroUsuario('Esse texto tem uma palavra que não é permitida aqui.');
    }
  }

  const estaBloqueado = async (dono, outro) =>
    Boolean(await um(bd.q, 'select 1 from bloqueios where dono = $1 and bloqueado = $2', [dono, outro]));

  async function exigirPodeEscrever(dono, autor) {
    if (dono === autor) throw new ErroUsuario('Aqui é para escrever no perfil de outra pessoa.');
    await exigirAtivo(autor);
    await membro(dono);
    // Não conta que houve bloqueio.
    if (await estaBloqueado(dono, autor)) throw new ErroUsuario('Não foi possível enviar para esse perfil.');
  }

  function textoObrigatorio(texto, limite) {
    const t = limparTexto(texto, limite, { linhas: true });
    if (!t) throw new ErroUsuario('Escreva alguma coisa antes de enviar.');
    return t;
  }

  const avisar = (q, id, texto) =>
    q('insert into avisos (membro, texto, criado_em) values ($1, $2, $3)', [id, texto, agora()]);

  const hoje = () => agora().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
  const painel = criarServicosDoPainel(bd, { um, agora });
  const projectNet = criarServicosDoProjectNet(bd, { um, agora, registrar: (...a) => registrar(...a) });
  const suporte = criarServicosDoSuporte(bd, { um, agora, registrar: (...a) => registrar(...a) });
  const carteira = criarServicosDaCarteira(bd, { um, membro, avisar, exigirAtivo, agora, hoje, registrar: (...a) => registrar(...a) });
  const baus = criarServicosDosBaus(bd, { um, membro, exigirAtivo, hoje, sortear, somar: carteira.somar });
  const boasVindas = criarServicosDasBoasVindas(bd, { um, registrar: (...a) => registrar(...a) });
  const jornal = criarServicosDoJornal(bd, { um, agora, registrar: (...a) => registrar(...a) });
  const minigames = criarServicosDosMinigames(bd, { um, membro, exigirAtivo, hoje, sortear, somar: carteira.somar });
  const missoes = criarServicosDasMissoes(bd, { um, membro, avisar, hoje, agora, somar: carteira.somar });
  const colecao = criarColecao(bd, { agora, um, membro, exigirAtivo, avisar, somar: carteira.somar });
  const niveis = criarServicosDeNiveis(bd, { um, garantirMembro, pagarNiveis: carteira.pagarNiveis });
  const lerCargosDeCor = async () => (await um(bd.q, "select valor from configuracao where chave = 'cores'"))?.valor ?? {};
  const guardarCargosDeCor = (cargos) => bd.q("insert into configuracao (chave, valor) values ('cores', $1::jsonb) on conflict (chave) do update set valor = $1::jsonb", [JSON.stringify(cargos)]);
  /** Cargos que todo mundo recebe ao entrar. */
  const lerEntrada = async () => (await um(bd.q, "select valor from configuracao where chave = 'entrada'"))?.valor ?? [];
  async function definirEntrada(staff, cargos) {
    await bd.q("insert into configuracao (chave, valor) values ('entrada', $1::jsonb) on conflict (chave) do update set valor = $1::jsonb", [JSON.stringify(cargos)]);
    await registrar(staff, cargos.length ? 'ligou os cargos de entrada' : 'desligou os cargos de entrada', 'servidor', cargos.join(', ') || 'Nenhum');
  }
  /** Cargos de estrelas: [{ nivel, cargo }], do menor nível para o maior. */
  const lerEstrelas = async () => (await um(bd.q, "select valor from configuracao where chave = 'estrelas'"))?.valor ?? [];
  async function definirEstrelas(staff, faixas) {
    await bd.q("insert into configuracao (chave, valor) values ('estrelas', $1::jsonb) on conflict (chave) do update set valor = $1::jsonb", [JSON.stringify(faixas)]);
    await registrar(staff, faixas.length ? 'mudou os cargos de estrelas' : 'desligou os cargos de estrelas', 'servidor', faixas.map((f) => `${f.nivel}: ${f.cargo}`).join(', ') || 'Nenhum');
  }
  const guardarBanner = (id, url) => bd.q('update membros set banner_url = $2 where id = $1', [id, url ?? null]);

  // ---------- perfil ----------
  const linhaPerfil = (q, id) =>
    um(q, `select p.*, m.nome as nome_discord from membros m left join perfis p on p.membro = m.id where m.id = $1`, [id]);
  const rascunhoVale = (l) => l.rascunho && new Date(l.rascunho_em) > antes(DIA);
  const publicadoDe = (l) => (l.publicado ? normalizar(l.publicado) : perfilPadrao(l.nome_discord));

  async function perfil(id) {
    await membro(id);
    return publicadoDe(await linhaPerfil(bd.q, id));
  }

  async function rascunho(id) {
    await membro(id);
    const l = await linhaPerfil(bd.q, id);
    return {
      perfil: rascunhoVale(l) ? normalizar(l.rascunho) : publicadoDe(l),
      mudou: Boolean(rascunhoVale(l)),
      podeDesfazer: Boolean(l.anterior),
    };
  }

  /** Apaga na hora as imagens que saíram do perfil, em vez de guardar versões antigas. */
  async function apagarTrocadas(q, dono, antigos, atuais) {
    const usadas = atuais.flatMap(imagensDoPerfil);
    const soltas = antigos.flatMap(imagensDoPerfil).filter((id) => !usadas.includes(id));
    if (soltas.length) await q('delete from imagens where dono = $1 and id = any($2::text[])', [dono, soltas]);
  }

  /** Roda `mudar` com a linha travada, para dois cliques rápidos não apagarem um ao outro. */
  async function editar(id, mudar) {
    await exigirAtivo(id);
    await bd.q('insert into perfis (membro) values ($1) on conflict do nothing', [id]);
    return bd.tx(async (q) => {
      await q('select 1 from perfis where membro = $1 for update', [id]);
      const l = await linhaPerfil(q, id);
      const atual = rascunhoVale(l) ? normalizar(l.rascunho) : publicadoDe(l);
      const novo = normalizar(await mudar(structuredClone(atual)));
      if (novo.tema !== atual.tema) await carteira.exigirItem(id, `tema:${novo.tema}`, q);
      await q('update perfis set rascunho = $2, rascunho_em = $3 where membro = $1', [id, JSON.stringify(novo), agora()]);
      // O que já está publicado só sai quando a pessoa salvar.
      await apagarTrocadas(q, id, [atual], [novo, l.publicado, l.anterior]);
      return novo;
    });
  }

  /** Publica o rascunho. Devolve as imagens que a staff ainda não viu. */
  async function publicar(id) {
    await exigirAtivo(id);
    const { perfil: p, mudou } = await rascunho(id);
    if (!mudou) throw new ErroUsuario('Não há mudanças para salvar.');
    await exigirTextoLimpo(textosDoPerfil(p));
    return bd.tx(async (q) => {
      await q('select 1 from perfis where membro = $1 for update', [id]);
      const l = await linhaPerfil(q, id);
      // A versão anterior fica com as imagens atuais: as antigas são apagadas.
      const anterior = { ...publicadoDe(l), piclog: p.piclog, legenda: p.legenda, ...Object.fromEntries(Object.keys(IMAGENS).map((k) => [k, p[k]])) };
      await q('update perfis set anterior = $3::jsonb, publicado = $2::jsonb, rascunho = null, rascunho_em = null where membro = $1',
        [id, JSON.stringify(p), JSON.stringify(anterior)]);
      await apagarTrocadas(q, id, [l.publicado, l.anterior, l.rascunho], [p]);
      const usadas = imagensDoPerfil(p);
      return q('update imagens set avisada = true where dono = $1 and id = any($2::text[]) and not avisada returning id, status, dados', [id, usadas]);
    });
  }

  const descartar = (id) => bd.q('update perfis set rascunho = null, rascunho_em = null where membro = $1', [id]);

  async function desfazer(id) {
    await exigirAtivo(id);
    const feito = await bd.q(
      `update perfis set publicado = anterior, anterior = publicado, rascunho = null, rascunho_em = null
       where membro = $1 and anterior is not null returning 1`, [id]);
    if (!feito.length) throw new ErroUsuario('Ainda não há uma versão anterior.');
  }

  async function resetarPerfil(id) {
    await bd.tx(async (q) => {
      await q('update perfis set publicado = null, anterior = null, rascunho = null, rascunho_em = null where membro = $1', [id]);
      await q('delete from imagens where dono = $1', [id]);
    });
  }

  // ---------- imagens ----------
  async function guardarImagem(dono, dados) {
    await exigirAtivo(dono);
    const m = await membro(dono);
    const novato = !m.entrou_em || new Date(m.entrou_em) > antes(7 * DIA);
    const total = await um(bd.q, 'select count(*)::int as n from imagens where dono = $1', [dono]);
    if (total.n >= 12) throw new ErroUsuario('Você enviou muitas imagens seguidas. Tente de novo daqui a uma hora.');
    const id = randomUUID();
    await bd.q('insert into imagens (id, dono, dados, status, criado_em) values ($1, $2, $3, $4, $5)', [
      id, dono, dados, novato ? 'pendente' : 'aprovada', agora(),
    ]);
    return id;
  }

  /** Imagens pendentes só aparecem para o próprio dono, no editor. */
  async function lerImagem(dono, id, { comPendentes = false } = {}) {
    if (!id) return null;
    const l = await um(bd.q, 'select dados, status from imagens where id = $1 and dono = $2', [id, dono]);
    return l && (l.status === 'aprovada' || comPendentes) ? Buffer.from(l.dados) : null;
  }

  async function aprovarImagem(staff, id) {
    const l = await um(bd.q, "update imagens set status = 'aprovada' where id = $1 returning dono", [id]);
    if (!l) throw new ErroUsuario('Essa imagem já não existe.');
    await registrar(staff, 'aprovou imagem', l.dono, 'Imagem de perfil');
    return l.dono;
  }

  async function removerImagem(staff, id) {
    const l = await um(bd.q, 'delete from imagens where id = $1 returning dono', [id]);
    if (!l) throw new ErroUsuario('Essa imagem já não existe.');
    await registrar(staff, 'removeu imagem', l.dono, 'Imagem de perfil');
    await avisar(bd.q, l.dono, 'A staff removeu uma imagem do seu perfil.');
    return l.dono;
  }

  // ---------- o que vai no desenho ----------
  async function dadosDoDesenho(id, { editando = false } = {}) {
    const m = await membro(id);
    const p = editando ? (await rascunho(id)).perfil : await perfil(id);
    const amigos = await listarTop8(id);
    const fotos = new Map((await bd.q(`select i.dono, i.id, i.dados from imagens i join perfis p on p.membro = i.dono
      where i.dono = any($1::text[]) and i.id = p.publicado->>'retrato' and i.status = 'aprovada'`, [amigos.map((a) => a.id)])).map((l) => [l.dono, l]));
    const n = await niveis.verNivel(id);
    return {
      perfil: p,
      avatarUrl: m.avatar_url,
      bannerUrl: m.banner_url,
      conquistas: (await colecao.listarConquistas(id)).destaques,
      piclog: await lerImagem(id, p.piclog, { comPendentes: editando }),
      // As próprias, quando a pessoa enviou. Sem elas, valem a foto e o banner do Discord.
      retrato: await lerImagem(id, p.retrato, { comPendentes: editando }),
      faixa: await lerImagem(id, p.faixa, { comPendentes: editando }),
      papel: await lerImagem(id, p.papel, { comPendentes: editando }),
      contagem: await um(bd.q,
        `select (select count(*)::int from recados r join membros a on a.id = r.autor where r.dono = $1 and a.saiu_em is null) as recados`, [id]),
      top8: amigos.map((a) => ({ nome: a.nome, avatarUrl: a.avatar_url, fotoId: fotos.get(a.id)?.id ?? null, foto: fotos.get(a.id) ? Buffer.from(fotos.get(a.id).dados) : null })),
      clube: await clubeDe(id),
      visitas: m.visitas_total,
      nivel: n.ligado ? { nivel: n.nivel, noNivel: n.noNivel, precisa: n.precisa } : null,
      carteira: await carteira.verCarteira(id),
    };
  }

  // ---------- recados ----------
  async function enviarRecado(dono, autor, texto) {
    const t = textoObrigatorio(texto, LIMITES.recado);
    await exigirPodeEscrever(dono, autor);
    await exigirTextoLimpo([t]);
    await bd.tx(async (q) => {
      // Trava o autor: vários envios ao mesmo tempo contam um por vez.
      const a = await um(q, 'select nome from membros where id = $1 for update', [autor]);
      const n = await um(q,
        `select count(*)::int as total, (count(*) filter (where dono = $2 and criado_em > $3))::int as mesmo
         from envios where autor = $1 and criado_em > $4`, [autor, dono, antes(MIN), antes(10 * MIN)]);
      if (n.mesmo >= 1) throw new ErroUsuario('Espere um minuto para deixar outro recado nesse perfil.');
      if (n.total >= 5) throw new ErroUsuario('Você já deixou 5 recados em 10 minutos. Respire e volte daqui a pouco.');
      await q('insert into envios (dono, autor, criado_em) values ($1, $2, $3)', [dono, autor, agora()]);
      await q('insert into recados (dono, autor, texto, criado_em) values ($1, $2, $3, $4)', [dono, autor, t, agora()]);
      await avisar(q, dono, `${a.nome} deixou um recado no seu perfil.`);
    });
  }

  const pagina = async (tabela, filtro, dono, pag) => {
    await membro(dono);
    const { n } = await um(bd.q, `select count(*)::int as n from ${tabela} x join membros m on m.id = x.autor
      where x.dono = $1 and m.saiu_em is null ${filtro}`, [dono]);
    const paginas = Math.max(1, Math.ceil(n / POR_PAGINA));
    const atual = Math.min(Math.max(0, Number(pag) || 0), paginas - 1);
    const itens = await bd.q(`select x.*, m.nome as autor_nome from ${tabela} x join membros m on m.id = x.autor
      where x.dono = $1 and m.saiu_em is null ${filtro} order by x.id desc limit ${POR_PAGINA} offset $2`, [dono, atual * POR_PAGINA]);
    return { itens, pagina: atual, paginas, total: n };
  };
  const listarRecados = (dono, pag) => pagina('recados', '', dono, pag);
  const listarDepoimentos = (dono, pag) => pagina('depoimentos', 'and x.aceito', dono, pag);

  /** Um recado ou depoimento. Pendente, só o dono e o autor abrem. */
  async function lerItem(tabela, id, quem) {
    if (tabela !== 'recados' && tabela !== 'depoimentos') throw new Error('tabela inválida');
    const l = await um(bd.q, `select x.*, m.nome as autor_nome from ${tabela} x join membros m on m.id = x.autor where x.id = $1`, [Number(id) || 0]);
    if (!l || (l.aceito === false && ![l.dono, l.autor].includes(quem))) throw new ErroUsuario('Esse texto já não existe.');
    return l;
  }

  async function apagarRecado(quem, id) {
    const l = await um(bd.q, 'delete from recados where id = $1 and (dono = $2 or autor = $2) returning dono', [id, quem]);
    if (!l) throw new ErroUsuario('Só quem escreveu ou recebeu pode apagar esse recado.');
    return l.dono;
  }

  // ---------- depoimentos ----------
  async function enviarDepoimento(dono, autor, texto) {
    const t = textoObrigatorio(texto, LIMITES.depoimento);
    await exigirPodeEscrever(dono, autor);
    await exigirTextoLimpo([t]);
    await bd.tx(async (q) => {
      const a = await um(q, 'select nome from membros where id = $1 for update', [autor]);
      const recente = await um(q, 'select 1 from depoimentos where dono = $1 and autor = $2 and criado_em > $3', [dono, autor, antes(MIN)]);
      if (recente) throw new ErroUsuario('Espere um minuto para reescrever esse depoimento.');
      await q('delete from depoimentos where dono = $1 and autor = $2', [dono, autor]);
      await q('insert into depoimentos (dono, autor, texto, criado_em) values ($1, $2, $3, $4)', [dono, autor, t, agora()]);
      await avisar(q, dono, `${a.nome} escreveu um depoimento para você. Aceite ou recuse em /avisos.`);
    });
  }

  const proximoPendente = (dono) => um(bd.q,
    `select d.*, m.nome as autor_nome, (count(*) over ())::int as total from depoimentos d join membros m on m.id = d.autor
     where d.dono = $1 and not d.aceito and m.saiu_em is null order by d.id limit 1`, [dono]);

  async function aceitarDepoimento(dono, id) {
    const l = await um(bd.q, 'update depoimentos set aceito = true where id = $1 and dono = $2 and not aceito returning autor', [id, dono]);
    if (!l) throw new ErroUsuario('Esse depoimento não está mais esperando resposta.');
    const m = await membro(dono);
    await avisar(bd.q, l.autor, `${m.nome} aceitou o seu depoimento.`);
  }

  async function apagarDepoimento(quem, id) {
    const l = await um(bd.q, 'delete from depoimentos where id = $1 and (dono = $2 or autor = $2) returning dono', [id, quem]);
    if (!l) throw new ErroUsuario('Só quem escreveu ou recebeu pode apagar esse depoimento.');
    return l.dono;
  }

  // ---------- top 8 ----------
  const listarTop8 = (dono) => bd.q(
    `select m.id, m.nome, m.avatar_url from top8 t join membros m on m.id = t.amigo
     where t.dono = $1 and m.saiu_em is null order by t.posicao`, [dono]);

  async function definirTop8(dono, ids) {
    await exigirAtivo(dono);
    const novos = [...new Set(ids)];
    if (novos.length > 8) throw new ErroUsuario('Cabem 8 amigos no perfil.');
    if (novos.includes(dono)) throw new ErroUsuario('Você já é o dono do perfil. Escolha outras pessoas.');
    for (const id of novos) {
      await membro(id);
      if (await estaBloqueado(id, dono)) throw new ErroUsuario('Uma das pessoas não pode ser adicionada.');
    }
    await bd.tx(async (q) => {
      const eu = await um(q, 'select nome from membros where id = $1 for update', [dono]);
      const antigos = (await q('select amigo from top8 where dono = $1 order by posicao', [dono])).map((l) => l.amigo);
      // Quem já estava mantém a ordem; quem chega vai para o fim.
      const ordem = [...antigos.filter((id) => novos.includes(id)), ...novos.filter((id) => !antigos.includes(id))];
      await q('delete from top8 where dono = $1', [dono]);
      for (const [i, id] of ordem.entries()) {
        await q('insert into top8 (dono, amigo, posicao) values ($1, $2, $3)', [dono, id, i]);
        if (!antigos.includes(id)) await avisar(q, id, `${eu.nome} colocou você nos amigos.`);
      }
    });
  }

  async function subirNoTop8(dono, amigo) {
    await exigirAtivo(dono);
    await bd.tx(async (q) => {
      await q('select 1 from membros where id = $1 for update', [dono]);
      const ids = (await q('select amigo from top8 where dono = $1 order by posicao', [dono])).map((l) => l.amigo);
      const i = ids.indexOf(amigo);
      if (i < 1) return;
      [ids[i - 1], ids[i]] = [ids[i], ids[i - 1]];
      for (const [pos, id] of ids.entries()) await q('update top8 set posicao = $3 where dono = $1 and amigo = $2', [dono, id, pos]);
    });
  }

  // ---------- clubes ----------
  const CLUBES_POR_PAGINA = 10;
  const clubeDe = (id) => um(bd.q,
    'select c.id, c.nome, c.foto, c.versao from clubes c join clube_membros m on m.clube = c.id where m.membro = $1', [id]);

  async function listarClubes(quem, pag = 0) {
    const { n } = await um(bd.q, 'select count(*)::int as n from clubes');
    const paginas = Math.max(1, Math.ceil(n / CLUBES_POR_PAGINA));
    const atual = Math.min(Math.max(0, Number(pag) || 0), paginas - 1);
    const itens = await bd.q(
      `select c.id, c.nome, c.foto,
         (select count(*)::int from clube_membros x join membros m on m.id = x.membro where x.clube = c.id and m.saiu_em is null) as total,
         exists (select 1 from clube_membros x where x.clube = c.id and x.membro = $1) as dentro
       from clubes c order by lower(c.nome) limit ${CLUBES_POR_PAGINA} offset $2`, [quem, atual * CLUBES_POR_PAGINA]);
    for (const c of itens) c.foto = Buffer.from(c.foto);
    return { itens, pagina: atual, paginas, total: n };
  }

  async function lerClube(id, quem) {
    const c = await um(bd.q, 'select id, nome, foto, versao from clubes where id = $1', [Number(id) || 0]);
    if (!c) throw new ErroUsuario('Esse clube não existe mais.');
    const pessoas = await bd.q(`select m.id, m.nome, m.avatar_url from clube_membros x join membros m on m.id = x.membro
      where x.clube = $1 and m.saiu_em is null order by x.entrou_em, m.id`, [c.id]);
    const dentro = pessoas.some((p) => p.id === quem);
    return { ...c, foto: Buffer.from(c.foto), pessoas, dentro, outro: quem && !dentro ? ((await clubeDe(quem))?.nome ?? null) : null };
  }

  /** Cada pessoa tem um clube só: entrar em outro troca. */
  async function entrarNoClube(id, quem) {
    await exigirAtivo(quem);
    await lerClube(id);
    await bd.tx(async (q) => {
      // Um clique por vez: dois juntos esbarrariam nas duas chaves da tabela.
      await q('select 1 from membros where id = $1 for update', [quem]);
      await q(`insert into clube_membros (clube, membro, entrou_em) select id, $2, $3 from clubes where id = $1
        on conflict (membro) do update set clube = excluded.clube, entrou_em = excluded.entrou_em where clube_membros.clube <> excluded.clube`, [Number(id), quem, agora()]);
    });
  }
  const sairDoClube = (id, quem) => bd.q('delete from clube_membros where clube = $1 and membro = $2', [Number(id) || 0, quem]);

  function nomeDeClube(nome) {
    const n = limparTexto(nome, LIMITES.clube);
    if (!n) throw new ErroUsuario('O clube precisa de um nome.');
    return n;
  }
  const nomeRepetido = (erro) => {
    if (erro.code === '23505') throw new ErroUsuario('Já existe um clube com esse nome.');
    throw erro;
  };

  // Quem pode criar, editar e apagar é decidido na entrada (src/discord/interacoes.js).
  // A coluna `etiqueta` é de quando o clube tinha duas imagens. Não é mais lida.
  async function criarClube(quem, nome, foto) {
    const n = nomeDeClube(nome);
    const c = await um(bd.q, 'insert into clubes (nome, foto, criado_em) values ($1, $2, $3) returning id', [n, foto, agora()]).catch(nomeRepetido);
    await registrar(quem, 'criou clube', 'servidor', n);
    return c.id;
  }
  async function editarClube(quem, id, nome, foto = null) {
    const n = nomeDeClube(nome);
    const c = await um(bd.q, 'update clubes set nome = $2, foto = coalesce($3::bytea, foto), versao = versao + 1 where id = $1 returning id', [Number(id) || 0, n, foto]).catch(nomeRepetido);
    if (!c) throw new ErroUsuario('Esse clube não existe mais.');
    await registrar(quem, 'editou clube', 'servidor', n);
  }
  async function apagarClube(quem, id) {
    const c = await um(bd.q, 'delete from clubes where id = $1 returning nome', [Number(id) || 0]);
    if (!c) throw new ErroUsuario('Esse clube não existe mais.');
    await registrar(quem, 'apagou clube', 'servidor', c.nome);
  }

  // ---------- visitas ----------
  /** Devolve se foi a primeira visita do dia a esse perfil. */
  async function visitar(dono, visitante) {
    if (dono === visitante) return false;
    return bd.tx(async (q) => {
      const nova = await q('insert into visitas (dono, visitante, dia, criado_em) values ($1, $2, $3, $4) on conflict do nothing returning 1',
        [dono, visitante, hoje(), agora()]);
      if (nova.length) await q('update membros set visitas_total = visitas_total + 1 where id = $1', [dono]);
      return nova.length > 0;
    });
  }

  async function visitantes(dono) {
    if (!(await membro(dono)).visitantes_ligado) {
      throw new ErroUsuario('Ligue "Visitantes recentes" para ver quem passou por aqui. Você também passa a aparecer para quem ligou.');
    }
    return bd.q(
      `select m.nome, max(v.criado_em) as quando from visitas v join membros m on m.id = v.visitante
       where v.dono = $1 and m.visitantes_ligado and m.saiu_em is null group by m.id, m.nome order by quando desc limit 10`, [dono]);
  }

  // ---------- avisos e privacidade ----------
  const listarAvisos = (id) => bd.q('select * from avisos where membro = $1 order by id desc limit 10', [id]);
  const preferencias = (id) => membro(id);

  async function alternar(id, qual) {
    const coluna = { visitantes: 'visitantes_ligado', dm: 'dm_ligada' }[qual];
    if (!coluna) throw new ErroUsuario('Essa opção não existe.');
    if (qual === 'dm') await bd.q('update avisos set enviado = true where membro = $1', [id]);
    await bd.q(`update membros set ${coluna} = not ${coluna} where id = $1`, [id]);
  }

  async function bloquear(dono, outro) {
    if (dono === outro) throw new ErroUsuario('Não dá para bloquear a si mesmo.');
    await membro(outro);
    await bd.tx(async (q) => {
      await q('insert into bloqueios (dono, bloqueado) values ($1, $2) on conflict do nothing', [dono, outro]);
      await q('delete from top8 where dono = $2 and amigo = $1', [dono, outro]);
      await q('delete from depoimentos where dono = $1 and autor = $2 and not aceito', [dono, outro]);
    });
  }
  const desbloquear = (dono, outro) => bd.q('delete from bloqueios where dono = $1 and bloqueado = $2', [dono, outro]);
  const listarBloqueados = (dono) => bd.q(
    `select b.bloqueado as id, coalesce(m.nome, 'Pessoa sem perfil') as nome from bloqueios b
     left join membros m on m.id = b.bloqueado where b.dono = $1 order by nome limit 25`, [dono]);

  async function baixarDados(id) {
    const t = (sql) => bd.q(sql, [id]);
    return {
      geradoEm: agora().toISOString(),
      cadastro: (await t('select * from membros where id = $1'))[0],
      perfil: (await t('select publicado, anterior, rascunho from perfis where membro = $1'))[0] ?? null,
      imagens: (await t('select id, status, criado_em, dados from imagens where dono = $1'))
        .map((i) => ({ ...i, dados: `data:image/webp;base64,${Buffer.from(i.dados).toString('base64')}` })),
      recadosRecebidos: await t('select r.autor, m.nome as autor_nome, r.texto, r.criado_em from recados r join membros m on m.id = r.autor where r.dono = $1'),
      recadosEscritos: await t('select dono, texto, criado_em from recados where autor = $1'),
      depoimentosRecebidos: await t('select d.autor, m.nome as autor_nome, d.texto, d.aceito, d.criado_em from depoimentos d join membros m on m.id = d.autor where d.dono = $1'),
      depoimentosEscritos: await t('select dono, texto, aceito, criado_em from depoimentos where autor = $1'),
      conquistas: await t('select id, destaque, ganha_em from conquistas where membro = $1 order by ganha_em'),
      nivel: (await t('select xp, mensagens, minutos from niveis where membro = $1'))[0] ?? null,
      carteira: await carteira.verCarteira(id),
      compras: await t('select item, moedas, gemas, comprado_em from compras where membro = $1 order by comprado_em'),
      // O estado de uma partida aberta mostraria a resposta.
      baus: await t('select ultimo_dia, sequencia, abertos, ultimo, megas, megas_abertos, ultimo_mega from baus where membro = $1'),
      minigames: await t('select jogo, jogadas, vitorias from partidas where membro = $1 order by jogo'),
      missoes: await t('select periodo, metrica, valor from missoes_progresso where membro = $1 order by periodo, metrica'),
      premiosDeMissoes: await t('select periodo, missao, ganho_em from missoes_premios where membro = $1 order by ganho_em'),
      atendimentos: await t('select id, assunto, criado_em, fechado_em from tickets where membro = $1 order by id'),
      figurinhas: await t('select id, quantidade, primeira_em from figurinhas where membro = $1 order by id'),
      amigos: await t('select amigo, posicao from top8 where dono = $1 order by posicao'),
      clube: await t('select c.nome, m.entrou_em from clube_membros m join clubes c on c.id = m.clube where m.membro = $1'),
      visitasFeitas: await t('select dono, dia from visitas where visitante = $1'),
      bloqueados: await t('select bloqueado from bloqueios where dono = $1'),
      avisos: await t('select texto, criado_em from avisos where membro = $1'),
    };
  }

  const apagarDados = (id) => bd.q('delete from membros where id = $1', [id]);

  // ---------- staff ----------
  const registrar = (staff, acao, alvo, motivo) => bd.q(
    'insert into registro_staff (staff, acao, alvo, motivo, criado_em) values ($1, $2, $3, $4, $5)', [staff, acao, alvo, motivo, agora()]);

  async function denunciar(denunciante, tipo, alvo, motivo) {
    // Quem está suspenso ainda pode denunciar: pode ser a vítima.
    const m = textoObrigatorio(motivo, LIMITES.motivo);
    const recentes = await um(bd.q, 'select count(*)::int as n from denuncias where denunciante = $1 and criado_em > $2', [denunciante, antes(60 * MIN)]);
    if (recentes.n >= 5) throw new ErroUsuario('Você já fez 5 denúncias na última hora. A staff vai olhar cada uma.');
    let acusado, conteudo;
    if (tipo === 'perfil') {
      acusado = alvo;
      conteudo = textosDoPerfil(await perfil(alvo)).filter(Boolean).join('\n');
    } else if (tipo === 'recado' || tipo === 'depoimento') {
      const l = await um(bd.q, `select autor, dono, texto ${tipo === 'depoimento' ? ', aceito' : ''} from ${tipo}s where id = $1`, [alvo]);
      if (!l || (l.aceito === false && l.dono !== denunciante)) throw new ErroUsuario('Esse texto já não existe.');
      acusado = l.autor;
      conteudo = l.texto;
    } else throw new ErroUsuario('Não sei o que denunciar.');
    if (acusado === denunciante) throw new ErroUsuario('Isso é seu. Você mesmo pode apagar.');
    return um(bd.q,
      `insert into denuncias (tipo, alvo, acusado, denunciante, motivo, conteudo, criado_em)
       values ($1, $2, $3, $4, $5, $6, $7) returning *`, [tipo, String(alvo), acusado, denunciante, m, conteudo, agora()]);
  }

  /** acao: 'removida' apaga o conteúdo, 'ignorada' só fecha. */
  async function resolverDenuncia(staff, id, acao) {
    if (!['removida', 'ignorada'].includes(acao)) throw new ErroUsuario('Ação desconhecida.');
    const d = await um(bd.q, "update denuncias set status = $2 where id = $1 and status = 'aberta' returning *", [id, acao]);
    if (!d) throw new ErroUsuario('Essa denúncia já foi resolvida.');
    if (acao === 'removida') {
      if (d.tipo === 'perfil') await resetarPerfil(d.acusado);
      else await bd.q(`delete from ${d.tipo}s where id = $1`, [Number(d.alvo)]);
      if (await um(bd.q, 'select 1 from membros where id = $1', [d.acusado])) {
        await avisar(bd.q, d.acusado, d.tipo === 'perfil' ? 'A staff limpou o seu perfil.' : `A staff removeu um ${d.tipo} seu.`);
      }
    }
    await registrar(staff, `${acao === 'removida' ? 'removeu' : 'ignorou denúncia de'} ${d.tipo}`, d.acusado, `Denúncia ${d.id}: ${d.motivo}`);
    return d;
  }

  const lerDenuncia = (id) => um(bd.q, 'select * from denuncias where id = $1', [id]);

  async function suspender(staff, id, dias, motivo) {
    const m = textoObrigatorio(motivo, LIMITES.motivo);
    if (![0, 1, 7, 30].includes(dias)) throw new ErroUsuario('Escolha 1, 7 ou 30 dias, ou sem prazo.');
    const ate = dias ? new Date(agora().getTime() + dias * DIA) : null;
    await bd.q(`insert into suspensoes (membro, ate, motivo, criado_em) values ($1, $2, $3, $4)
      on conflict (membro) do update set ate = $2, motivo = $3, criado_em = $4`, [id, ate, m, agora()]);
    await registrar(staff, dias ? `suspendeu por ${dias} dia(s)` : 'suspendeu sem prazo', id, m);
  }

  async function liberar(staff, id, motivo) {
    const l = await bd.q('delete from suspensoes where membro = $1 returning 1', [id]);
    if (!l.length) throw new ErroUsuario('Essa pessoa não está suspensa.');
    await registrar(staff, 'liberou', id, textoObrigatorio(motivo, LIMITES.motivo));
  }

  async function definirPalavras(staff, texto) {
    const lista = [...new Set(String(texto).split(/[\n,]/).map((p) => limparTexto(p, 40)).filter((p) => /[\p{L}\p{N}]/u.test(p)))].slice(0, 300);
    await bd.q(`insert into configuracao (chave, valor) values ('palavras', $1::jsonb)
      on conflict (chave) do update set valor = $1::jsonb`, [JSON.stringify(lista)]);
    await registrar(staff, 'mudou as palavras proibidas', 'servidor', `${lista.length} palavra(s)`);
    return lista;
  }

  /** Limpa o perfil pela staff, com aviso e registro. */
  async function limparPerfil(staff, id) {
    await membro(id);
    await resetarPerfil(id);
    await avisar(bd.q, id, 'A staff limpou o seu perfil.');
    await registrar(staff, 'limpou perfil', id, 'Pelo painel');
  }

  const lerRegistro = () => bd.q('select * from registro_staff order by id desc limit 15');

  // ---------- faxina e resumo diário ----------
  async function faxina() {
    await bd.q('update perfis set rascunho = null, rascunho_em = null where rascunho_em < $1', [antes(DIA)]);
    await bd.q('delete from visitas where criado_em < $1', [antes(30 * DIA)]);
    await missoes.limparMissoes();
    await bd.q('delete from envios where criado_em < $1', [antes(DIA)]);
    await bd.q('delete from avisos where criado_em < $1', [antes(60 * DIA)]);
    await bd.q('delete from membros where saiu_em < $1', [antes(30 * DIA)]);
    await bd.q('delete from registro_staff where criado_em < $1', [antes(180 * DIA)]);
    await bd.q('delete from denuncias where criado_em < $1', [antes(180 * DIA)]);
    await bd.q('delete from suspensoes where ate < $1', [antes(180 * DIA)]);
    await bd.q(`delete from imagens i where i.criado_em < $1 and not exists (select 1 from perfis p where p.membro = i.dono and
      position(i.id in concat(p.publicado::text, p.anterior::text, p.rascunho::text)) > 0)`, [antes(60 * MIN)]);
  }

  /** Separa os resumos do dia e já os marca como enviados: melhor perder um do que repetir. */
  async function resumosDoDia() {
    const pessoas = await bd.q(`select id from membros m where dm_ligada and saiu_em is null and (ultima_dm is null or ultima_dm < $1)
      and exists (select 1 from avisos a where a.membro = m.id and not a.enviado)`, [antes(DIA)]);
    const resumos = [];
    for (const { id } of pessoas) {
      const textos = await bd.tx(async (q) => {
        await q('update membros set ultima_dm = $2 where id = $1', [id, agora()]);
        return q('update avisos set enviado = true where membro = $1 and not enviado returning texto', [id]);
      });
      resumos.push({ id, textos: textos.map((t) => t.texto) });
    }
    return resumos;
  }

  return {
    ...colecao, ...painel, ...projectNet, ...suporte, ...niveis, ...carteira, ...minigames, ...missoes, ...baus, ...jornal, ...boasVindas, lerCargosDeCor, guardarCargosDeCor, lerEntrada, definirEntrada, lerEstrelas, definirEstrelas, guardarBanner, limparPerfil,
    garantirMembro, atualizarMembro, saiu, exigirAtivo, perfil, rascunho, editar, publicar, descartar, desfazer, dadosDoDesenho,
    guardarImagem, aprovarImagem, removerImagem, enviarRecado, listarRecados, lerItem, apagarRecado,
    enviarDepoimento, listarDepoimentos, proximoPendente, aceitarDepoimento, apagarDepoimento,
    listarClubes, clubeDe, lerClube, entrarNoClube, sairDoClube, criarClube, editarClube, apagarClube,
    listarTop8, definirTop8, subirNoTop8, visitar, visitantes, listarAvisos, preferencias, alternar,
    bloquear, desbloquear, listarBloqueados, estaBloqueado, baixarDados, apagarDados,
    denunciar, resolverDenuncia, lerDenuncia, suspender, liberar, palavras, definirPalavras, lerRegistro, faxina, resumosDoDia,
  };
}
