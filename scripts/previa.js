// Desenha os temas com dados de exemplo: npm run previa
import { mkdirSync, writeFileSync } from 'node:fs';
import { TEMAS } from '../src/render/catalogo.js';
import { aplicarTema, perfilPadrao } from '../src/perfil.js';
import { desenharPerfil } from '../src/render/index.js';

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
    clubes: ['Clube do Vinil', 'Speedrun de Domingo', 'Caçadores de Fliperama', 'Zine Clube', 'Mais um', 'Outro'].slice(0, cheio ? 6 : 3).map((nome) => ({ nome, foto: null })),
    perfil, foto: null, fundo: null, avatar: null, visitas: 128,
    top8: nomes.map((nome) => ({ nome: cheio ? nome.repeat(4) : nome, avatar: null })),
    depoimento: { autor: 'Duda', texto: cheio ? longo(500) : 'Conheço faz anos e ainda não sei como essa pessoa dorme. Gente boa demais.' },
  });
  writeFileSync(`previas/${tema}${cheio ? '-cheio' : ''}.png`, png);
}
