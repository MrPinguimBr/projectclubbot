import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { exportar, restaurar } from '../src/banco/copia.js';
import { abrirBanco } from '../src/banco/index.js';
import { sortearFigurinha } from '../src/servicos/colecao.js';
import { CONQUISTAS, FIGURINHAS, RARIDADES } from '../src/render/catalogo.js';
import { ANA, BIA, CAIO, DIA, STAFF, montar } from './apoio.js';

const nega = (promessa, padrao) => assert.rejects(promessa, { message: padrao });

test('rascunho só fica público ao salvar, e dá para voltar', async (t) => {
  const { s } = await montar(t);
  await s.editar(ANA, (p) => ({ ...p, sobre: 'um' }));
  assert.equal((await s.perfil(ANA)).sobre, '');
  await s.publicar(ANA);
  await s.editar(ANA, (p) => ({ ...p, sobre: 'dois' }));
  await s.publicar(ANA);
  assert.equal((await s.perfil(ANA)).sobre, 'dois');
  await s.desfazer(ANA);
  assert.equal((await s.perfil(ANA)).sobre, 'um');
  await nega(s.publicar(ANA), /Não há mudanças/);
});

test('edições simultâneas não se perdem e rascunho vence em 24 horas', async (t) => {
  const { s, relogio } = await montar(t);
  await Promise.all([s.editar(ANA, (p) => ({ ...p, humor: 'bom' })), s.editar(ANA, (p) => ({ ...p, ouvindo: 'rock' }))]);
  const { perfil } = await s.rascunho(ANA);
  assert.deepEqual([perfil.humor, perfil.ouvindo], ['bom', 'rock']);
  relogio.passar(DIA + 1);
  assert.equal((await s.rascunho(ANA)).mudou, false);
});

test('recados: limites resistem a apagar e a envios simultâneos', async (t) => {
  const { s, relogio } = await montar(t);
  const r = await Promise.allSettled([1, 2, 3].map(() => s.enviarRecado(ANA, BIA, 'oi')));
  assert.equal(r.filter((x) => x.status === 'fulfilled').length, 1);
  const [item] = (await s.listarRecados(ANA)).itens;
  await nega(s.apagarRecado(CAIO, item.id), /Só quem/);
  await s.apagarRecado(BIA, item.id);
  await nega(s.enviarRecado(ANA, BIA, 'de novo'), /Espere um minuto/);
  for (let i = 0; i < 4; i++) { relogio.passar(61_000); await s.enviarRecado(ANA, BIA, `n${i}`); }
  relogio.passar(61_000);
  await nega(s.enviarRecado(ANA, BIA, 'sexto'), /5 recados/);
  await nega(s.enviarRecado(ANA, ANA, 'eu'), /outra pessoa/);
  await nega(s.enviarRecado(ANA, CAIO, ' \n '), /Escreva/);
});

test('paginação mostra do mais novo para o mais antigo', async (t) => {
  const { s, relogio } = await montar(t);
  for (let i = 1; i <= 7; i++) { relogio.passar(11 * 60_000); await s.enviarRecado(ANA, BIA, `r${i}`); }
  const p1 = await s.listarRecados(ANA, 0);
  assert.deepEqual([p1.itens[0].texto, p1.itens.length, p1.paginas, p1.total], ['r7', 5, 2, 7]);
  assert.deepEqual((await s.listarRecados(ANA, '99')).itens.map((i) => i.texto), ['r2', 'r1']);
});

test('depoimento só aparece com o aceite do dono', async (t) => {
  const { s, relogio } = await montar(t);
  await s.enviarDepoimento(ANA, BIA, 'gente boa');
  assert.equal((await s.listarDepoimentos(ANA)).total, 0);
  assert.equal((await s.dadosDoDesenho(ANA)).depoimento, null);
  const p = await s.proximoPendente(ANA);
  await nega(s.lerItem('depoimentos', p.id, CAIO), /não existe/);
  await nega(s.aceitarDepoimento(BIA, p.id), /esperando/);
  await s.aceitarDepoimento(ANA, p.id);
  assert.equal((await s.dadosDoDesenho(ANA)).depoimento.texto, 'gente boa');
  await nega(s.destacarDepoimento(BIA, p.id), /destacar/);
  relogio.passar(61_000);
  await s.enviarDepoimento(ANA, BIA, 'trocado depois do aceite');
  assert.equal((await s.listarDepoimentos(ANA)).total, 0, 'o novo volta para aprovação');
});

test('bloqueio vale para tudo e resiste a apagar os dados', async (t) => {
  const { s } = await montar(t);
  await s.definirTop8(BIA, [ANA]);
  await s.enviarDepoimento(ANA, BIA, 'pendente');
  await s.bloquear(ANA, BIA);
  assert.equal((await s.listarTop8(BIA)).length, 0);
  assert.equal(await s.proximoPendente(ANA), null);
  await nega(s.enviarRecado(ANA, BIA, 'oi'), /^Não foi possível enviar/);
  await nega(s.enviarDepoimento(ANA, BIA, 'oi'), /^Não foi possível enviar/);
  await nega(s.definirTop8(BIA, [ANA]), /não pode ser adicionada/);
  await s.apagarDados(BIA);
  await s.garantirMembro({ id: BIA, nome: 'Bia', entrouEm: null });
  await nega(s.enviarRecado(ANA, BIA, 'voltei'), /^Não foi possível enviar/);
  await s.desbloquear(ANA, BIA);
  await s.enviarRecado(ANA, BIA, 'oi');
});

test('suspensão impede escrever e editar, tem prazo e resiste a apagar os dados', async (t) => {
  const { s, relogio } = await montar(t);
  await s.suspender(STAFF, BIA, 7, 'spam');
  await s.apagarDados(BIA);
  await s.garantirMembro({ id: BIA, nome: 'Bia', entrouEm: null });
  for (const acao of [() => s.enviarRecado(ANA, BIA, 'x'), () => s.enviarDepoimento(ANA, BIA, 'x'), () => s.editar(BIA, (p) => p), () => s.publicar(BIA),
    () => s.desfazer(BIA), () => s.definirTop8(BIA, []), () => s.guardarImagem(BIA, Buffer.from('x'))]) await nega(acao(), /sem poder editar/);
  relogio.passar(7 * DIA + 1);
  await s.enviarRecado(ANA, BIA, 'aprendi');
  await s.suspender(STAFF, BIA, 0, 'de novo');
  relogio.passar(400 * DIA);
  await nega(s.enviarRecado(ANA, BIA, 'x'), /até a staff liberar/);
  await s.liberar(STAFF, BIA, 'conversamos');
  await nega(s.suspender(STAFF, BIA, -1, 'x'), /Escolha/);
});

test('palavras proibidas ignoram acento e não pegam pedaço de palavra', async (t) => {
  const { s, relogio } = await montar(t);
  await s.definirPalavras(STAFF, 'bobão, cu\n***');
  await nega(s.enviarRecado(ANA, BIA, 'seu BOBAO!'), /não é permitida/);
  await s.enviarRecado(ANA, BIA, 'que escuro e curioso');
  await s.editar(CAIO, (p) => ({ ...p, links: [{ rotulo: 'bobão', url: 'https://example.com' }] }));
  await nega(s.publicar(CAIO), /não é permitida/);
  relogio.passar(1);
  assert.deepEqual(await s.palavras(), ['bobão', 'cu']);
});

test('imagem de novato espera aprovação; o dono já vê no editor', async (t) => {
  const { s, relogio } = await montar(t);
  await s.garantirMembro({ id: STAFF, nome: 'Novo', entrouEm: relogio.agora });
  const id = await s.guardarImagem(STAFF, Buffer.from([1, 2, 3]));
  await s.editar(STAFF, (p) => ({ ...p, foto: id }));
  const novas = await s.publicar(STAFF);
  assert.deepEqual([novas.length, novas[0].status], [1, 'pendente']);
  assert.equal((await s.dadosDoDesenho(STAFF)).foto, null);
  assert.deepEqual([...(await s.dadosDoDesenho(STAFF, { editando: true })).foto], [1, 2, 3]);
  await s.aprovarImagem(ANA, id);
  assert.deepEqual([...(await s.dadosDoDesenho(STAFF)).foto], [1, 2, 3]);
  await s.removerImagem(ANA, id);
  assert.equal((await s.dadosDoDesenho(STAFF)).foto, null);
});

test('ninguém usa a imagem enviada por outra pessoa', async (t) => {
  const { s } = await montar(t);
  const id = await s.guardarImagem(ANA, Buffer.from([1]));
  await s.editar(BIA, (p) => ({ ...p, foto: id }));
  assert.equal((await s.dadosDoDesenho(BIA, { editando: true })).foto, null);
});

test('denúncia: remove, registra e não resolve duas vezes', async (t) => {
  const { s } = await montar(t);
  await s.enviarRecado(ANA, BIA, 'feio');
  const { id } = (await s.listarRecados(ANA)).itens[0];
  await nega(s.denunciar(BIA, 'recado', id, 'x'), /Isso é seu/);
  const d = await s.denunciar(ANA, 'recado', id, 'ofensa');
  assert.deepEqual([d.acusado, d.conteudo], [BIA, 'feio']);
  await s.resolverDenuncia(STAFF, d.id, 'removida');
  assert.equal((await s.listarRecados(ANA)).total, 0);
  await nega(s.resolverDenuncia(STAFF, d.id, 'ignorada'), /já foi resolvida/);
  assert.match((await s.lerRegistro())[0].motivo, /ofensa/);
  await s.editar(BIA, (p) => ({ ...p, sobre: 'ruim' }));
  await s.publicar(BIA);
  const p = await s.denunciar(ANA, 'perfil', BIA, 'perfil ruim');
  await s.resolverDenuncia(STAFF, p.id, 'removida');
  assert.equal((await s.perfil(BIA)).sobre, '');
});

test('top 8 mantém ordem, sobe posição e avisa só quem entra', async (t) => {
  const { s } = await montar(t);
  await s.definirTop8(ANA, [BIA]);
  await s.definirTop8(ANA, [CAIO, BIA]);
  assert.deepEqual((await s.listarTop8(ANA)).map((a) => a.id), [BIA, CAIO]);
  await s.subirNoTop8(ANA, CAIO);
  assert.deepEqual((await s.listarTop8(ANA)).map((a) => a.id), [CAIO, BIA]);
  assert.equal((await s.listarAvisos(BIA)).length, 1);
  await nega(s.definirTop8(ANA, [ANA]), /outras pessoas/);
});

test('visitas contam uma por dia, e a lista exige que os dois liguem', async (t) => {
  const { s, relogio } = await montar(t);
  await Promise.all([s.visitar(ANA, BIA), s.visitar(ANA, BIA), s.visitar(ANA, ANA)]);
  assert.equal((await s.dadosDoDesenho(ANA)).visitas, 1);
  await nega(s.visitantes(ANA), /Ligue/);
  await s.alternar(ANA, 'visitantes');
  assert.equal((await s.visitantes(ANA)).length, 0, 'Bia não ligou');
  await s.alternar(BIA, 'visitantes');
  assert.deepEqual((await s.visitantes(ANA)).map((v) => v.nome), ['Bia']);
  relogio.passar(DIA);
  await s.visitar(ANA, BIA);
  assert.equal((await s.dadosDoDesenho(ANA)).visitas, 2);
});

test('quem sai some na hora, volta com tudo e é apagado após 30 dias', async (t) => {
  const { s, bd, relogio } = await montar(t);
  await s.enviarRecado(ANA, BIA, 'oi');
  await s.definirTop8(ANA, [BIA]);
  await s.saiu(BIA);
  await nega(s.perfil(BIA), /não está disponível/);
  assert.equal((await s.listarTop8(ANA)).length + (await s.listarRecados(ANA)).total, 0);
  await s.garantirMembro({ id: BIA, nome: 'Bia', entrouEm: null });
  assert.equal((await s.listarRecados(ANA)).total, 1);
  await s.saiu(BIA);
  relogio.passar(31 * DIA);
  await s.faxina();
  assert.equal((await bd.q('select 1 from membros where id = $1', [BIA])).length, 0);
});

test('apagar os dados leva os textos escritos em outros perfis', async (t) => {
  const { s, bd } = await montar(t);
  await s.enviarRecado(ANA, BIA, 'segredo');
  const id = await s.guardarImagem(BIA, Buffer.from([9]));
  const dados = await s.baixarDados(BIA);
  assert.equal(dados.recadosEscritos[0].texto, 'segredo');
  assert.equal(dados.imagens[0].id, id);
  await s.apagarDados(BIA);
  for (const tabela of ['recados', 'imagens', 'envios']) assert.equal((await bd.q(`select 1 from ${tabela}`)).length, 0, tabela);
});

test('faxina apaga imagem solta e guarda a que está em uso', async (t) => {
  const { s, bd, relogio } = await montar(t);
  const usada = await s.guardarImagem(ANA, Buffer.from([1]));
  await s.guardarImagem(ANA, Buffer.from([2]));
  await s.editar(ANA, (p) => ({ ...p, foto: usada }));
  await s.publicar(ANA);
  relogio.passar(2 * 3_600_000);
  await s.faxina();
  assert.deepEqual((await bd.q('select id from imagens')).map((i) => i.id), [usada]);
});

test('resumo por mensagem: só para quem ligou, uma vez por dia, sem avisos antigos', async (t) => {
  const { s, relogio } = await montar(t);
  await s.enviarRecado(ANA, BIA, 'antigo');
  assert.equal((await s.resumosDoDia()).length, 0);
  await s.alternar(ANA, 'dm');
  assert.equal((await s.resumosDoDia()).length, 0);
  await s.enviarRecado(ANA, CAIO, 'novo');
  assert.deepEqual((await s.resumosDoDia()).map((r) => r.textos.length), [1]);
  await s.enviarRecado(BIA, CAIO, 'x');
  relogio.passar(61_000);
  await s.enviarRecado(ANA, CAIO, 'outro');
  assert.equal((await s.resumosDoDia()).length, 0);
  relogio.passar(DIA);
  assert.equal((await s.resumosDoDia()).length, 1);
});

test('backup volta inteiro em um banco vazio e recusa um banco com dados', async (t) => {
  const { s, bd } = await montar(t);
  const img = await s.guardarImagem(ANA, Buffer.from([0, 255, 7]));
  await s.editar(ANA, (p) => ({ ...p, foto: img, sobre: 'olá "mundo" 🐧\nlinha' }));
  await s.publicar(ANA);
  await s.enviarRecado(ANA, BIA, 'oi');
  const copia = await exportar(bd);
  await nega(restaurar(bd, copia), /não está vazio/);
  const novo = await abrirBanco({ memoria: true });
  t.after(() => novo.fechar());
  await restaurar(novo, copia);
  const { criarServicos } = await import('../src/servicos/index.js');
  const s2 = criarServicos(novo);
  assert.equal((await s2.perfil(ANA)).sobre, 'olá "mundo" 🐧\nlinha');
  assert.deepEqual([...(await s2.dadosDoDesenho(ANA)).foto], [0, 255, 7]);
  await s2.enviarRecado(ANA, CAIO, 'depois do backup');
  assert.equal((await s2.listarRecados(ANA)).total, 2);
});

test('clubes: entrar, sair, aparecer no perfil e apagar', async (t) => {
  const { s, bd } = await montar(t);
  const id = await s.criarClube(STAFF, ' Clube do Vinil ', Buffer.from([1]));
  await nega(s.criarClube(STAFF, 'clube do VINIL', Buffer.from([1])), /Já existe/);
  await nega(s.criarClube(STAFF, '  ', Buffer.from([1])), /precisa de um nome/);
  await Promise.all([s.entrarNoClube(id, ANA), s.entrarNoClube(id, ANA), s.entrarNoClube(id, BIA)]);
  const c = await s.lerClube(id, ANA);
  assert.deepEqual([c.nome, c.pessoas.length, c.dentro], ['Clube do Vinil', 2, true]);
  assert.deepEqual((await s.dadosDoDesenho(ANA)).clube.nome, 'Clube do Vinil');
  await s.saiu(BIA);
  assert.equal((await s.listarClubes(CAIO)).itens[0].total, 1);
  await s.editarClube(STAFF, id, 'Vinil');
  assert.deepEqual([...(await s.lerClube(id)).foto], [1], 'sem foto nova, mantém a antiga');
  await s.suspender(STAFF, CAIO, 1, 'x');
  await nega(s.entrarNoClube(id, CAIO), /sem poder/);
  await s.sairDoClube(id, ANA);
  assert.equal(await s.clubeDe(ANA), null);
  await s.entrarNoClube(id, ANA);
  const copia = await exportar(bd);
  const novo = await abrirBanco({ memoria: true });
  t.after(() => novo.fechar());
  await restaurar(novo, copia);
  assert.equal((await novo.q('select 1 from clube_membros')).length, 2);
  await s.apagarClube(STAFF, id);
  assert.equal((await s.dadosDoDesenho(ANA)).clube, null);
  await nega(s.entrarNoClube(id, ANA), /não existe mais/);
});

test('lista de clubes tem páginas', async (t) => {
  const { s } = await montar(t);
  for (let i = 10; i < 22; i++) await s.criarClube(STAFF, `Clube ${i}`, Buffer.from([1]));
  const p2 = await s.listarClubes(ANA, '1');
  assert.deepEqual([p2.itens.map((c) => c.nome), p2.paginas, p2.total], [['Clube 20', 'Clube 21'], 2, 12]);
});

test('cada pessoa fica em um clube só: entrar em outro troca', async (t) => {
  const { s, bd } = await montar(t);
  const [a, b] = [await s.criarClube(STAFF, 'A', Buffer.from([1])), await s.criarClube(STAFF, 'B', Buffer.from([1]))];
  await s.entrarNoClube(a, ANA);
  assert.equal((await s.lerClube(b, ANA)).outro, 'A');
  await s.entrarNoClube(b, ANA);
  assert.equal((await s.clubeDe(ANA)).nome, 'B');
  assert.equal((await s.lerClube(a, ANA)).pessoas.length, 0);
  await Promise.all([s.entrarNoClube(a, BIA), s.entrarNoClube(b, BIA)]);
  assert.equal((await bd.q('select 1 from clube_membros where membro = $1', [BIA])).length, 1);
});

test('a atualização para um clube por pessoa mantém o primeiro', async (t) => {
  const { bd } = await montar(t);
  await bd.tx(async (q) => {
    await q.exec("drop index clube_membros_membro; create index clube_membros_membro on clube_membros (membro); insert into clubes (nome, foto, criado_em) values ('A', 'x', now()), ('B', 'x', now()), ('C', 'x', now())");
    await q(`insert into clube_membros values (2, '${ANA}', '2026-01-02'), (1, '${ANA}', '2026-01-03'), (3, '${ANA}', '2026-01-02'), (1, '${BIA}', '2026-01-01')`);
    await q.exec(readFileSync(new URL('../src/banco/migracoes/003_um_clube_por_pessoa.sql', import.meta.url), 'utf8'));
  });
  assert.deepEqual((await bd.q('select clube from clube_membros order by membro')).map((l) => l.clube), [2, 1]);
});

test('sorteio respeita as chances e alcança todas as figurinhas', () => {
  assert.equal(Object.keys(FIGURINHAS).length, 32);
  assert.equal(Object.values(RARIDADES).reduce((n, r) => n + r.peso, 0), 100);
  const conta = { comum: 0, rara: 0, lendaria: 0 };
  const vistas = new Set();
  for (let i = 0; i < 20000; i++) { const id = sortearFigurinha(); vistas.add(id); conta[FIGURINHAS[id].raridade]++; }
  assert.equal(vistas.size, 32);
  for (const r of Object.keys(conta)) assert.ok(Math.abs(conta[r] / 200 - RARIDADES[r].peso) < 2.5, `${r}: ${conta[r] / 200}%`);
});

test('pacotes: um grátis por dia, sem acumular nem abrir em dobro', async (t) => {
  const { s, bd, relogio } = await montar(t);
  assert.equal((await s.lerAlbum(ANA)).pacotes, 2, 'o do dia e o de boas-vindas');
  const r = await Promise.allSettled([1, 2, 3, 4].map(() => s.abrirPacote(ANA)));
  assert.equal(r.filter((x) => x.status === 'fulfilled').length, 2);
  assert.equal((await bd.q('select sum(quantidade)::int as n from figurinhas'))[0].n, 6);
  await nega(s.abrirPacote(ANA), /Amanhã tem outro/);
  relogio.passar(5 * DIA);
  assert.equal((await s.lerAlbum(ANA)).pacotes, 1);
});

test('trocar repetidas nunca gasta a última e cobra cinco', async (t) => {
  const { s, bd } = await montar(t);
  await bd.q("insert into figurinhas values ($1, 'cd', 4, now()), ($1, 'tv', 2, now()), ($1, 'raio', 1, now())", [ANA]);
  await nega(s.trocarRepetidas(ANA), /precisa de 5/);
  await bd.q("update figurinhas set quantidade = 3 where id = 'tv'");
  const antes = (await s.lerAlbum(ANA)).pacotes;
  await s.trocarRepetidas(ANA);
  const a = await s.lerAlbum(ANA);
  assert.deepEqual([a.quantidades, a.pacotes], [{ cd: 1, tv: 1, raio: 1 }, antes + 1]);
});

test('conquistas: cada uma vale um pacote, uma vez só, e não se perde', async (t) => {
  const { s } = await montar(t);
  assert.deepEqual(await s.conferirConquistas(ANA), ['veterano']);
  const id = await s.criarClube(STAFF, 'X', Buffer.from([1]));
  await s.entrarNoClube(id, ANA);
  const antes = (await s.lerAlbum(ANA)).pacotes;
  const r = await Promise.all([s.conferirConquistas(ANA), s.conferirConquistas(ANA)]);
  assert.equal(r.flat().length, 1);
  assert.equal((await s.lerAlbum(ANA)).pacotes, antes + 1);
  await s.sairDoClube(id, ANA);
  await s.entrarNoClube(id, ANA);
  assert.deepEqual(await s.conferirConquistas(ANA), []);
  assert.deepEqual((await s.listarConquistas(ANA)).ganhas.sort(), ['clubista', 'veterano']);
  await nega(s.destacarConquistas(ANA, ['famoso']), /já ganhou/);
  await nega(s.destacarConquistas(ANA, Object.keys(CONQUISTAS).slice(0, 5)), /até 4/);
  await s.destacarConquistas(ANA, ['clubista', 'veterano']);
  await s.destacarConquistas(ANA, ['veterano']);
  assert.deepEqual((await s.listarConquistas(ANA)).destaques, ['veterano']);
  assert.deepEqual(await s.conferirConquistas('999'), [], 'quem não existe não quebra nada');
});

test('toda conquista é possível', () => {
  const muito = { publicou: true, piclog: true, clube: true, recadosFeitos: 1e4, recadosRecebidos: 1e4, amigos: 8, amigoDe: 99, depoimentosFeitos: 99, depoimentosRecebidos: 99, visitas: 1e5, diasNoServidor: 999, figurinhas: 32, completou: true, lendarias: 3 };
  const nada = { publicou: false, piclog: false, clube: false, recadosFeitos: 0, recadosRecebidos: 0, amigos: 0, amigoDe: 0, depoimentosFeitos: 0, depoimentosRecebidos: 0, visitas: 0, diasNoServidor: 0, figurinhas: 0, completou: false, lendarias: 0 };
  for (const [id, q] of Object.entries(CONQUISTAS)) assert.deepEqual([Boolean(q.ganhou(muito)), Boolean(q.ganhou(nada))], [true, false], id);
});
