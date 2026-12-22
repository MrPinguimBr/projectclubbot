import { closeSync, mkdirSync, openSync, readFileSync, readdirSync, rmSync, writeSync } from 'node:fs';
import path from 'node:path';

const PASTA_MIGRACOES = new URL('./migracoes/', import.meta.url);

/**
 * Abre o banco e aplica as migrações.
 * { url } usa PostgreSQL; { pasta } usa o PGlite (embutido); { memoria: true } é para testes.
 * Devolve { q(sql, params) -> linhas, tx(fn), fechar() }.
 */
export async function abrirBanco(opcoes) {
  const bd = opcoes.url ? await abrirPostgres(opcoes.url) : await abrirPglite(opcoes);
  try {
    await migrar(bd);
  } catch (erro) {
    await bd.fechar();
    throw erro;
  }
  return bd;
}

async function abrirPostgres(url) {
  const { default: pg } = await import('pg');
  const pool = new pg.Pool({ connectionString: url, max: 5, connectionTimeoutMillis: 10_000 });
  // Sem isto, uma queda do banco com conexão ociosa derrubaria o bot.
  pool.on('error', (erro) => console.error('[banco] conexão perdida:', erro.message));
  return {
    q: async (sql, params) => (await pool.query(sql, params)).rows,
    async tx(fn) {
      const cliente = await pool.connect();
      try {
        await cliente.query('begin');
        const q = async (sql, params) => (await cliente.query(sql, params)).rows;
        const resultado = await fn(Object.assign(q, { exec: (sql) => cliente.query(sql) }));
        await cliente.query('commit');
        return resultado;
      } catch (erro) {
        await cliente.query('rollback').catch(() => {});
        throw erro;
      } finally {
        cliente.release();
      }
    },
    fechar: () => pool.end(),
  };
}

async function abrirPglite({ pasta, memoria }) {
  const { PGlite } = await import('@electric-sql/pglite');
  const soltar = memoria ? () => {} : travar(pasta);
  let lite;
  try {
    lite = await PGlite.create(memoria ? undefined : path.join(pasta, 'banco'));
  } catch (erro) {
    soltar();
    throw erro;
  }
  return {
    q: async (sql, params) => (await lite.query(sql, params)).rows,
    tx: (fn) =>
      lite.transaction((t) => {
        const q = async (sql, params) => (await t.query(sql, params)).rows;
        return fn(Object.assign(q, { exec: (sql) => t.exec(sql) }));
      }),
    async fechar() {
      await lite.close();
      soltar();
    },
  };
}

/** O banco embutido estraga se dois processos o abrirem juntos. */
function travar(pasta) {
  mkdirSync(pasta, { recursive: true });
  const arquivo = path.join(pasta, 'em-uso');
  for (let tentativa = 0; tentativa < 2; tentativa++) {
    try {
      const fd = openSync(arquivo, 'wx');
      writeSync(fd, String(process.pid));
      closeSync(fd);
      return () => rmSync(arquivo, { force: true });
    } catch (erro) {
      if (erro.code !== 'EEXIST') throw erro;
      const pid = Number(readFileSync(arquivo, 'utf8'));
      if (pid && pid !== process.pid && estaVivo(pid)) {
        throw new Error(`O banco em ${pasta} já está em uso (processo ${pid}). Pare o bot antes.`);
      }
      rmSync(arquivo, { force: true });
    }
  }
  throw new Error(`Não consegui reservar o banco em ${pasta}.`);
}

function estaVivo(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (erro) {
    return erro.code === 'EPERM';
  }
}

async function migrar(bd) {
  await bd.q('create table if not exists migracoes (nome text primary key)');
  const feitas = new Set((await bd.q('select nome from migracoes')).map((l) => l.nome));
  for (const nome of readdirSync(PASTA_MIGRACOES).filter((n) => n.endsWith('.sql')).sort()) {
    if (feitas.has(nome)) continue;
    await bd.tx(async (q) => {
      await q.exec(readFileSync(new URL(nome, PASTA_MIGRACOES), 'utf8'));
      await q('insert into migracoes (nome) values ($1)', [nome]);
    });
  }
}
