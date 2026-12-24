import { abrirBanco } from '../src/banco/index.js';
import { criarServicos } from '../src/servicos/index.js';

export const ANA = '100000000000000001', BIA = '100000000000000002', CAIO = '100000000000000003', STAFF = '100000000000000009';
export const DIA = 86_400_000;

/** Banco novo em memória (ou o PostgreSQL de TESTE_DATABASE_URL), com relógio controlado. */
export async function montar(t, { sortear } = {}) {
  const url = process.env.TESTE_DATABASE_URL;
  if (url) {
    const limpar = await abrirBanco({ url });
    await limpar.tx((q) => q.exec('drop schema public cascade; create schema public;'));
    await limpar.fechar();
  }
  const bd = await abrirBanco(url ? { url } : { memoria: true });
  t.after(() => bd.fechar());
  const relogio = { agora: new Date('2026-12-22T15:00:00Z'), passar(ms) { this.agora = new Date(this.agora.getTime() + ms); } };
  const s = criarServicos(bd, { agora: () => relogio.agora, sortear });
  const antigo = new Date('2025-01-01T00:00:00Z');
  for (const [id, nome] of [[ANA, 'Ana'], [BIA, 'Bia'], [CAIO, 'Caio']]) await s.garantirMembro({ id, nome, entrouEm: antigo });
  return { bd, s, relogio };
}
