import * as m from '../missoes.js';

/** Progresso e prêmios das missões. O prêmio cai sozinho: não há o que resgatar nem perder. */
export function criarServicosDasMissoes(bd, { um, membro, somar, avisar, hoje, agora }) {
  const novidades = new Map(); // id -> prêmios ainda não mostrados na tela
  const contarNovidade = (id, n) => novidades.set(id, [...(novidades.get(id) ?? []), n].slice(-10));
  const periodos = () => { const dia = hoje(); return { dia, d: `d:${dia}`, s: `s:${m.segundaDe(dia)}` }; };

  /** A meta é decidida na primeira vez da semana e não muda mais. */
  async function comunidade(dia) {
    const semana = m.segundaDe(dia);
    const ler = () => um(bd.q, 'select * from missoes_comunidade where semana = $1', [semana]);
    const achada = await ler();
    if (achada) return achada;
    const c = m.comunitariaDe(dia);
    const { n } = await um(bd.q, 'select count(distinct membro)::int as n from missoes_progresso where periodo = $1', [`s:${m.somarDias(semana, -7)}`]);
    await bd.q('insert into missoes_comunidade (semana, metrica, meta) values ($1, $2, $3) on conflict do nothing', [semana, c.metrica, m.metaDaComunidade(c, n)]);
    return ler();
  }
  const pagar = async (q, id, periodo, missao, premio) => {
    const novo = await q('insert into missoes_premios (membro, periodo, missao, ganho_em) values ($1, $2, $3, $4) on conflict do nothing returning 1', [id, periodo, missao, agora()]);
    if (novo.length) await somar(q, id, premio);
    return Boolean(novo.length);
  };
  const lerProgresso = async (q, id, periodo) => Object.fromEntries((await q('select metrica, valor from missoes_progresso where membro = $1 and periodo = $2', [id, periodo])).map((l) => [l.metrica, l.valor]));
  const lerPremios = async (q, id, periodo) => new Set((await q('select missao from missoes_premios where membro = $1 and periodo = $2', [id, periodo])).map((l) => l.missao));

  /** Paga o que ficou pronto no período. Devolve { novas, fechou }. */
  async function conferir(q, id, periodo, lista, gemas) {
    const feito = await lerProgresso(q, id, periodo);
    const ganhos = await lerPremios(q, id, periodo);
    const novas = [];
    for (const x of lista) {
      if (ganhos.has(x.metrica) || (feito[x.metrica] ?? 0) < x.alvo) continue;
      if (await pagar(q, id, periodo, x.metrica, { moedas: x.moedas })) novas.push({ texto: x.texto, moedas: x.moedas });
      ganhos.add(x.metrica);
    }
    const fechou = lista.every((x) => ganhos.has(x.metrica)) && !ganhos.has('todas') && await pagar(q, id, periodo, 'todas', { gemas });
    return { novas, fechou };
  }

  /** feitos: { metrica: quantidade }. Só guarda o que alguma missão de agora usa. */
  async function contarMissoes(id, feitos) {
    const { dia, d, s } = periodos();
    const [diarias, semanais, com] = [m.diariasDe(dia), m.semanaisDe(dia), await comunidade(dia)];
    const usa = (lista, metrica) => lista.some((x) => x.metrica === metrica);
    const passos = Object.entries(feitos).filter(([metrica, n]) => n > 0 && (usa(diarias, metrica) || usa(semanais, metrica) || com.metrica === metrica));
    if (!passos.length) return;
    const somarProgresso = (q, periodo, metrica, n) => q(`insert into missoes_progresso (membro, periodo, metrica, valor) values ($1, $2, $3, $4)
      on conflict (membro, periodo, metrica) do update set valor = missoes_progresso.valor + $4`, [id, periodo, metrica, n]);

    const premios = await bd.tx(async (q) => {
      // Uma contagem por vez por pessoa: duas missões que terminam juntas ainda fecham o dia.
      await q('insert into carteiras (membro) values ($1) on conflict do nothing', [id]);
      await q('select 1 from carteiras where membro = $1 for update', [id]);
      const semXp = Boolean(await um(q, 'select 1 from sem_xp where membro = $1', [id]));
      const lista = [];
      for (const [metrica, n] of passos) {
        if (semXp && (metrica === 'mensagens' || metrica === 'call')) continue;
        if (usa(diarias, metrica)) await somarProgresso(q, d, metrica, n);
        if (usa(semanais, metrica) || com.metrica === metrica) await somarProgresso(q, s, metrica, n);
      }
      const doDia = await conferir(q, id, d, diarias, m.GEMAS.diarias);
      lista.push(...doDia.novas);
      if (doDia.fechou) {
        lista.push({ texto: 'Todas as missões do dia', gemas: m.GEMAS.diarias });
        if (usa(semanais, 'diarias')) await somarProgresso(q, s, 'diarias', 1);
      }
      const daSemana = await conferir(q, id, s, semanais, m.GEMAS.semanais);
      lista.push(...daSemana.novas);
      if (daSemana.fechou) {
        lista.push({ texto: 'Todas as missões da semana', gemas: m.GEMAS.semanais });
        await avisar(q, id, `Você cumpriu todas as missões da semana e ganhou ${m.GEMAS.semanais} gemas!`);
      }
      return lista;
    });
    premios.forEach((p) => contarNovidade(id, p));
    if (passos.some(([metrica]) => metrica === com.metrica)) await conferirComunidade(com, s);
  }

  const totalDa = (q, com, s) => um(q, `select coalesce(sum(least(p.valor, $3::int)), 0)::int as total, count(*)::int as pessoas
    from missoes_progresso p join membros x on x.id = p.membro where p.periodo = $1 and p.metrica = $2 and x.saiu_em is null`, [s, com.metrica, m.tetoPorPessoa(com.meta)]);

  /** Quem chega ao mínimo depois de a meta ser batida, na mesma semana, também ganha. */
  async function conferirComunidade(com, s) {
    if (!com.cumprida_em && (await totalDa(bd.q, com, s)).total < com.meta) return;
    const { ajuda } = m.comunitariaPor(com.metrica);
    const premio = { moedas: m.COMUNIDADE.moedas, gemas: m.COMUNIDADE.gemas };
    const pagos = await bd.tx(async (q) => {
      // Trava a linha: a meta é batida uma vez só.
      await q('update missoes_comunidade set cumprida_em = coalesce(cumprida_em, $2) where semana = $1', [com.semana, agora()]);
      const falta = await q(`select p.membro from missoes_progresso p join membros x on x.id = p.membro where p.periodo = $1 and p.metrica = $2 and p.valor >= $3 and x.saiu_em is null
        and not exists (select 1 from missoes_premios g where g.membro = p.membro and g.periodo = p.periodo and g.missao = 'comunidade') order by p.membro`, [s, com.metrica, ajuda]);
      const lista = [];
      for (const { membro: id } of falta) {
        if (!await pagar(q, id, s, 'comunidade', premio)) continue;
        await avisar(q, id, `A comunidade cumpriu a missão da semana! Você ajudou e ganhou ${premio.moedas} moedas e ${premio.gemas} gema.`);
        lista.push(id);
      }
      return lista;
    });
    pagos.forEach((id) => contarNovidade(id, { texto: 'Missão da comunidade', ...premio }));
  }

  async function verMissoes(id) {
    await membro(id);
    const { dia, d, s } = periodos();
    const com = await comunidade(dia);
    const c = m.comunitariaPor(com.metrica);
    const doPeriodo = async (periodo, lista, gemas) => {
      const [feito, ganhos] = [await lerProgresso(bd.q, id, periodo), await lerPremios(bd.q, id, periodo)];
      return {
        gemas, fechou: ganhos.has('todas'),
        lista: lista.map((x) => ({ ...x, feita: ganhos.has(x.metrica), valor: ganhos.has(x.metrica) ? x.alvo : Math.min(x.alvo, feito[x.metrica] ?? 0) })),
      };
    };
    const { total, pessoas } = await totalDa(bd.q, com, s);
    const minha = await um(bd.q, 'select valor from missoes_progresso where membro = $1 and periodo = $2 and metrica = $3', [id, s, com.metrica]);
    const carteira = (await um(bd.q, 'select moedas, gemas from carteiras where membro = $1', [id])) ?? { moedas: 0, gemas: 0 };
    // Brasília não tem horário de verão desde 2019.
    const meiaNoite = (x) => new Date(`${x}T00:00:00-03:00`);
    return {
      ...carteira,
      diarias: await doPeriodo(d, m.diariasDe(dia), m.GEMAS.diarias),
      semanais: await doPeriodo(s, m.semanaisDe(dia), m.GEMAS.semanais),
      comunidade: {
        texto: c.texto(com.meta), meta: com.meta, total: Math.min(com.meta, total), pessoas, ajuda: c.ajuda, minha: minha?.valor ?? 0, cumprida: Boolean(com.cumprida_em),
        recebeu: (await lerPremios(bd.q, id, s)).has('comunidade'), moedas: m.COMUNIDADE.moedas, gemas: m.COMUNIDADE.gemas,
      },
      semXp: Boolean(await um(bd.q, 'select 1 from sem_xp where membro = $1', [id])),
      viraDia: meiaNoite(m.somarDias(dia, 1)), viraSemana: meiaNoite(m.somarDias(m.segundaDe(dia), 7)),
    };
  }

  /** Prêmios que a pessoa ainda não viu na tela. Só enfeite: o prêmio já está na carteira. */
  function pegarNovidades(id) {
    const lista = novidades.get(id) ?? [];
    novidades.delete(id);
    return lista;
  }

  async function limparMissoes() {
    const velho = m.somarDias(hoje(), -30);
    for (const t of ['missoes_progresso', 'missoes_premios']) await bd.q(`delete from ${t} where substr(periodo, 3) < $1`, [velho]);
  }

  return { contarMissoes, verMissoes, pegarNovidades, limparMissoes };
}
