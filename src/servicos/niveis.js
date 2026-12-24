// XP para sair do nível n: cresce devagar no começo e depois acelera.
const doNivel = (n) => 5 * n * n + 50 * n + 100;

/** Transforma o XP total em nível e no quanto falta para o próximo. */
export function lerNivel(xp) {
  let [nivel, resto] = [0, xp];
  while (resto >= doNivel(nivel)) resto -= doNivel(nivel++);
  return { nivel, noNivel: resto, precisa: doNivel(nivel) };
}

export function criarServicosDeNiveis(bd, { um, garantirMembro, pagarNiveis }) {
  /**
   * Soma o que cada pessoa fez desde a última vez. ganhos: [{ ficha, xp, mensagens, minutos }].
   * Devolve quem subiu de nível: [{ id, nivel, premio }]. O prêmio é null se aquele nível já foi pago antes.
   */
  async function somarXp(ganhos) {
    if (!ganhos.length) return [];
    const fora = new Set((await bd.q('select membro from sem_xp where membro = any($1::text[])', [ganhos.map((g) => g.ficha.id)])).map((l) => l.membro));
    const subiu = [];
    for (const { ficha, xp, mensagens, minutos } of ganhos) {
      if (fora.has(ficha.id)) continue;
      await garantirMembro(ficha);
      const l = await um(bd.q, `insert into niveis (membro, xp, mensagens, minutos) values ($1, $2, $3, $4)
        on conflict (membro) do update set xp = niveis.xp + $2, mensagens = niveis.mensagens + $3, minutos = niveis.minutos + $4 returning xp`, [ficha.id, xp, mensagens, minutos]);
      const { nivel } = lerNivel(l.xp);
      if (nivel > lerNivel(l.xp - xp).nivel) subiu.push({ id: ficha.id, nivel, premio: await pagarNiveis(ficha.id, nivel) });
    }
    return subiu;
  }

  async function verNivel(id) {
    const l = (await um(bd.q, 'select xp, mensagens, minutos from niveis where membro = $1', [id])) ?? { xp: 0, mensagens: 0, minutos: 0 };
    const { n } = await um(bd.q, 'select count(*)::int as n from niveis x join membros m on m.id = x.membro where m.saiu_em is null and x.xp > $1', [l.xp]);
    return { ...l, ...lerNivel(l.xp), posicao: l.xp ? n + 1 : null, ligado: !(await um(bd.q, 'select 1 from sem_xp where membro = $1', [id])) };
  }

  const ranking = async () => (await bd.q(`select m.id, m.nome, x.xp from niveis x join membros m on m.id = x.membro
    where m.saiu_em is null and x.xp > 0 order by x.xp desc, m.id limit 10`)).map((l) => ({ ...l, ...lerNivel(l.xp) }));

  /** Desligar também apaga o XP que a pessoa tinha. */
  const alternarXp = (id) => bd.tx(async (q) => {
    if ((await q('delete from sem_xp where membro = $1 returning 1', [id])).length) return true;
    await q('insert into sem_xp (membro) values ($1) on conflict do nothing', [id]);
    await q('delete from niveis where membro = $1', [id]);
    return false;
  });

  /** Map de id para nível, de quem tem XP. */
  const niveisDeTodos = async () => new Map((await bd.q('select membro, xp from niveis')).map((l) => [l.membro, lerNivel(l.xp).nivel]));

  return { niveisDeTodos, somarXp, verNivel, ranking, alternarXp };
}
