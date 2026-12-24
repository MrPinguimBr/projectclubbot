import assert from 'node:assert/strict';
import test from 'node:test';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { baixarDoDiscord, inspecionar, prepararImagem } from '../src/imagens/index.js';
import { aplicarTema, avisoDeLeitura, limparTexto, moverBloco, normalizar, perfilPadrao } from '../src/perfil.js';
import { repartir } from '../src/render/colunas.js';
import { FONTES, MOLDURAS, PADROES, TEMAS } from '../src/render/catalogo.js';
import { TAMANHO, desenharPerfil } from '../src/render/index.js';

const vazio = { nivel: null, carteira: { moedas: 0, gemas: 0 }, avatar: null, top8: [], clube: null, piclog: null, banner: null, conquistas: [], visitas: 0, contagem: { recados: 0, depoimentos: 0 } };

test('normalizar aceita lixo e devolve um perfil válido', () => {
  for (const lixo of [undefined, {}, { tema: '__proto__', cores: 'x', blocos: 'y', caixa: { opacidade: NaN }, links: [null] }]) {
    const p = normalizar(lixo);
    assert.equal(p.tema, 'janela');
    assert.equal(p.blocos.length, 5);
    assert.deepEqual(normalizar(p), p, 'normalizar de novo não muda nada');
  }
});

test('textos e cores', () => {
  assert.equal(limparTexto('a\u202eb\u0000c', 10), 'ab c');
  assert.equal([...limparTexto('🐧'.repeat(50), 32)].length, 32);
});

test('trocar de tema mantém textos, blocos e imagens', () => {
  const p = { ...perfilPadrao('Ana'), sobre: 'oi', piclog: 'abc' };
  const q = normalizar(aplicarTema(p, 'zine'));
  assert.deepEqual([q.sobre, q.piclog, q.tema, q.fonteTitulo], ['oi', 'abc', 'zine', 'cartaz']);
});

test('mover bloco troca com o vizinho da mesma coluna', () => {
  const p = perfilPadrao('Ana');
  const col1 = (x) => x.blocos.filter((b) => b.coluna === 1).map((b) => b.id);
  assert.deepEqual(col1(p), ['sobre', 'piclog']);
  assert.deepEqual(col1(moverBloco(p, 'piclog', -1)), ['piclog', 'sobre']);
  assert.deepEqual(col1(moverBloco(p, 'sobre', -1)), col1(p));
});

test('os temas são legíveis e o editor avisa quando não é', () => {
  for (const tema of Object.keys(TEMAS)) assert.equal(avisoDeLeitura(normalizar(aplicarTema(perfilPadrao('A'), tema))), null, tema);
  const p = perfilPadrao('A');
  assert.match(avisoDeLeitura({ ...p, cores: { ...p.cores, texto: p.cores.caixa } }), /quase da cor/);
  assert.match(avisoDeLeitura({ ...p, caixa: { ...p.caixa, opacidade: 0 }, fundo: { tipo: 'cor', cor: '#1c2733' } }), /menos transparente/);
});

test('desenha todas as opções, sempre dentro da altura máxima', async () => {
  const [fontes, molduras, padroes] = [FONTES, MOLDURAS, PADROES].map(Object.keys);
  const alta = createCanvas(300, 900).toBuffer('image/png');
  for (let n = 0; n < 40; n++) {
    const i = n % 10;
    const texto = (n) => ['Coração 🐧 ', 'W', 'a\n', '你好 '][i % 4].repeat(n).slice(0, n);
    const perfil = {
      ...normalizar({
        ...perfilPadrao(texto(32)), sobre: texto(500), status: texto(80), humor: texto(80), piclog: 'x', legenda: texto(80),
        // O pior caso: quase tudo em uma coluna estreita só.
        blocos: ['sobre', 'piclog', 'conquistas', 'top8', 'clubes'].map((id) => ({ id, coluna: id === 'clubes' ? 2 : 1 })),
      }),
      // As peças entram direto no desenho: um tema novo pode usar qualquer uma.
      fonteTitulo: fontes[i], fonteTexto: fontes[i], moldura: molduras[i % 8], formato: ['classico', 'ficha', 'mensageiro', 'teatro'][Math.floor(n / 10)],
      fundo: { tipo: 'padrao', padrao: padroes[i % 6], cor: '#dddddd', cor2: '#bbbbbb' }, caixa: { opacidade: 1, raio: 8, titulo: 'etiqueta', borda: 'sombra' },
    };
    const png = await desenharPerfil({ ...vazio, perfil, visitas: 1234567, piclog: alta, banner: alta, conquistas: ['caranova', 'turma', 'querido', 'famoso'], clube: { nome: texto(32), foto: null }, top8: Array(8).fill({ nome: texto(32), avatar: null }), depoimento: { autor: texto(32), texto: texto(500) } });
    const img = await loadImage(png);
    assert.deepEqual([img.width, img.height], [TAMANHO.largura, TAMANHO.altura]);
  }
});

test('imagem quebrada não derruba o desenho', async () => {
  const lixo = Buffer.from('nada disso é imagem');
  const p = perfilPadrao('Ana');
  assert.ok((await desenharPerfil({ ...vazio, perfil: p, banner: lixo, avatar: lixo })).length > 1000);
});

test('imagem do clube reduz sem cortar e mantém a transparência', async () => {
  const c = createCanvas(1200, 200);
  c.getContext('2d').fillRect(600, 0, 600, 200);
  const img = await loadImage(await prepararImagem(c.toBuffer('image/png'), { caber: [480, 120] }));
  assert.deepEqual([img.width, img.height], [480, 80]);
  const v = createCanvas(480, 80).getContext('2d');
  v.drawImage(img, 0, 0);
  assert.equal(v.getImageData(10, 10, 1, 1).data[3], 0);
});

test('imagem do clube aparece ao lado do nome, em qualquer formato e com nome longo', async () => {
  const cor = async (w, h) => { const c = createCanvas(w, h); const x = c.getContext('2d'); x.fillStyle = '#00ff00'; x.fillRect(0, 0, w, h); return c.toBuffer('image/png'); };
  for (const formato of ['classico', 'ficha', 'mensageiro', 'teatro']) for (const nome of ['Ana', 'W'.repeat(32)]) {
    for (const [w, h] of [[480, 120], [40, 120], [480, 4], [50, 50]]) {
      const perfil = perfilPadrao(nome);
      perfil.formato = formato;
      perfil.blocos.forEach((b) => { b.visivel = false; });
      const img = await loadImage(await desenharPerfil({ ...vazio, perfil, clube: { nome: 'X', foto: await cor(w, h) } }));
      const x = createCanvas(img.width, img.height).getContext('2d');
      x.drawImage(img, 0, 0);
      const { data } = x.getImageData(0, 0, img.width, img.height);
      let menor = 9999, maior = 0;
      for (let i = 0; i < data.length; i += 4) if (data[i] < 60 && data[i + 1] > 200 && data[i + 2] < 60) { const px = (i / 4) % img.width; menor = Math.min(menor, px); maior = Math.max(maior, px); }
      assert.ok(menor > 230 && maior > menor && maior < img.width - 40, `${formato}, ${nome.length} letras, ${w}x${h}: ${menor} a ${maior}`);
    }
  }
});

test('imagens enviadas: confere pelo conteúdo, reduz e regrava', async () => {
  const c = createCanvas(2400, 600);
  c.getContext('2d').fillRect(0, 0, 100, 100);
  for (const [tipo, bytes] of [['png', c.toBuffer('image/png')], ['jpg', c.toBuffer('image/jpeg')], ['webp', c.toBuffer('image/webp')]]) {
    const i = inspecionar(bytes);
    assert.deepEqual([i.tipo, i.largura, i.altura], [tipo, 2400, 600]);
    const pronta = inspecionar(await prepararImagem(bytes));
    assert.deepEqual([pronta.tipo, pronta.largura, pronta.altura], ['webp', 1200, 300]);
  }
  const png = c.toBuffer('image/png');
  const gigante = Buffer.from(png); gigante.writeUInt32BE(30000, 16); gigante.writeUInt32BE(30000, 20);
  await assert.rejects(prepararImagem(gigante), /grande demais/);
  const animada = Buffer.concat([png.subarray(0, 33), Buffer.from([0, 0, 0, 8]), Buffer.from('acTL'), Buffer.alloc(12), png.subarray(33)]);
  await assert.rejects(prepararImagem(animada), /animadas/);
  await assert.rejects(prepararImagem(png.subarray(0, 60)), /corrompida/);
  await assert.rejects(prepararImagem(Buffer.from('<svg onload=alert(1)>'.padEnd(80))), /PNG, JPG/);
  for (let n = 0; n < 40; n++) assert.doesNotThrow(() => { inspecionar(png.subarray(0, n)); inspecionar(c.toBuffer('image/jpeg').subarray(0, n)); });
});

test('só baixa do Discord e para no limite', async () => {
  const buscar = async () => new Response(new Uint8Array(2000));
  for (const url of ['http://cdn.discordapp.com/a', 'https://169.254.169.254/', 'https://cdn.discordapp.com.mal.com/a']) await assert.rejects(baixarDoDiscord(url, { buscar }), /pelo próprio Discord/);
  await assert.rejects(baixarDoDiscord('https://cdn.discordapp.com/a', { limite: 1000, buscar }), /8 MB/);
  assert.equal((await baixarDoDiscord('https://cdn.discordapp.com/a', { buscar })).length, 2000);
});

test('banner funciona em todos os temas, com imagens de qualquer formato', async () => {
  const cor = (w, h, q) => { const c = createCanvas(w, h); const x = c.getContext('2d'); x.fillStyle = q; x.fillRect(0, 0, w, h); return c.toBuffer('image/png'); };
  for (const tema of Object.keys(TEMAS)) {
    assert.ok(TEMAS[tema].banner, `${tema} precisa dizer como trata o banner`);
    const perfil = normalizar(aplicarTema(perfilPadrao('Ana'), tema));
    const sem = await loadImage(await desenharPerfil({ ...vazio, perfil }));
    for (const banner of [cor(1200, 40, '#000000'), cor(40, 1200, '#ffffff'), cor(1, 1, '#ff0000')]) {
      const com = await loadImage(await desenharPerfil({ ...vazio, perfil, banner }));
      assert.deepEqual([com.width, com.height, sem.width, sem.height], [1600, 900, 1600, 900], tema);
    }
  }
});

test('os cartões vão para os lados, e o lado escolhido vale quando não estica a página', () => {
  const c = (h, coluna) => ({ alturas: [h, h, h], coluna });
  assert.deepEqual(repartir([c(100, 1), c(100, 1), c(600, 2)], [500, 500, 0], 2, 10), [0, 1, 2]);
  assert.deepEqual(repartir([c(400, 1)], [500, 500, 0], 2, 10), [2], 'sozinho, sobe para o lado do nome');
  const muitos = repartir(Array(9).fill(c(200, 1)), [500, 500, 0], 2, 10);
  assert.ok(muitos.filter((k) => k === 2).length >= 4, 'reparte mesmo que tudo esteja na coluna 1');
});

test('foto de fundo: cada tema dá a sua cara, e o tamanho não muda', async () => {
  const foto = createCanvas(300, 900);
  foto.getContext('2d').fillStyle = '#ffffff';
  foto.getContext('2d').fillRect(0, 0, 300, 900);
  const cores = new Set();
  for (const tema of Object.keys(TEMAS)) {
    const img = await loadImage(await desenharPerfil({ ...vazio, perfil: aplicarTema(perfilPadrao('Ana'), tema), fundo: foto.toBuffer('image/png') }));
    assert.deepEqual([img.width, img.height], [TAMANHO.largura, TAMANHO.altura]);
    const c = createCanvas(img.width, img.height).getContext('2d');
    c.drawImage(img, 0, 0);
    cores.add([...c.getImageData(6, 450, 1, 1).data].join());
  }
  assert.ok(cores.size >= 9, `a mesma foto deu só ${cores.size} fundos diferentes`);
  assert.ok((await desenharPerfil({ ...vazio, perfil: perfilPadrao('Ana'), fundo: Buffer.from('lixo') })).length > 1000);
});
