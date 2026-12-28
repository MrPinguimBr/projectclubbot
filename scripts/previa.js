// Desenha os temas com dados de exemplo: npm run previa
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { TEMAS } from '../src/render/catalogo.js';
import { aplicarTema, perfilPadrao } from '../src/perfil.js';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { carregarFontes, fonte } from '../src/render/fontes.js';
import { itensDaLoja } from '../src/loja.js';
import { desenharClube, desenharMural } from '../src/render/clubes.js';
import { desenharMissoes } from '../src/render/missoes.js';
import { desenharBlackjack, desenharMemoria, desenharMenuDeJogos, desenharPalavra, desenharTesouro } from '../src/render/minigames.js';
import { desenharBalcao } from '../src/render/suporte.js';
import { desenharItem, desenharVitrine } from '../src/render/loja.js';
import { desenharPerfil } from '../src/render/index.js';

const exemplo = createCanvas(220, 72);
{
  const x = exemplo.getContext('2d');
  carregarFontes();
  x.fillStyle = '#ffd23f'; x.beginPath(); x.roundRect(2, 2, 216, 68, 16); x.fill();
  x.strokeStyle = '#111111'; x.lineWidth = 4; x.stroke();
  x.fillStyle = '#111111'; x.font = fonte('cartaz', 44); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('VINIL', 110, 38);
}
const marca = exemplo.toBuffer('image/png');
/** Foto de exemplo para o Piclog: um pôr do sol desenhado. */
const cena = createCanvas(640, 400);
{
  const x = cena.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, 270);
  g.addColorStop(0, '#5b4b9a'); g.addColorStop(1, '#ff9d6c');
  x.fillStyle = g; x.fillRect(0, 0, 640, 400);
  x.fillStyle = '#ffe08a'; x.beginPath(); x.arc(430, 225, 62, 0, 7); x.fill();
  x.fillStyle = '#3c3a6e'; x.beginPath(); x.moveTo(0, 270); x.quadraticCurveTo(140, 120, 290, 270); x.quadraticCurveTo(470, 190, 640, 270); x.lineTo(640, 400); x.lineTo(0, 400); x.fill();
  x.fillStyle = '#25305c'; x.fillRect(0, 290, 640, 110);
}
const piclog = cena.toBuffer('image/png');
/** Banner de exemplo. */
const faixa = createCanvas(1000, 400);
{
  const x = faixa.getContext('2d');
  x.fillStyle = '#17324d'; x.fillRect(0, 0, 1000, 400);
  ['#e23d80', '#ff7a3d', '#ffd23f', '#19c2c9'].forEach((cor, i) => {
    x.strokeStyle = cor; x.lineWidth = 34; x.beginPath(); x.arc(760, 430, 380 - i * 48, 0, 7); x.stroke();
  });
}
const banner = faixa.toBuffer('image/png');
const cheio = process.argv.includes('--cheio');
const longo = (n) => 'Ação, coração e um pão de queijo às três da manhã 🐧🔥. '.repeat(20).slice(0, n);
mkdirSync('previas', { recursive: true });
for (const tema of Object.keys(TEMAS)) {
  const perfil = aplicarTema({
    ...perfilPadrao('Mr. Pinguim'),
    nome: cheio ? 'WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW' : 'Mr. Pinguim',
    status: cheio ? longo(80) : 'online até o modem cair',
    humor: cheio ? longo(80) : 'nostálgico 📼',
    sobre: cheio ? longo(500) : 'Faço vídeos, coleciono consoles esquecidos e aceito indicação de banda que ninguém conhece.\n\nDeixa um recado antes de sair!',
    legenda: cheio ? longo(80) : 'fim de tarde na serra', piclog: 'exemplo',
  }, tema);
  const nomes = ['Bia', 'Caio', 'Duda', 'Enzo 🎮', 'Fernanda Lima', 'Gui', 'Hel', 'Ivo'];
  const png = await desenharPerfil({
banner, conquistas: ['caranova', 'turma', 'bemfalado', 'famoso'], piclog, contagem: { recados: 42 }, clube: { nome: cheio ? 'W'.repeat(32) : 'Clube do Vinil', foto: marca },
    perfil, avatar: null, visitas: 128, nivel: { nivel: 12, noNivel: 340, precisa: 1420 }, carteira: { moedas: 1250, gemas: 18 },
    top8: nomes.map((nome) => ({ nome: cheio ? nome.repeat(4) : nome, avatar: null })),
  });
  writeFileSync(`previas/${tema}${cheio ? '-cheio' : ''}.png`, png);
}

// Foto, banner e fundo enviados pela pessoa, em quatro temas
if (!cheio) {
  for (const tema of ['janela', 'madrugada', 'mensageiro', 'teatro']) {
    const perfil = aplicarTema({ ...perfilPadrao('Mr. Pinguim'), status: 'online até o modem cair', humor: 'nostálgico 📼', sobre: 'Faço vídeos, coleciono consoles esquecidos e aceito indicação de banda que ninguém conhece.' }, tema);
    writeFileSync(`previas/fundo-${tema}.png`, await desenharPerfil({
      perfil, avatar: piclog, banner, fundo: piclog, piclog: null, conquistas: ['caranova', 'turma', 'bemfalado', 'famoso'], contagem: { recados: 42 }, clube: { nome: 'Clube do Vinil', foto: marca },
      visitas: 128, nivel: { nivel: 12, noNivel: 340, precisa: 1420 }, carteira: { moedas: 1250, gemas: 18 }, top8: ['Bia', 'Caio', 'Duda', 'Enzo'].map((nome) => ({ nome, avatar: null })),
    }));
  }
}

// Loja e clubes
if (!cheio) {
  const saldo = { moedas: 1250, gemas: 18, compras: ['cor:gelo'] };
  const previas = Object.fromEntries(itensDaLoja('tema').map((i) => [i, readFileSync(`previas/${i.split(':')[1]}.png`)]));
  writeFileSync('previas/loja.png', await desenharVitrine({ ...saldo, previas }));
  writeFileSync('previas/loja-tema.png', await desenharItem('tema:teatro', { ...saldo, previa: previas['tema:teatro'] }));
  writeFileSync('previas/loja-cor.png', await desenharItem('cor:algodao', { ...saldo, nome: 'Mr. Pinguim', avatar: null }));
  const escudo = (cor, letra) => {
    const e = createCanvas(256, 256);
    const x = e.getContext('2d');
    x.fillStyle = cor; x.beginPath(); x.moveTo(28, 20); x.lineTo(228, 20); x.lineTo(228, 140); x.quadraticCurveTo(220, 210, 128, 246); x.quadraticCurveTo(36, 210, 28, 140); x.closePath(); x.fill();
    x.strokeStyle = '#ffffff'; x.lineWidth = 12; x.stroke();
    x.fillStyle = '#ffffff'; x.font = fonte('cartaz', 120); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(letra, 128, 128);
    return e.toBuffer('image/png');
  };
  const clubes = [['Clube do Vinil', '#e0483e', 12], ['Pinguins FC', '#1d6fd1', 1], ['Caçadores de Consoles Esquecidos', '#7a3fd0', 7], ['Rádio Pirata', '#e8b21a', 23], ['Turma do Fliperama', '#19a05a', 0]]
    .map(([nome, cor, total], i) => ({ nome, total, dentro: i === 0, foto: escudo(cor, nome[0]) }));
  writeFileSync('previas/clubes.png', await desenharMural({ itens: clubes, total: 5, pagina: 0, paginas: 1 }));
  writeFileSync('previas/clubes-um.png', await desenharMural({ itens: clubes.slice(0, 1), total: 1, pagina: 0, paginas: 1 }));
  const nomes = ['Bia', 'Caio', 'Duda', 'Enzo 🎮', 'Fernanda Lima', 'Gui', 'Hel', 'Ivo'];
  const gente = (n) => Array.from({ length: n }, (_, i) => ({ nome: nomes[i % 8], avatar: null }));
  writeFileSync('previas/clube.png', await desenharClube({ ...clubes[0], pessoas: gente(12) }));
  writeFileSync('previas/clube-cheio.png', await desenharClube({ nome: 'W'.repeat(32), foto: clubes[3].foto, pessoas: gente(57) }));
  writeFileSync('previas/clube-vazio.png', await desenharClube({ ...clubes[1], pessoas: [] }));
  writeFileSync('previas/suporte.png', await desenharBalcao());
  const { desenharBoasVindas } = await import('../src/render/boasvindas.js');
  const { usarFonteDoTitulo } = await import('../src/render/fontes.js');
  // A fonte do dono fica fora do GitHub: FONTE_DO_TITULO=caminho mostra a prévia com ela.
  if (process.env.FONTE_DO_TITULO) usarFonteDoTitulo(readFileSync(process.env.FONTE_DO_TITULO));
  const { desenharJornal } = await import('../src/render/jornal.js');
  const { EDICAO, fotosDeExemplo } = await import('./jornal-exemplo.js');
  const jornal = await desenharJornal({ dados: EDICAO, numero: 1, data: new Date('2026-12-26T12:00:00-03:00') }, await fotosDeExemplo());
  const pessoa = createCanvas(256, 256);
  const lapis = pessoa.getContext('2d');
  for (const [cor, x, y, r] of [['#f6c64a', 128, 128, 256], ['#e8703a', 128, 150, 78], ['#fff', 102, 132, 22], ['#fff', 154, 132, 22], ['#111', 106, 135, 10], ['#111', 150, 135, 10]]) { lapis.fillStyle = cor; lapis.beginPath(); lapis.arc(x, y, r, 0, 7); lapis.fill(); }
  const soltas = [['boasvindas', await desenharBoasVindas({ nome: 'Pinguim', avatar: pessoa.toBuffer('image/png') })], ...jornal.map((jpg, n) => [`jornal-${['capa', 'verso'][n]}`, jpg])];
  for (const [nome, jpg] of soltas) {
    const img = await loadImage(jpg);
    const c = createCanvas(img.width, img.height);
    c.getContext('2d').drawImage(img, 0, 0);
    writeFileSync(`previas/${nome}.png`, c.toBuffer('image/png'));
  }
  const { desenharBau } = await import('../src/render/baus.js');
  const { RARIDADES } = await import('../src/baus.js');
  const doBau = { moedas: 1240, gemas: 3, podeAbrir: false, feitos: 3, megas: 0 };
  writeFileSync('previas/bau.png', await desenharBau({ ...doBau, podeAbrir: true, feitos: 2 }, 'pronto'));
  for (const [n, raridade] of Object.keys(RARIDADES).entries()) {
    const bau = { raridade, moedas: [32, 55, 98, 164, 320, 875][n], gemas: [0, 1, 1, 2, 3, 7][n] };
    writeFileSync(`previas/bau-${raridade}-fechado.png`, await desenharBau(doBau, 'suspense', bau));
    writeFileSync(`previas/bau-${raridade}.png`, await desenharBau(doBau, 'aberto', bau));
  }
  const cheia = { ...doBau, feitos: 5, megas: 1 };
  writeFileSync('previas/bau-mega-fechado.png', await desenharBau(cheia, 'suspense', { raridade: 'mitico', mega: true }));
  writeFileSync('previas/bau-mega.png', await desenharBau({ ...cheia, megas: 0 }, 'aberto', { raridade: 'ultralendario', moedas: 1500, gemas: 10, mega: true }));
  const { diariasDe, semanaisDe, comunitariaDe } = await import('../src/missoes.js');
  const grupo = (lista, partes, gemas) => ({ gemas, fechou: partes.every((p) => p === 1), lista: lista.map((q, n) => ({ ...q, feita: partes[n] === 1, valor: Math.floor(q.alvo * partes[n]) })) });
  const comum = { ajuda: 10, moedas: 100, gemas: 1, meta: 1280, texto: comunitariaDe('2026-12-21').texto(1280) };
  writeFileSync('previas/missoes.png', await desenharMissoes({ moedas: 1240, gemas: 3, diarias: grupo(diariasDe('2026-12-24'), [1, 0.67, 0, 1, 0.5], 1), semanais: grupo(semanaisDe('2026-12-24'), [0.4, 1, 0.34, 0], 2), comunidade: { ...comum, total: 742, pessoas: 23, minha: 6, cumprida: false, recebeu: false } }));
  writeFileSync('previas/missoes-fim.png', await desenharMissoes({ moedas: 99999, gemas: 1234, diarias: grupo(diariasDe('2026-12-26'), [1, 1, 1, 1, 1], 1), semanais: grupo(semanaisDe('2027-01-05'), [1, 1, 1, 1], 2), comunidade: { ...comum, total: 1280, pessoas: 1, minha: 60, cumprida: true, recebeu: true } }));
  const k = (figura, naipe) => ({ figura, naipe });
  const jogos = { tesouro: { jogadas: 9, vitorias: 7, aberta: false }, blackjack: { jogadas: 3, vitorias: 1, aberta: true }, palavra: { jogadas: 0, vitorias: 0, aberta: false }, memoria: { jogadas: 5, vitorias: 1, aberta: false } };
  const cavadas = [{ casa: 6, pista: 'morno' }, { casa: 18, pista: 'quente' }, { casa: 20, pista: 'frio' }];
  const dia = { recebeu: 0, premio: 0, hoje: 24, limite: 60 };
  const cartas = Array(16).fill(null);
  for (const [n, f] of [[0, 'flor'], [6, 'flor'], [9, 'cassete'], [15, 'cassete'], [3, 'camera'], [12, 'tv']]) cartas[n] = f;
  writeFileSync('previas/memoria.png', await desenharMemoria({ ...dia, cartas, achadas: [0, 6, 9, 15], viradas: [3, 12], restam: 5, fim: null }));
  const todas = ['flor', 'lua', 'estrela', 'camera', 'controle', 'coracao', 'flor', 'tv', 'lua', 'cassete', 'camera', 'estrela', 'tv', 'coracao', 'controle', 'cassete'];
  writeFileSync('previas/memoria-fim.png', await desenharMemoria({ ...dia, cartas: todas, achadas: todas.map((_, n) => n), viradas: [], restam: 3, fim: 'ganhou', premio: 13, recebeu: 13 }));
  const tentadas = (certas, erradas) => [...[...certas].map((letra) => ({ letra, certa: true })), ...[...erradas].map((letra) => ({ letra, certa: false }))];
  writeFileSync('previas/palavra.png', await desenharPalavra({ ...dia, dica: 'Animais', casas: ['C', 'A', null, null, null, 'A', 'R', 'A'], faltaram: [], baloes: 4, tentadas: tentadas('CAR', 'OS'), fim: null }));
  writeFileSync('previas/palavra-fim.png', await desenharPalavra({ ...dia, dica: 'Comida', casas: [...'JABUTICABAS'], faltaram: [...'JABUTICABAS'].map((l) => 'JT'.includes(l)), baloes: 0, tentadas: tentadas('ABUICS', 'OEMNRL'), fim: 'perdeu' }));
  writeFileSync('previas/minigames.png', await desenharMenuDeJogos({ moedas: 1240, gemas: 3, hoje: 24, limite: 60, jogos }));
  writeFileSync('previas/tesouro.png', await desenharTesouro({ ...dia, cavadas, pas: 1, fim: null, bau: null }));
  writeFileSync('previas/tesouro-fim.png', await desenharTesouro({ ...dia, cavadas: [...cavadas, { casa: 14, pista: 'bau' }], pas: 0, fim: 'ganhou', bau: 14, premio: 15, recebeu: 15 }));
  writeFileSync('previas/blackjack.png', await desenharBlackjack({ ...dia, eu: [k('9', 'copas'), k('5', 'paus')], soma: 14, mesa: [k('K', 'ouros'), null], somaDaMesa: 10, fim: null }));
  writeFileSync('previas/blackjack-fim.png', await desenharBlackjack({ ...dia, eu: [k('2', 'copas'), k('A', 'espadas'), k('3', 'ouros'), k('4', 'paus'), k('10', 'espadas')], soma: 20, mesa: [k('Q', 'ouros'), k('8', 'paus')], somaDaMesa: 18, fim: 'ganhou', premio: 10, recebeu: 6 }));
}
