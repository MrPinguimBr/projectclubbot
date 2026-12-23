import { randomBytes } from 'node:crypto';
import { ErroUsuario } from '../erros.js';
import { limparTexto } from '../perfil.js';
import { ACABAMENTOS, POR_PAGINA_DO_ALBUM, RARIDADES, albumInicial, usarAlbum } from '../render/catalogo.js';

// O menu do Discord mostra até 25 páginas do álbum.
const MAX_PAGINAS = 25;

/** O que só o painel faz: mexer no álbum e olhar listas da staff. */
export function criarServicosDoPainel(bd, { um, agora, avisar, registrar }) {
  // ---------- álbum ----------
  /** Lê o álbum do banco e coloca em uso no bot inteiro. */
  async function recarregarAlbum() {
    const series = await bd.q('select * from album_series order by posicao, id');
    const figurinhas = await bd.q(`select id, serie, nome, raridade, acabamento, ativa, versao, imagem is not null as enviada
      from album_figurinhas order by posicao, id`);
    const pesos = (await um(bd.q, "select valor from configuracao where chave = 'raridades'"))?.valor ?? albumInicial().pesos;
    usarAlbum({ series, figurinhas, pesos });
  }

  /** Copia para o banco o que veio no código. Cada item entra uma vez só: se for apagado, não volta. */
  async function prepararAlbum() {
    await bd.tx(async (q) => {
      const vistos = new Set((await um(q, "select valor from configuracao where chave = 'album_semeado'"))?.valor ?? []);
      const { series, figurinhas } = albumInicial();
      for (const s of series.filter((x) => !vistos.has(`s:${x.id}`))) {
        await q('insert into album_series (id, nome, posicao) values ($1, $2, $3) on conflict do nothing', [s.id, s.nome, s.posicao]);
      }
      for (const f of figurinhas.filter((x) => !vistos.has(`f:${x.id}`))) {
        await q(`insert into album_figurinhas (id, serie, nome, raridade, acabamento, posicao)
          select $1, $2, $3, $4, $5, $6 where exists (select 1 from album_series where id = $2) on conflict do nothing`, [f.id, f.serie, f.nome, f.raridade, f.acabamento, f.posicao]);
      }
      const todos = [...new Set([...vistos, ...series.map((s) => `s:${s.id}`), ...figurinhas.map((f) => `f:${f.id}`)])];
      await guardar(q, 'album_semeado', todos);
    });
    await recarregarAlbum();
  }

  const guardar = (q, chave, valor) => q(`insert into configuracao (chave, valor) values ($1, $2::jsonb)
    on conflict (chave) do update set valor = $2::jsonb`, [chave, JSON.stringify(valor)]);

  function nomeValido(nome) {
    const n = limparTexto(nome, 32);
    if (!n) throw new ErroUsuario('Dê um nome.');
    return n;
  }
  const opcao = (valor, opcoes, oque) => {
    if (!Object.hasOwn(opcoes, String(valor))) throw new ErroUsuario(`Escolha ${oque}.`);
    return valor;
  };
  const novoId = (tipo) => `${tipo}_${randomBytes(6).toString('hex')}`;

  /** Muda o álbum dentro de uma transação, confere se ainda cabe no Discord e só então coloca em uso. */
  async function mudarAlbum(staff, acao, motivo, fn) {
    const r = await bd.tx(async (q) => {
      // Uma mudança por vez, para a conferência abaixo valer.
      await q("insert into configuracao (chave, valor) values ('trava_album', '1'::jsonb) on conflict (chave) do update set valor = '1'::jsonb");
      const feito = await fn(q);
      const { n } = await um(q, `select coalesce(sum(ceil(x.n::numeric / ${POR_PAGINA_DO_ALBUM})), 0)::int as n from (select count(*) as n from album_figurinhas group by serie) x`);
      if (n > MAX_PAGINAS) throw new ErroUsuario(`O álbum passaria de ${MAX_PAGINAS} páginas, que é o limite do menu do Discord. Apague algo antes.`);
      return feito;
    });
    await recarregarAlbum();
    await registrar(staff, acao, 'servidor', typeof motivo === 'function' ? motivo(r) : motivo);
    return r;
  }
  const achou = (linha, oque) => { if (!linha) throw new ErroUsuario(`${oque} não existe mais. Atualize a página.`); return linha; };

  async function verAlbum() {
    const donos = Object.fromEntries((await bd.q(`select id, count(*)::int as pessoas, sum(quantidade)::int as total from figurinhas group by id`)).map((l) => [l.id, l]));
    const figurinhas = await bd.q(`select id, serie, nome, raridade, acabamento, ativa, versao from album_figurinhas order by posicao, id`);
    return {
      series: (await bd.q('select id, nome, ativa from album_series order by posicao, id')).map((s) => ({
        ...s, figurinhas: figurinhas.filter((f) => f.serie === s.id).map((f) => ({ ...f, pessoas: donos[f.id]?.pessoas ?? 0, copias: donos[f.id]?.total ?? 0 })),
      })),
      raridades: Object.fromEntries(Object.entries(RARIDADES).map(([id, r]) => [id, { nome: r.nome, peso: r.peso, cor: r.cor }])),
      acabamentos: ACABAMENTOS,
    };
  }

  const criarSerie = (staff, nome) => mudarAlbum(staff, 'criou série do álbum', nomeValido(nome), async (q) => {
    const id = novoId('s');
    await q('insert into album_series (id, nome, posicao) select $1, $2, coalesce(max(posicao), 0) + 1 from album_series', [id, nomeValido(nome)]);
    return { id };
  });

  const editarSerie = (staff, id, { nome, ativa }) => mudarAlbum(staff, 'editou série do álbum', (r) => r.nome, async (q) => achou(await um(q,
    'update album_series set nome = coalesce($2, nome), ativa = coalesce($3, ativa) where id = $1 returning id, nome',
    [id, nome === undefined ? null : nomeValido(nome), typeof ativa === 'boolean' ? ativa : null]), 'Essa série'));

  /** Troca de lugar com a vizinha. direcao: -1 sobe, 1 desce. */
  const mover = (tabela, filtro) => async (staff, id, direcao) => mudarAlbum(staff, tabela === 'album_series' ? 'reordenou o álbum' : 'reordenou figurinhas', (r) => r.nome, async (q) => {
    const eu = achou(await um(q, `select * from ${tabela} where id = $1`, [id]), 'Esse item');
    const lista = await q(`select id from ${tabela} ${filtro ? 'where serie = $1' : ''} order by posicao, id`, filtro ? [eu.serie] : []);
    const ids = lista.map((l) => l.id);
    const i = ids.indexOf(id);
    const j = i + (direcao < 0 ? -1 : 1);
    if (ids[j]) [ids[i], ids[j]] = [ids[j], ids[i]];
    for (const [pos, x] of ids.entries()) await q(`update ${tabela} set posicao = $2 where id = $1`, [x, pos]);
    return eu;
  });
  const moverSerie = mover('album_series', false);
  const moverFigurinha = mover('album_figurinhas', true);

  const apagarSerie = (staff, id) => mudarAlbum(staff, 'apagou série do álbum', (r) => r.nome, async (q) => {
    if (await um(q, 'select 1 from album_figurinhas where serie = $1 limit 1', [id])) throw new ErroUsuario('Tire as figurinhas dessa série antes de apagar.');
    return achou(await um(q, 'delete from album_series where id = $1 returning nome', [id]), 'Essa série');
  });

  const criarFigurinha = (staff, { serie, nome, raridade, acabamento, imagem }) => {
    const dados = [nomeValido(nome), opcao(raridade, RARIDADES, 'uma raridade'), opcao(acabamento, ACABAMENTOS, 'um acabamento')];
    if (!imagem) throw new ErroUsuario('Envie a imagem da figurinha.');
    return mudarAlbum(staff, 'criou figurinha', dados[0], async (q) => {
      achou(await um(q, 'select 1 from album_series where id = $1', [serie]), 'Essa série');
      const id = novoId('f');
      await q(`insert into album_figurinhas (id, serie, nome, raridade, acabamento, imagem, posicao)
        select $1, $2, $3, $4, $5, $6, coalesce(max(posicao), 0) + 1 from album_figurinhas where serie = $2`, [id, serie, ...dados, imagem]);
      return { id };
    });
  };

  const editarFigurinha = (staff, id, { serie, nome, raridade, acabamento, ativa, imagem }) => mudarAlbum(staff, 'editou figurinha', (r) => r.nome, async (q) => {
    if (serie !== undefined) achou(await um(q, 'select 1 from album_series where id = $1', [serie]), 'Essa série');
    return achou(await um(q, `update album_figurinhas set serie = coalesce($2, serie), nome = coalesce($3, nome), raridade = coalesce($4, raridade),
        acabamento = coalesce($5, acabamento), ativa = coalesce($6, ativa), imagem = coalesce($7::bytea, imagem), versao = versao + 1
      where id = $1 returning id, nome`, [
      id, serie ?? null, nome === undefined ? null : nomeValido(nome), raridade === undefined ? null : opcao(raridade, RARIDADES, 'uma raridade'),
      acabamento === undefined ? null : opcao(acabamento, ACABAMENTOS, 'um acabamento'), typeof ativa === 'boolean' ? ativa : null, imagem ?? null,
    ]), 'Essa figurinha');
  });

  /** Tira do álbum e da coleção de todo mundo. `confirmacao` precisa ser o nome da figurinha. */
  const apagarFigurinha = (staff, id, confirmacao) => mudarAlbum(staff, 'apagou figurinha', (r) => `${r.nome} (${r.pessoas} pessoa(s) tinham)`, async (q) => {
    const f = achou(await um(q, 'select nome from album_figurinhas where id = $1', [id]), 'Essa figurinha');
    if (limparTexto(confirmacao, 32) !== f.nome) throw new ErroUsuario('Escreva o nome exato da figurinha para apagar.');
    const pessoas = (await q('delete from figurinhas where id = $1 returning 1', [id])).length;
    await q('delete from album_figurinhas where id = $1', [id]);
    return { nome: f.nome, pessoas };
  });

  const lerArte = async (id) => {
    const l = await um(bd.q, 'select imagem from album_figurinhas where id = $1', [id]);
    return l?.imagem ? Buffer.from(l.imagem) : null;
  };

  async function mudarChances(staff, pesos) {
    const v = Object.keys(RARIDADES).map((r) => pesos?.[r]);
    if (v.some((n) => !Number.isInteger(n) || n < 0 || n > 100) || v.reduce((a, b) => a + b, 0) !== 100) throw new ErroUsuario('As chances precisam ser números inteiros que somam 100.');
    const novo = Object.fromEntries(Object.keys(RARIDADES).map((r, i) => [r, v[i]]));
    await guardar(bd.q, 'raridades', novo);
    await recarregarAlbum();
    await registrar(staff, 'mudou as chances do álbum', 'servidor', Object.entries(novo).map(([r, n]) => `${RARIDADES[r].nome} ${n}%`).join(', '));
  }

  // ---------- listas ----------
  const resumo = async () => um(bd.q, `select
    (select count(*)::int from membros where saiu_em is null) as membros,
    (select count(*)::int from perfis p join membros m on m.id = p.membro where p.publicado is not null and m.saiu_em is null) as perfis,
    (select count(*)::int from recados) as recados,
    (select coalesce(sum(quantidade), 0)::int from figurinhas) as figurinhas,
    (select count(*)::int from imagens where status = 'pendente' and avisada) as imagens,
    (select count(*)::int from denuncias where status = 'aberta') as denuncias`);

  /** Só entram na fila as imagens que a pessoa já publicou no perfil. */
  const imagensPendentes = () => bd.q(`select i.id, i.dono, m.nome, i.criado_em from imagens i join membros m on m.id = i.dono
    where i.status = 'pendente' and i.avisada order by i.criado_em limit 50`);
  const verImagem = async (id) => {
    const l = await um(bd.q, 'select dados from imagens where id = $1 and avisada', [id]);
    return l && Buffer.from(l.dados);
  };
  const denunciasAbertas = () => bd.q(`select d.id, d.tipo, d.acusado, a.nome as acusado_nome, d.denunciante, b.nome as denunciante_nome, d.motivo, d.conteudo, d.criado_em
    from denuncias d left join membros a on a.id = d.acusado left join membros b on b.id = d.denunciante where d.status = 'aberta' order by d.id limit 50`);
  const suspensos = () => bd.q(`select s.membro, m.nome, s.ate, s.motivo, s.criado_em from suspensoes s left join membros m on m.id = s.membro
    where s.ate is null or s.ate > $1 order by s.criado_em desc limit 100`, [agora()]);

  const buscarMembros = (texto) => {
    const t = limparTexto(texto, 40).replace(/[\\%_]/g, '\\$&');
    return bd.q(`select m.id, m.nome, m.avatar_url, m.visitas_total as visitas, m.pacotes, c.nome as clube,
        (select count(*)::int from figurinhas where membro = m.id) as figurinhas, (select count(*)::int from conquistas where membro = m.id) as conquistas,
        exists (select 1 from suspensoes s where s.membro = m.id and (s.ate is null or s.ate > $2)) as suspenso
      from membros m left join clube_membros x on x.membro = m.id left join clubes c on c.id = x.clube
      where m.saiu_em is null and ($1 = '' or m.nome ilike '%' || $1 || '%' or m.id = $1) order by lower(m.nome) limit 40`, [t, agora()]);
  };

  async function darPacotes(staff, id, quantos) {
    if (!Number.isInteger(quantos) || quantos < 1 || quantos > 20) throw new ErroUsuario('Dê de 1 a 20 pacotes por vez.');
    const m = await um(bd.q, 'update membros set pacotes = pacotes + $2 where id = $1 and saiu_em is null returning nome', [id, quantos]);
    achou(m, 'Essa pessoa');
    await avisar(bd.q, id, `Você ganhou ${quantos === 1 ? 'um pacote' : `${quantos} pacotes`} de figurinhas da staff!`);
    await registrar(staff, `deu ${quantos} pacote(s)`, id, 'Pelo painel');
  }

  const registroCompleto = () => bd.q(`select r.id, r.acao, r.motivo, r.criado_em, coalesce(s.nome, r.staff) as staff, case when r.alvo = 'servidor' then null else coalesce(m.nome, r.alvo) end as alvo
    from registro_staff r left join membros s on s.id = r.staff left join membros m on m.id = r.alvo order by r.id desc limit 100`);

  return {
    prepararAlbum, recarregarAlbum, verAlbum, criarSerie, editarSerie, moverSerie, apagarSerie, criarFigurinha, editarFigurinha, moverFigurinha, apagarFigurinha, lerArte, mudarChances,
    resumo, imagensPendentes, verImagem, denunciasAbertas, suspensos, buscarMembros, darPacotes, registroCompleto,
  };
}
