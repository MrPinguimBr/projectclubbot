import assert from 'node:assert/strict';
import test from 'node:test';
import { createCanvas } from '@napi-rs/canvas';
import { criarGaleria } from '../src/discord/galeria.js';
import { criarPainel } from '../src/painel/index.js';
import { ANA, BIA, STAFF, montar } from './apoio.js';

/** Quadrado vermelho sobre fundo branco. */
async function desenho() {
  const c = createCanvas(300, 200);
  const x = c.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, 300, 200);
  x.fillStyle = '#d22'; x.fillRect(100, 50, 100, 100);
  return c.encode('png');
}

async function abrir(t, extra = {}) {
  const base = await montar(t);
  const estado = { dono: STAFF, entra: STAFF, tempo: Date.now() };
  const pedidos = [];
  const buscar = async (url, o) => {
    pedidos.push([String(url), o]);
    return Response.json(String(url).endsWith('/token') ? { access_token: 'chave' } : { id: estado.entra, username: 'dono' });
  };
  let painel;
  const servidor = criarPainel({
    s: base.s, galeria: criarGaleria(base.s), url: 'http://localhost:3000', segredo: 'segredo', appId: () => '42', donoId: () => estado.dono, buscar, agora: () => estado.tempo, ...extra,
  });
  await new Promise((ok) => { painel = servidor.listen(0, '127.0.0.1', ok); });
  t.after(() => { painel.close(); painel.closeAllConnections(); });
  const raiz = `http://127.0.0.1:${painel.address().port}`;
  let cookie = '';
  const ir = (caminho, o = {}) => fetch(raiz + caminho, { redirect: 'manual', ...o, headers: { cookie, ...o.headers } });
  async function entrar() {
    const ida = await ir('/entrar');
    const destino = new URL(ida.headers.get('location'));
    const volta = await ir(`/voltar?code=abc&state=${destino.searchParams.get('state')}`, { headers: { cookie: ida.headers.getSetCookie()[0].split(';')[0] } });
    const c = volta.headers.getSetCookie().find((x) => x.startsWith('robbie='));
    if (c) cookie = c.split(';')[0];
    return { ida, destino, volta };
  }
  const api = async (metodo, caminho, corpo, headers = {}) => {
    const r = await ir(`/api/${caminho}`, { method: metodo, headers: { 'x-painel': '1', origin: 'http://localhost:3000', ...headers }, body: metodo === 'GET' ? undefined : Buffer.isBuffer(corpo) ? corpo : JSON.stringify(corpo ?? {}) });
    const tipo = r.headers.get('content-type');
    return { status: r.status, corpo: tipo?.includes('json') ? await r.json() : Buffer.from(await r.arrayBuffer()) };
  };
  return { ...base, estado, pedidos, ir, entrar, api };
}

test('só o dono entra, e a sessão cai quando ele deixa de ser dono', async (t) => {
  const p = await abrir(t);
  assert.equal((await p.api('GET', 'clubes')).status, 401);
  assert.match(await (await p.ir('/')).text(), /Entrar com o Discord/);

  p.estado.entra = ANA;
  const { destino, volta } = await p.entrar();
  assert.equal(destino.searchParams.get('scope'), 'identify');
  assert.equal(destino.searchParams.get('redirect_uri'), 'http://localhost:3000/voltar');
  assert.equal(volta.status, 403);
  assert.equal((await p.api('GET', 'clubes')).status, 401);

  p.estado.entra = STAFF;
  const ok = (await p.entrar()).volta;
  assert.equal(ok.status, 302);
  assert.match(ok.headers.getSetCookie()[0], /HttpOnly; SameSite=Lax/);
  assert.equal((await p.api('GET', 'clubes')).status, 200);
  p.estado.dono = ANA;
  assert.equal((await p.api('GET', 'clubes')).status, 401);
  p.estado.dono = STAFF;
  p.estado.tempo += 13 * 3_600_000;
  assert.equal((await p.api('GET', 'clubes')).status, 401, 'a sessão vence');
});

test('sem o Discord ainda ligado ou sem configuração, ninguém entra', async (t) => {
  const p = await abrir(t, { donoId: () => null, segredo: null });
  assert.match(await (await p.ir('/')).text(), /DISCORD_CLIENT_SECRET/);
  assert.equal((await p.ir('/entrar')).status, 200);
  assert.equal((await p.ir('/voltar?code=a&state=b')).status, 404);
});

test('recusa volta forjada, pedido de outro site e excesso', async (t) => {
  const p = await abrir(t);
  assert.match(await (await p.ir('/voltar?code=abc&state=inventado')).text(), /venceu/);
  assert.equal(p.pedidos.length, 0, 'nem fala com o Discord');
  await p.entrar();
  assert.equal((await p.api('POST', 'clubes', { nome: 'X' }, { origin: 'https://mau.example' })).status, 403);
  assert.equal((await p.api('POST', 'clubes', { nome: 'X' }, { 'x-painel': '' })).status, 403);
  assert.equal((await p.api('POST', 'clubes', { nome: 'a'.repeat(70_000) })).status, 413);
  let r;
  for (let i = 0; i < 260; i++) r = await p.ir('/', { headers: { cookie: '' } });
  assert.equal(r.status, 429);
  assert.equal((await p.api('GET', 'clubes')).status, 200, 'o dono continua entrando');
});

test('recusa imagem que estouraria a memória', async (t) => {
  const p = await abrir(t);
  await p.entrar();
  const r = await p.api('POST', 'arte/foto', await createCanvas(2100, 2000).encode('png'));
  assert.equal(r.status, 400);
  assert.match(r.corpo.erro, /4 megapixels/);
});

test('clubes, moderação e membros pelo painel', async (t) => {
  const p = await abrir(t);
  await p.entrar();
  const foto = (await p.api('POST', 'arte/foto', await desenho())).corpo.arte;
  assert.equal((await p.api('POST', 'clubes', { nome: 'Sem foto' })).status, 400);
  assert.equal((await p.api('POST', 'clubes', { nome: 'Trocado', foto, etiqueta: foto })).status, 400, 'foto não vira etiqueta');
  const { id } = (await p.api('POST', 'clubes', { nome: 'Pinguins', foto })).corpo;
  assert.equal((await p.api('GET', `clubes/${id}/foto`)).status, 200);
  assert.equal((await p.api('PATCH', `clubes/${id}`, { nome: 'Pinguins FC' })).status, 200);
  assert.equal((await p.api('GET', 'clubes')).corpo[0].nome, 'Pinguins FC');
  assert.equal((await p.api('DELETE', `clubes/${id}`)).status, 200);

  await p.bd.q("insert into imagens (id, dono, dados, status, avisada, criado_em) values ('00000000-0000-4000-8000-000000000001', $1, 'a', 'pendente', true, now()), ('00000000-0000-4000-8000-000000000002', $1, 'b', 'pendente', false, now())", [ANA]);
  const m = (await p.api('GET', 'moderacao')).corpo;
  assert.equal(m.imagens.length, 1, 'rascunho que a pessoa não publicou não aparece');
  assert.equal((await p.api('GET', 'imagens/00000000-0000-4000-8000-000000000002')).status, 404);
  assert.equal((await p.api('POST', `imagens/${m.imagens[0].id}/aprovar`)).status, 200);
  assert.equal((await p.api('PUT', 'palavras', { texto: 'feio\nchato' })).status, 200);
  assert.deepEqual(await p.s.palavras(), ['feio', 'chato']);

  assert.deepEqual((await p.api('GET', 'membros?busca=bi')).corpo.map((x) => x.nome), ['Bia']);
  assert.deepEqual((await p.api('GET', 'membros?busca=%25')).corpo, [], '% é texto, não curinga');
  assert.equal((await p.api('POST', `membros/${BIA}/carteira`, { moedas: 50, gemas: 2 })).status, 200);
  assert.equal((await p.api('POST', `membros/${BIA}/carteira`, { moedas: -80 })).status, 200);
  const { moedas, gemas } = (await p.api('GET', 'membros?busca=Bia')).corpo[0];
  assert.deepEqual([moedas, gemas], [0, 2], 'não fica negativo');
  for (const d of [{}, { moedas: 1.5 }, { moedas: '5' }, { gemas: 1e6 }]) assert.equal((await p.api('POST', `membros/${BIA}/carteira`, d)).status, 400);
  assert.equal((await p.api('POST', `membros/${BIA}/suspender`, { dias: 7, motivo: 'teste' })).status, 200);
  assert.equal((await p.api('GET', 'membros?busca=Bia')).corpo[0].suspenso, true);
  assert.equal((await p.api('POST', `membros/${BIA}/liberar`, { motivo: 'ok' })).status, 200);
  assert.equal((await p.api('POST', `membros/${BIA}/limpar`)).status, 200);
});
