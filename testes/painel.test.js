import assert from 'node:assert/strict';
import test from 'node:test';
import { createCanvas } from '@napi-rs/canvas';
import { criarGaleria } from '../src/discord/galeria.js';
import { prepararArte } from '../src/imagens/arte.js';
import { criarPainel } from '../src/painel/index.js';
import { definirLeitorDeArte } from '../src/render/adesivo.js';
import { FIGURINHAS, SERIES, albumInicial, usarAlbum } from '../src/render/catalogo.js';
import { criarServicos } from '../src/servicos/index.js';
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
  t.after(() => usarAlbum(albumInicial()));
  await base.s.prepararAlbum();
  definirLeitorDeArte(base.s.lerArte);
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
  assert.equal((await p.api('GET', 'album')).status, 401);
  assert.match(await (await p.ir('/')).text(), /Entrar com o Discord/);

  p.estado.entra = ANA;
  const { destino, volta } = await p.entrar();
  assert.equal(destino.searchParams.get('scope'), 'identify');
  assert.equal(destino.searchParams.get('redirect_uri'), 'http://localhost:3000/voltar');
  assert.equal(volta.status, 403);
  assert.equal((await p.api('GET', 'album')).status, 401);

  p.estado.entra = STAFF;
  const ok = (await p.entrar()).volta;
  assert.equal(ok.status, 302);
  assert.match(ok.headers.getSetCookie()[0], /HttpOnly; SameSite=Lax/);
  assert.equal((await p.api('GET', 'album')).status, 200);
  p.estado.dono = ANA;
  assert.equal((await p.api('GET', 'album')).status, 401);
  p.estado.dono = STAFF;
  p.estado.tempo += 13 * 3_600_000;
  assert.equal((await p.api('GET', 'album')).status, 401, 'a sessão vence');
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
  assert.equal((await p.api('POST', 'series', { nome: 'X' }, { origin: 'https://mau.example' })).status, 403);
  assert.equal((await p.api('POST', 'series', { nome: 'X' }, { 'x-painel': '' })).status, 403);
  assert.equal((await p.api('POST', 'series', { nome: 'a'.repeat(70_000) })).status, 413);
  let r;
  for (let i = 0; i < 260; i++) r = await p.ir('/', { headers: { cookie: '' } });
  assert.equal(r.status, 429);
  assert.equal((await p.api('GET', 'album')).status, 200, 'o dono continua entrando');
});

test('recusa imagem que estouraria a memória', async (t) => {
  const p = await abrir(t);
  await p.entrar();
  const r = await p.api('POST', 'arte/figurinha', await createCanvas(2100, 2000).encode('png'));
  assert.equal(r.status, 400);
  assert.match(r.corpo.erro, /4 megapixels/);
});

test('cria, edita, aposenta e apaga figurinha pelo painel', async (t) => {
  const p = await abrir(t);
  await p.entrar();
  const serie = (await p.api('POST', 'series', { nome: 'Minha série' })).corpo.id;
  const { arte, fundo } = (await p.api('POST', 'arte/figurinha?tolerancia=30&pronto=0', await desenho())).corpo;
  assert.equal(fundo, true, 'percebeu o fundo branco');
  const previa = await p.api('GET', `arte/${arte}?acabamento=ouro`);
  assert.equal(previa.corpo.toString('latin1', 1, 4), 'PNG');

  const { id } = (await p.api('POST', 'figurinhas', { serie, nome: 'Bloco', raridade: 'rara', acabamento: 'glitter', arte })).corpo;
  assert.equal(FIGURINHAS[id].nome, 'Bloco', 'vale sem reiniciar');
  assert.equal(SERIES[serie].itens.length, 1);
  const antes = (await p.api('GET', `figurinhas/${id}/imagem`)).corpo;
  assert.equal((await p.api('PATCH', `figurinhas/${id}`, { nome: 'Blocão', acabamento: 'neon' })).status, 200);
  assert.notDeepEqual((await p.api('GET', `figurinhas/${id}/imagem`)).corpo, antes);

  await p.bd.q('insert into figurinhas (membro, id, quantidade, primeira_em) values ($1, $2, 3, now())', [ANA, id]);
  assert.equal((await p.api('PATCH', `figurinhas/${id}`, { ativa: false })).status, 200);
  assert.equal((await p.bd.q('select 1 from figurinhas where id = $1', [id])).length, 1, 'quem tem mantém');
  const vista = (await p.api('GET', 'album')).corpo.series.find((x) => x.id === serie).figurinhas[0];
  assert.deepEqual([vista.pessoas, vista.copias, vista.ativa], [1, 3, false]);

  assert.equal((await p.api('DELETE', `series/${serie}`)).status, 400, 'série com figurinha não apaga');
  assert.equal((await p.api('DELETE', `figurinhas/${id}`, { confirmacao: 'outro' })).status, 400);
  assert.equal((await p.api('DELETE', `figurinhas/${id}`, { confirmacao: 'Blocão' })).status, 200);
  assert.equal(FIGURINHAS[id], undefined);
  assert.equal((await p.bd.q('select 1 from figurinhas where id = $1', [id])).length, 0);
  assert.equal((await p.api('DELETE', `series/${serie}`)).status, 200);
  assert.ok((await p.api('GET', 'registro')).corpo.some((l) => l.acao === 'apagou figurinha'));
});

test('o que foi apagado ou mudado continua assim depois de reiniciar', async (t) => {
  const p = await abrir(t);
  const [a, b] = Object.keys(FIGURINHAS);
  const total = Object.keys(FIGURINHAS).length;
  await p.s.apagarFigurinha(STAFF, a, FIGURINHAS[a].nome);
  await p.s.editarFigurinha(STAFF, b, { nome: 'Outro nome' });
  await p.s.mudarChances(STAFF, { comum: 50, rara: 30, lendaria: 20 });
  usarAlbum(albumInicial());
  await criarServicos(p.bd).prepararAlbum();
  assert.equal(FIGURINHAS[a], undefined);
  assert.equal(FIGURINHAS[b].nome, 'Outro nome');
  assert.equal(Object.keys(FIGURINHAS).length, total - 1);
  assert.equal((await p.s.verAlbum()).raridades.lendaria.peso, 20);
  await assert.rejects(p.s.mudarChances(STAFF, { comum: 50, rara: 30, lendaria: 30 }), /somam 100/);
});

test('uma mudança recusada não deixa nada pela metade', async (t) => {
  const p = await abrir(t);
  await assert.rejects(async () => { for (let i = 0; i < 30; i++) { const { id } = await p.s.criarSerie(STAFF, `S${i}`); await p.s.criarFigurinha(STAFF, { serie: id, nome: 'x', raridade: 'comum', acabamento: 'liso', imagem: Buffer.from('x') }); } }, /25 páginas/);
  const noBanco = (await p.bd.q('select count(*)::int as n from album_figurinhas'))[0].n;
  assert.equal(noBanco, Object.keys(FIGURINHAS).length);
});

test('reordenar séries e figurinhas', async (t) => {
  const p = await abrir(t);
  const [a, b] = Object.keys(SERIES);
  await p.s.moverSerie(STAFF, b, -1);
  assert.deepEqual(Object.keys(SERIES).slice(0, 2), [b, a]);
  const [x, y] = SERIES[a].itens.map((f) => f.id);
  await p.s.moverFigurinha(STAFF, x, 1);
  assert.deepEqual(SERIES[a].itens.slice(0, 2).map((f) => f.id), [y, x]);
  await p.s.moverSerie(STAFF, b, -1); // já é a primeira
  assert.equal(Object.keys(SERIES)[0], b);
});

test('clubes, moderação e membros pelo painel', async (t) => {
  const p = await abrir(t);
  await p.entrar();
  const foto = (await p.api('POST', 'arte/foto', await desenho())).corpo.arte;
  assert.equal((await p.api('POST', 'clubes', { nome: 'Sem foto' })).status, 400);
  assert.equal((await p.api('POST', 'figurinhas', { serie: Object.keys(SERIES)[0], nome: 'x', raridade: 'comum', acabamento: 'liso', arte: foto })).status, 400, 'foto de clube não vira figurinha');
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
  const antes = (await p.api('GET', 'membros?busca=Bia')).corpo[0].pacotes;
  await p.api('POST', `membros/${BIA}/pacotes`, { quantos: 3 });
  assert.equal((await p.api('GET', 'membros?busca=Bia')).corpo[0].pacotes, antes + 3);
  assert.equal((await p.api('POST', `membros/${BIA}/pacotes`, { quantos: 999 })).status, 400);
  assert.equal((await p.api('POST', `membros/${BIA}/suspender`, { dias: 7, motivo: 'teste' })).status, 200);
  assert.equal((await p.api('GET', 'membros?busca=Bia')).corpo[0].suspenso, true);
  assert.equal((await p.api('POST', `membros/${BIA}/liberar`, { motivo: 'ok' })).status, 200);
  assert.equal((await p.api('POST', `membros/${BIA}/limpar`)).status, 200);
});

test('prepara a arte: tira o fundo, centraliza e recusa o que não serve', async () => {
  const a = await prepararArte(await desenho());
  const d = a.folha.getContext('2d').getImageData(0, 0, 256, 256).data;
  assert.equal(d[3], 0, 'canto vazio');
  assert.equal(d[(128 * 256 + 128) * 4 + 3], 255, 'meio cheio');
  assert.equal(d[(30 * 256 + 128) * 4 + 3], 255, 'cresceu até a área útil');
  assert.equal((await prepararArte(await desenho(), { fundo: false })).fundo, false);
  const branco = createCanvas(50, 50); const x = branco.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 50, 50);
  await assert.rejects(prepararArte(await branco.encode('png')), /Não sobrou nada/);
  await assert.rejects(prepararArte(Buffer.from('<svg/>')), /PNG, JPG ou WebP/);
});
