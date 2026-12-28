import { gunzipSync, gzipSync } from 'node:zlib';

// Ordem importa: quem é apontado vem antes de quem aponta.
const TABELAS = [
  'membros', 'perfis', 'imagens', 'recados', 'envios', 'depoimentos', 'top8', 'visitas',
  'bloqueios', 'clubes', 'clube_membros', 'conquistas', 'niveis', 'sem_xp', 'carteiras', 'compras', 'partidas', 'missoes_progresso', 'missoes_premios', 'missoes_comunidade', 'baus', 'figurinhas', 'album_series', 'album_figurinhas', 'avisos', 'denuncias', 'tickets', 'suspensoes', 'registro_staff', 'configuracao', 'jornais', 'jornal_imagens', 'arquivos',
];
const COM_NUMERO = ['clubes', 'recados', 'depoimentos', 'avisos', 'denuncias', 'tickets', 'registro_staff', 'jornais'];

export async function exportar(bd) {
  const copia = { versao: 1, criadoEm: new Date().toISOString(), migracoes: [], tabelas: {} };
  await bd.tx(async (q) => {
    await q('set transaction isolation level repeatable read');
    copia.migracoes = (await q('select nome from migracoes order by nome')).map((l) => l.nome);
    for (const t of TABELAS) {
      copia.tabelas[t] = (await q(`select row_to_json(x)::text as linha from ${t} x`)).map((l) => JSON.parse(l.linha));
    }
  });
  return gzipSync(JSON.stringify(copia));
}

/** Só restaura em um banco vazio, para nunca apagar dados por engano. */
export async function restaurar(bd, arquivo) {
  const copia = JSON.parse(gunzipSync(arquivo).toString('utf8'));
  if (copia.versao !== 1) throw new Error('Este arquivo não é um backup deste bot.');
  await bd.tx(async (q) => {
    const atuais = (await q('select nome from migracoes order by nome')).map((l) => l.nome);
    if (JSON.stringify(atuais) !== JSON.stringify(copia.migracoes)) {
      throw new Error('O backup é de outra versão do bot. Use a mesma versão do código para restaurar.');
    }
    for (const t of TABELAS) {
      if ((await q(`select 1 from ${t} limit 1`)).length) throw new Error('O banco de destino não está vazio.');
    }
    for (const t of TABELAS) {
      await q(`insert into ${t} select * from json_populate_recordset(null::${t}, $1::json)`, [
        JSON.stringify(copia.tabelas[t]),
      ]);
    }
    for (const t of COM_NUMERO) {
      await q(`select setval(pg_get_serial_sequence('${t}', 'id'), coalesce((select max(id) from ${t}), 0) + 1, false)`);
    }
  });
}
