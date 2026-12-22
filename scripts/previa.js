// Desenha os temas com dados de exemplo: npm run previa
import { mkdirSync, writeFileSync } from 'node:fs';
import { TEMAS } from '../src/render/catalogo.js';
import { aplicarTema, perfilPadrao } from '../src/perfil.js';
import { createCanvas } from '@napi-rs/canvas';
import { carregarFontes, fonte } from '../src/render/fontes.js';
import { desenharPerfil } from '../src/render/index.js';

const exemplo = createCanvas(220, 72);
{
  const x = exemplo.getContext('2d');
  carregarFontes();
  x.fillStyle = '#ffd23f'; x.beginPath(); x.roundRect(2, 2, 216, 68, 16); x.fill();
  x.strokeStyle = '#111111'; x.lineWidth = 4; x.stroke();
  x.fillStyle = '#111111'; x.font = fonte('cartaz', 44); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('VINIL', 110, 38);
}
const etiqueta = exemplo.toBuffer('image/png');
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
    ouvindo: cheio ? longo(80) : 'uma demo gravada em garagem',
    jogando: cheio ? longo(80) : 'um RPG de 1998 pela terceira vez',
    links: [{ rotulo: 'Meu canal', url: 'https://example.com/' }],
  }, tema);
  const nomes = ['Bia', 'Caio', 'Duda', 'Enzo 🎮', 'Fernanda Lima', 'Gui', 'Hel', 'Ivo'];
  const png = await desenharPerfil({
    clube: { nome: cheio ? 'W'.repeat(32) : 'Clube do Vinil', foto: null, etiqueta },
    perfil, foto: null, fundo: null, avatar: null, visitas: 128,
    top8: nomes.map((nome) => ({ nome: cheio ? nome.repeat(4) : nome, avatar: null })),
    depoimento: { autor: 'Duda', texto: cheio ? longo(500) : 'Conheço faz anos e ainda não sei como essa pessoa dorme. Gente boa demais.' },
  });
  writeFileSync(`previas/${tema}${cheio ? '-cheio' : ''}.png`, png);
}
