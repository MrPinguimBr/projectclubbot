import assert from 'node:assert/strict';
import test from 'node:test';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { exportar } from '../src/banco/copia.js';
import { PARTES, lerConversa, lerEventos, limpar, paginas } from '../src/jornal.js';
import { desenharJornal } from '../src/render/jornal.js';
import { STAFF, montar } from './apoio.js';

const FOTO = createCanvas(30, 20).toBuffer('image/png');
const CAPA = { titulo: 'Oi', autor: 'Eu', texto: 'Texto', legenda: '' };

test('eventos, perguntas e limites são lidos com folga', () => {
  assert.deepEqual(lerEventos('Sábado | Filme | Às 20h | na call\n\n | \nSó o nome'), [{ quando: 'Sábado', titulo: 'Filme', detalhe: 'Às 20h na call' }, { quando: '', titulo: 'Só o nome', detalhe: '' }]);
  assert.deepEqual(lerConversa('Aviso\nP: Um?\nr: Sim\ne não\nP: Dois?'), [{ pergunta: null, resposta: 'Aviso' }, { pergunta: 'Um?', resposta: 'Sim\ne não' }, { pergunta: 'Dois?', resposta: '' }]);
  assert.equal(limpar('  a   b \r\n\r\n\r\n\r\nc  ', 50), 'a b\n\nc');
  assert.equal(paginas({ capa: {}, piadas: {} }).length, 1);
  assert.deepEqual(paginas({ capa: {}, piadas: {}, segredos: {} }).map((p) => p.lateral), [[], ['piadas']]);
  for (const p of Object.values(PARTES)) assert.ok(Object.keys(p.campos).length + (p.foto ? 1 : 0) <= 5, 'cabe no formulário');
});

test('desenha vazio, cheio até o limite e com foto quebrada, dentro do tamanho do Discord', async () => {
  const j = (dados) => ({ dados, numero: 99999, data: new Date() });
  assert.equal((await desenharJornal(j({}), {})).length, 1);
  const cheio = Object.fromEntries(Object.entries(PARTES).map(([id, p]) => [id, { foto: 'a', ...Object.fromEntries(Object.entries(p.campos).map(([k, x]) => [k, 'Palavra 🐧 '.repeat(200).slice(0, x.max).trim()])) }]));
  cheio.eventos.texto = 'Um dia | Um nome de evento bem comprido | e um detalhe\n'.repeat(5);
  cheio.piadas.texto = 'a\n'.repeat(350); cheio.verso.texto = 'W'.repeat(700);
  const folhas = await desenharJornal(j(cheio), { a: FOTO });
  assert.equal(folhas.length, 2);
  for (const f of folhas) {
    const img = await loadImage(f);
    assert.ok(img.width === 1400 && img.height < 4600 && f.length < 4_000_000, `${img.height}`);
  }
  assert.equal((await desenharJornal(j({ capa: { ...CAPA, foto: 'x' } }), { x: Buffer.from('nada') })).length, 1);
});

test('rascunho único, fotos trocadas somem e o número só sobe quando posta', async (t) => {
  const { s, bd } = await montar(t);
  const [a, b] = await Promise.all([s.rascunhoDoJornal(), s.rascunhoDoJornal()]);
  assert.equal(a.id, b.id);
  assert.deepEqual([a.numero, a.postado, a.destino], [1, false, null]);
  await assert.rejects(s.postarJornal(STAFF, a.id, 'c1', async () => 'm'), /vazio/);
  await assert.rejects(s.escreverNoJornal(a.id, 'capa', { ...CAPA, titulo: ' ' }), /Título/);
  await assert.rejects(s.escreverNoJornal(a.id, 'constructor', CAPA), /não existe/);
  await assert.rejects(s.escreverNoJornal(a.id, 'eventos', { texto: '|' }), /pelo menos um/);
  await s.escreverNoJornal(a.id, 'capa', CAPA, FOTO);
  const antes = (await s.lerJornal(a.id)).dados.capa.foto;
  await s.escreverNoJornal(a.id, 'capa', { ...CAPA, titulo: 'Novo' }, null);
  assert.equal((await s.lerJornal(a.id)).dados.capa.foto, antes, 'sem foto nova, fica a antiga');
  await s.escreverNoJornal(a.id, 'capa', CAPA, FOTO);
  assert.deepEqual(Object.keys(await s.fotosDoJornal(a.id)).length, 1);
  await assert.rejects(s.postarJornal(STAFF, a.id, 'c1', async () => { throw new Error('caiu'); }), /caiu/);
  assert.equal((await s.lerJornal(a.id)).postado, false);
  const dois = await Promise.allSettled([1, 2].map((n) => s.postarJornal(STAFF, a.id, 'c1', async () => `m${n}`)));
  assert.ok(dois.some((r) => r.status === 'fulfilled'));
  const depois = await s.jornalDeNumero(1);
  assert.deepEqual([depois.postado, depois.canal], [true, 'c1']);
  const novo = await s.rascunhoDoJornal();
  assert.deepEqual([novo.numero, novo.destino], [2, 'c1']);
  await assert.rejects(s.descartarJornal(a.id), /rascunho/);
  await s.tirarDoJornal(a.id, 'capa.foto');
  assert.deepEqual(await s.fotosDoJornal(a.id), {});
  await s.tirarDoJornal(a.id, 'capa');
  assert.deepEqual((await s.lerJornal(a.id)).dados, {});
  await s.descartarJornal(novo.id);
  await assert.rejects(s.lerJornal(novo.id), /não existe/);
  await assert.rejects(s.lerJornal('abc'), /não existe/);
  assert.ok((await exportar(bd)).length);
});
