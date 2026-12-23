// Painel web do dono. Roda no mesmo processo do bot e usa as mesmas regras.
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { readFileSync } from 'node:fs';
import http from 'node:http';
import { createRequire } from 'node:module';
import path from 'node:path';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { ErroUsuario } from '../erros.js';
import { prepararArte } from '../imagens/arte.js';
import { MAX_BYTES, conferirImagem, prepararImagem } from '../imagens/index.js';
import { Recentes } from '../recentes.js';
import { adesivo, arteDa, montarAdesivo, prepararArtes } from '../render/adesivo.js';
import { ACABAMENTOS, FIGURINHAS } from '../render/catalogo.js';

const HORA = 3_600_000;
// A página já reduz antes de enviar. Abrir imagens maiores aqui estouraria a memória do plano.
const MAX_PIXELS_NO_PAINEL = 4_000_000;
const require = createRequire(import.meta.url);
const publico = (nome) => readFileSync(new URL(`./publico/${nome}`, import.meta.url));
const daFonte = (pacote, arquivo) => readFileSync(path.join(path.dirname(require.resolve(`@fontsource/${pacote}/package.json`)), 'files', arquivo));
const ARQUIVOS = {
  '/estilo.css': ['text/css; charset=utf-8', publico('estilo.css')],
  '/painel.js': ['text/javascript; charset=utf-8', publico('painel.js')],
  '/fontes/titulo.woff2': ['font/woff2', daFonte('bangers', 'bangers-latin-400-normal.woff2')],
  '/fontes/texto.woff2': ['font/woff2', daFonte('inter', 'inter-latin-400-normal.woff2')],
  '/fontes/forte.woff2': ['font/woff2', daFonte('inter', 'inter-latin-700-normal.woff2')],
};
const PAGINA = publico('index.html');
const ENTRADA = publico('entrar.html').toString();

class ErroHttp extends Error {
  constructor(status, mensagem) { super(mensagem); this.status = status; }
}

/**
 * donoId(): ID de quem pode entrar. appId(): ID do aplicativo no Discord. Os dois podem vir vazios enquanto o bot liga.
 */
export function criarPainel({ s, galeria, url, segredo, donoId, appId, buscar = fetch, agora = Date.now }) {
  const seguro = url?.startsWith('https:');
  const [COOKIE, COOKIE_IDA] = seguro ? ['__Host-robbie', '__Host-robbie-ida'] : ['robbie', 'robbie-ida'];
  const sessoes = new Map(); // resumo do segredo -> { id, nome, ate }
  const artes = new Recentes(20); // artes enviadas e ainda não salvas
  const retorno = `${url}/voltar`;

  // ---------- limites ----------
  const baldes = new Map();
  /** Barra excesso de pedidos antes de gastar qualquer trabalho com eles. */
  function dentroDoLimite(chave, maximo) {
    const t = Math.floor(agora() / 60_000);
    if (baldes.size > 5000) baldes.clear();
    const b = baldes.get(chave);
    if (!b || b.t !== t) { baldes.set(chave, { t, n: 1 }); return true; }
    return ++b.n <= maximo;
  }

  // ---------- sessão ----------
  const resumo = (v) => createHash('sha256').update(v).digest('hex');
  const cookies = (req) => Object.fromEntries((req.headers.cookie ?? '').split(';').map((c) => { const i = c.indexOf('='); return [c.slice(0, i).trim(), c.slice(i + 1).trim()]; }));
  const cookie = (nome, valor, segundos) => `${nome}=${valor}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${segundos}${seguro ? '; Secure' : ''}`;
  function sessaoDe(req) {
    const valor = cookies(req)[COOKIE];
    const x = valor && sessoes.get(resumo(valor));
    // Confere o dono a cada pedido: se o servidor mudar de dono, a sessão antiga deixa de valer.
    if (!x || x.ate < agora() || x.id !== donoId()) return null;
    return x;
  }

  async function voltarDoDiscord(req, res, busca) {
    const ida = cookies(req)[COOKIE_IDA] ?? '';
    const [a, b] = [Buffer.from(resumo(ida)), Buffer.from(resumo(busca.get('state') ?? ''))];
    if (!ida || !timingSafeEqual(a, b)) return entrada(res, 'O pedido de entrada venceu. Tente de novo.');
    if (!busca.get('code')) return entrada(res, 'A entrada foi cancelada.');
    let pessoa;
    try {
      const r = await buscar('https://discord.com/api/v10/oauth2/token', {
        method: 'POST', signal: AbortSignal.timeout(10_000),
        headers: { 'content-type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ client_id: appId(), client_secret: segredo, grant_type: 'authorization_code', code: busca.get('code'), redirect_uri: retorno }),
      });
      if (!r.ok) throw new Error(`token ${r.status}`);
      const { access_token: chave } = await r.json();
      const eu = await buscar('https://discord.com/api/v10/users/@me', { headers: { authorization: `Bearer ${chave}` }, signal: AbortSignal.timeout(10_000) });
      if (!eu.ok) throw new Error(`usuário ${eu.status}`);
      pessoa = await eu.json();
    } catch (erro) {
      console.error('[painel] entrada pelo Discord falhou:', erro.message);
      return entrada(res, 'O Discord não confirmou a entrada. Confira o DISCORD_CLIENT_SECRET e o endereço de retorno.');
    }
    if (!pessoa.id || pessoa.id !== donoId()) return entrada(res, 'Só o dono do servidor entra neste painel.', 403);
    for (const [k, v] of sessoes) if (v.ate < agora()) sessoes.delete(k);
    const valor = randomBytes(32).toString('base64url');
    sessoes.set(resumo(valor), { id: pessoa.id, nome: pessoa.global_name || pessoa.username, ate: agora() + 12 * HORA });
    res.writeHead(302, { location: '/', 'set-cookie': [cookie(COOKIE, valor, 12 * 3600), cookie(COOKIE_IDA, '', 0)] }).end();
  }

  function entrada(res, aviso = '', status = 200) {
    const falta = [!url && 'PAINEL_URL', !segredo && 'DISCORD_CLIENT_SECRET'].filter(Boolean);
    const html = ENTRADA
      .replace('{{aviso}}', falta.length ? `Falta preencher ${falta.join(' e ')} nas variáveis de ambiente.` : !appId() ? 'O bot ainda está ligando. Atualize em alguns segundos.' : aviso)
      .replace('{{botao}}', falta.length || !appId() ? 'hidden' : '');
    res.writeHead(status, { 'content-type': 'text/html; charset=utf-8' }).end(html);
  }

  // ---------- pedidos ----------
  function lerCorpo(req, limite) {
    return new Promise((ok, falha) => {
      if (Number(req.headers['content-length']) > limite) return falha(new ErroHttp(413, 'O arquivo é grande demais.'));
      const partes = [];
      let total = 0;
      req.on('data', (p) => {
        total += p.length;
        if (total > limite) { falha(new ErroHttp(413, 'O arquivo é grande demais.')); req.destroy(); } else partes.push(p);
      });
      req.on('end', () => ok(Buffer.concat(partes)));
      req.on('error', falha);
    });
  }
  async function lerJson(req) {
    try {
      const v = JSON.parse((await lerCorpo(req, 64 * 1024)).toString('utf8') || '{}');
      if (v && typeof v === 'object' && !Array.isArray(v)) return v;
    } catch (erro) { if (erro instanceof ErroHttp) throw erro; }
    throw new ErroHttp(400, 'Pedido inválido.');
  }
  const arteGuardada = (codigo, tipo) => {
    if (!codigo) return undefined;
    const a = artes.get(String(codigo));
    if (!a || a.tipo !== tipo) throw new ErroUsuario('A imagem enviada venceu. Escolha o arquivo de novo.');
    return a.bytes;
  };
  const imagem = (bytes, tipo = 'image/png') => ({ bytes, tipo });
  const pequeno = async (folha) => { const c = createCanvas(256, 256); c.getContext('2d').drawImage(folha, 0, 0, 256, 256); return imagem(await c.encode('png')); };

  /** Cada rota: [método, caminho, função(eu, partes, req, busca)]. */
  const rotas = [
    ['GET', /^\/api\/inicio$/, async (eu) => ({ nome: eu.nome, resumo: await s.resumo() })],
    ['GET', /^\/api\/album$/, () => s.verAlbum()],
    ['PUT', /^\/api\/chances$/, async (eu, _p, req) => s.mudarChances(eu.id, await lerJson(req))],
    ['POST', /^\/api\/series$/, async (eu, _p, req) => s.criarSerie(eu.id, (await lerJson(req)).nome)],
    ['PATCH', /^\/api\/series\/(\w+)$/, async (eu, [id], req) => s.editarSerie(eu.id, id, await lerJson(req))],
    ['POST', /^\/api\/series\/(\w+)\/mover$/, async (eu, [id], req) => s.moverSerie(eu.id, id, (await lerJson(req)).direcao)],
    ['DELETE', /^\/api\/series\/(\w+)$/, (eu, [id]) => s.apagarSerie(eu.id, id)],
    ['POST', /^\/api\/figurinhas$/, async (eu, _p, req) => { const d = await lerJson(req); return s.criarFigurinha(eu.id, { ...d, imagem: arteGuardada(d.arte, 'figurinha') }); }],
    ['PATCH', /^\/api\/figurinhas\/(\w+)$/, async (eu, [id], req) => { const d = await lerJson(req); return s.editarFigurinha(eu.id, id, { ...d, imagem: arteGuardada(d.arte, 'figurinha') }); }],
    ['POST', /^\/api\/figurinhas\/(\w+)\/mover$/, async (eu, [id], req) => s.moverFigurinha(eu.id, id, (await lerJson(req)).direcao)],
    ['DELETE', /^\/api\/figurinhas\/(\w+)$/, async (eu, [id], req) => s.apagarFigurinha(eu.id, id, (await lerJson(req)).confirmacao)],
    ['GET', /^\/api\/figurinhas\/(\w+)\/imagem$/, (_eu, [id], _req, busca) => galeria.comVaga(async () => {
      if (!Object.hasOwn(FIGURINHAS, id)) throw new ErroHttp(404, 'Figurinha não encontrada.');
      await prepararArtes([id]);
      const outro = busca.get('acabamento');
      if (!outro) return pequeno(adesivo(id));
      if (!Object.hasOwn(ACABAMENTOS, outro)) throw new ErroHttp(400, 'Acabamento inválido.');
      return pequeno(montarAdesivo(arteDa(id), outro));
    })],
    // Recebe o arquivo cru, prepara e guarda por um tempo. A figurinha só muda ao salvar.
    ['POST', /^\/api\/arte\/(figurinha|foto|etiqueta)$/, async (_eu, [tipo], req, busca) => {
      const bytes = await lerCorpo(req, MAX_BYTES);
      conferirImagem(bytes, MAX_PIXELS_NO_PAINEL);
      return galeria.comVaga(async () => {
        const codigo = randomBytes(12).toString('hex');
        const escolha = (n) => (busca.has(n) ? busca.get(n) === '1' : null);
        if (tipo === 'figurinha') {
          const a = await prepararArte(bytes, { fundo: escolha('fundo'), pixel: escolha('pixel'), tolerancia: Number(busca.get('tolerancia')), pronto: busca.get('pronto') === '1' });
          artes.set(codigo, { tipo, bytes: a.png });
          return { arte: codigo, fundo: a.fundo, pixel: a.pixel };
        }
        artes.set(codigo, { tipo, bytes: await prepararImagem(bytes, tipo === 'foto' ? { quadrado: 256 } : { caber: [480, 120] }) });
        return { arte: codigo };
      });
    }],
    ['GET', /^\/api\/arte\/([0-9a-f]{24})$/, (_eu, [codigo], _req, busca) => galeria.comVaga(async () => {
      const a = artes.get(codigo);
      if (!a) throw new ErroHttp(404, 'A imagem venceu.');
      if (a.tipo !== 'figurinha') return imagem(a.bytes, 'image/webp');
      const acabamento = busca.get('acabamento') ?? 'liso';
      if (!Object.hasOwn(ACABAMENTOS, acabamento)) throw new ErroHttp(400, 'Acabamento inválido.');
      const folha = createCanvas(256, 256);
      folha.getContext('2d').drawImage(await loadImage(a.bytes), 0, 0);
      return pequeno(montarAdesivo(folha, acabamento));
    })],
    ['GET', /^\/api\/clubes$/, async (eu) => {
      const todos = [];
      for (let p = 0, paginas = 1; p < paginas; p++) { const l = await s.listarClubes(eu.id, p); paginas = l.paginas; todos.push(...l.itens); }
      return todos.map(({ id, nome, total }) => ({ id, nome, total }));
    }],
    ['GET', /^\/api\/clubes\/(\d+)\/(foto|etiqueta)$/, async (_eu, [id, qual]) => {
      const c = await s.lerClube(id);
      if (!c[qual]) throw new ErroHttp(404, 'Sem imagem.');
      return imagem(c[qual], 'image/webp');
    }],
    ['POST', /^\/api\/clubes$/, async (eu, _p, req) => {
      const d = await lerJson(req);
      if (!d.foto) throw new ErroUsuario('Envie uma foto para o clube.');
      return { id: await s.criarClube(eu.id, d.nome, arteGuardada(d.foto, 'foto'), arteGuardada(d.etiqueta, 'etiqueta') ?? null) };
    }],
    ['PATCH', /^\/api\/clubes\/(\d+)$/, async (eu, [id], req) => {
      const d = await lerJson(req);
      await s.editarClube(eu.id, id, d.nome, arteGuardada(d.foto, 'foto') ?? null, arteGuardada(d.etiqueta, 'etiqueta') ?? null);
    }],
    ['DELETE', /^\/api\/clubes\/(\d+)$/, (eu, [id]) => s.apagarClube(eu.id, id)],
    ['GET', /^\/api\/moderacao$/, async () => ({ imagens: await s.imagensPendentes(), denuncias: await s.denunciasAbertas(), suspensos: await s.suspensos(), palavras: await s.palavras() })],
    ['GET', /^\/api\/imagens\/([0-9a-f-]{36})$/, async (_eu, [id]) => {
      const b = await s.verImagem(id);
      if (!b) throw new ErroHttp(404, 'Essa imagem já não existe.');
      return imagem(b, 'image/webp');
    }],
    ['POST', /^\/api\/imagens\/([0-9a-f-]{36})\/(aprovar|remover)$/, async (eu, [id, acao]) => { await (acao === 'aprovar' ? s.aprovarImagem : s.removerImagem)(eu.id, id); }],
    ['POST', /^\/api\/denuncias\/(\d+)\/(removida|ignorada)$/, async (eu, [id, acao]) => { await s.resolverDenuncia(eu.id, Number(id), acao); }],
    ['PUT', /^\/api\/palavras$/, async (eu, _p, req) => s.definirPalavras(eu.id, String((await lerJson(req)).texto ?? ''))],
    ['GET', /^\/api\/membros$/, (_eu, _p, _req, busca) => s.buscarMembros(busca.get('busca') ?? '')],
    ['POST', /^\/api\/membros\/(\d{1,20})\/(suspender|liberar|limpar|pacotes)$/, async (eu, [id, acao], req) => {
      const d = await lerJson(req);
      if (acao === 'suspender') await s.suspender(eu.id, id, d.dias, d.motivo);
      else if (acao === 'liberar') await s.liberar(eu.id, id, d.motivo);
      else if (acao === 'limpar') await s.limparPerfil(eu.id, id);
      else await s.darPacotes(eu.id, id, d.quantos);
    }],
    ['GET', /^\/api\/registro$/, () => s.registroCompleto()],
  ];

  async function tratar(req, res) {
    const { pathname: caminho, searchParams: busca } = new URL(req.url, 'http://painel');
    for (const [k, v] of Object.entries({
      'content-security-policy': "default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' blob: https://cdn.discordapp.com; connect-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
      'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer', 'cache-control': 'no-store',
      ...(seguro ? { 'strict-transport-security': 'max-age=31536000' } : {}),
    })) res.setHeader(k, v);

    const eu = sessaoDe(req);
    // O dono tem uma cota própria: uma enxurrada de visitas não o tranca para fora.
    if (!dentroDoLimite(eu ? 'dono' : 'visitas', eu ? 1200 : 240)) return void res.writeHead(429, { 'content-type': 'text/plain; charset=utf-8', 'retry-after': '60' }).end('Muitos acessos. Espere um minuto.');

    if (req.method === 'GET') {
      const arquivo = Object.hasOwn(ARQUIVOS, caminho) && ARQUIVOS[caminho];
      if (arquivo) return void res.writeHead(200, { 'content-type': arquivo[0], 'cache-control': 'public, max-age=300' }).end(arquivo[1]);
      if (caminho === '/') return eu ? void res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end(PAGINA) : entrada(res);
      if (caminho === '/voltar' && url && segredo && appId()) return voltarDoDiscord(req, res, busca);
      if (caminho === '/entrar') {
        if (!url || !segredo || !appId()) return entrada(res);
        const ida = randomBytes(24).toString('base64url');
        const destino = `https://discord.com/oauth2/authorize?${new URLSearchParams({ client_id: appId(), response_type: 'code', redirect_uri: retorno, scope: 'identify', state: ida })}`;
        return void res.writeHead(302, { location: destino, 'set-cookie': cookie(COOKIE_IDA, ida, 600) }).end();
      }
    }
    if (!caminho.startsWith('/api/')) throw new ErroHttp(404, 'Página não encontrada.');
    if (!eu) throw new ErroHttp(401, 'Sua entrada venceu. Entre de novo.');
    // Outro site não consegue mandar este cabeçalho nem fingir a origem.
    if (req.method !== 'GET' && (req.headers['x-painel'] !== '1' || req.headers.origin !== url)) throw new ErroHttp(403, 'Pedido recusado.');
    if (req.method === 'POST' && caminho === '/api/sair') {
      sessoes.delete(resumo(cookies(req)[COOKIE]));
      res.setHeader('set-cookie', cookie(COOKIE, '', 0));
      return json(res, 200, {});
    }
    for (const [metodo, padrao, fn] of rotas) {
      const achado = metodo === req.method && caminho.match(padrao);
      if (!achado) continue;
      const r = await fn(eu, achado.slice(1), req, busca);
      // Com a versão no endereço, a imagem nunca muda: o navegador guarda e poupa pedidos.
      if (r?.bytes) return void res.writeHead(200, { 'content-type': r.tipo, ...(busca.has('v') ? { 'cache-control': 'private, max-age=31536000, immutable' } : {}) }).end(r.bytes);
      return json(res, 200, r ?? {});
    }
    throw new ErroHttp(404, 'Esse pedido não existe.');
  }
  const json = (res, status, v) => void res.writeHead(status, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify(v));

  const servidor = http.createServer((req, res) => {
    tratar(req, res).catch((erro) => {
      const conhecido = erro instanceof ErroUsuario || erro instanceof ErroHttp;
      if (!conhecido) console.error('[painel]', req.method, req.url?.split('?')[0], erro);
      if (res.headersSent) return void res.destroy();
      json(res, erro.status ?? (conhecido ? 400 : 500), { erro: conhecido ? erro.message : 'Algo deu errado. Veja os logs do bot.' });
    });
  });
  servidor.requestTimeout = 60_000;
  servidor.headersTimeout = 15_000;
  servidor.maxHeadersCount = 60;
  return servidor;
}
