// Uma edição de exemplo para as prévias, com fotos desenhadas aqui.
import { readFileSync } from 'node:fs';
import { createCanvas, loadImage } from '@napi-rs/canvas';

export const EDICAO = {
  capa: { titulo: 'Chegou o baú diário!', autor: 'Mr. Pinguim', legenda: 'Um ultralendário, feito de nuvem e arco-íris', foto: 'bau',
    texto: 'Pare tudo o que você está fazendo! Agora todo mundo do Project Club pode abrir um baú por dia, de graça. Tem comum, raro, épico, mítico, lendário e até o ultralendário.\n\nQuem abrir cinco dias seguidos ganha um mega-baú, cheio de moedas e gemas. Pular um dia recomeça a contagem.\n\nPara abrir o seu, use /bau-diario e torça bastante. Boa sorte!' },
  materia: { titulo: 'Tinta nova na loja', autor: 'Robbie', legenda: 'Latas fresquinhas', foto: 'latas',
    texto: 'A loja ganhou uma prateleira só para as festas. No Natal tem Noel, Pinheiro e Panetone, e para a virada chegaram três cores de Ano Novo.\n\nCada cor custa 150 moedas. Junte as suas nos minigames e nas missões!' },
  coluna: { titulo: 'Pergunte à staff', foto: null, texto: 'P: Como ganho moedas?\nR: Com missões, minigames, baús e subindo de nível.\n\nP: Posso criar um clube?\nR: Por enquanto só o dono cria, mas mande a sua ideia no suporte!\n\nP: O Robbie dorme?\nR: Só quando a gente reinicia.' },
  eventos: { texto: 'Sábado | Noite de filmes | Às 20h, na call. Traga pipoca!\nDia 31 | Festa de Ano Novo | Contagem regressiva com música\nJaneiro | Torneio de minigames', faixa: 'A missão da comunidade termina no domingo!', legenda: 'Ensaio dos fogos', foto: 'fogos' },
  verso: { titulo: 'Por dentro do Clube do Vinil', autor: 'Bia', legenda: 'O disco da semana', foto: 'vinil', texto: 'O Clube do Vinil começou com três pessoas e uma vitrola emprestada. Hoje a turma se reúne toda semana para mostrar discos que ninguém conhece.\n\nPara entrar, abra /clubes, procure o clube na lista e clique em participar.' },
  segredos: { titulo: 'O mapa do tesouro', foto: 'mapa', texto: 'Comece cavando pelo meio do mapa. Se der Frio, o baú está longe dali.\n\nGuarde as últimas pás para quando a pista esquentar.' },
  piadas: { texto: 'P: O que o pinguim foi fazer no banco?\nR: Congelar a conta!\nP: Qual é o jogo preferido do computador?\nR: Pega-vírus.\nP: Por que o disco foi ao médico?\nR: Porque estava arranhado.' },
};

export async function fotosDeExemplo() {
  const bau = await loadImage(readFileSync(new URL('../src/render/baus/ultralendario-aberto.webp', import.meta.url)));
  const cena = (a, b, fn) => {
    const c = createCanvas(1000, 700);
    const x = c.getContext('2d');
    const g = x.createLinearGradient(0, 0, 0, 700);
    g.addColorStop(0, a); g.addColorStop(1, b);
    x.fillStyle = g; x.fillRect(0, 0, 1000, 700);
    fn(x, (cor, px, py, r) => { x.fillStyle = cor; x.beginPath(); x.arc(px, py, r, 0, 7); x.fill(); });
    return c.toBuffer('image/png');
  };
  return {
    bau: cena('#1b2a6b', '#d9567a', (x, bola) => {
      for (let i = 0; i < 70; i++) bola('rgba(255,255,255,.8)', (i * 389) % 1000, (i * i * 53) % 560, 2 + (i % 4));
      bola('#eef4ff', 200, 1000, 480); bola('#ffffff', 760, 1050, 520);
      x.drawImage(bau, 270, 100, 460, 460 * (bau.height / bau.width));
    }),
    latas: cena('#f6d7a7', '#e2a46c', (x, bola) => {
      x.fillStyle = '#7a4a2b'; x.fillRect(0, 560, 1000, 140);
      [['#c62f2f', 300], ['#1f7a4d', 500], ['#e0b23c', 700]].forEach(([cor, px]) => {
        x.fillStyle = '#c9ced6'; x.fillRect(px - 80, 330, 160, 230);
        x.fillStyle = cor; x.fillRect(px - 80, 390, 160, 110);
        x.beginPath(); x.ellipse(px, 330, 80, 22, 0, 0, 7); x.fill();
        x.fillRect(px - 50, 335, 22, 90); bola(cor, px - 39, 425, 11);
      });
    }),
    fogos: cena('#0b1030', '#3b2a6b', (x, bola) => {
      [['#ffd23f', 300, 230, 170], ['#ff6b8b', 690, 180, 140], ['#6be3ff', 560, 400, 150]].forEach(([cor, px, py, r]) => {
        for (let k = 0; k < 18; k++) for (let d = 1; d <= 5; d++) bola(cor, px + Math.cos(k * 0.349) * r * d / 5, py + Math.sin(k * 0.349) * r * d / 5, 2 + d);
      });
      x.fillStyle = '#eaf2ff'; x.beginPath(); x.ellipse(500, 740, 700, 130, 0, 0, 7); x.fill();
    }),
    vinil: cena('#e9803f', '#b8412f', (x, bola) => {
      bola('#15161a', 500, 350, 270);
      for (let r = 120; r < 260; r += 14) { x.strokeStyle = 'rgba(255,255,255,.12)'; x.lineWidth = 3; x.beginPath(); x.arc(500, 350, r, 0, 7); x.stroke(); }
      bola('#ffd23f', 500, 350, 95); bola('#e9803f', 500, 350, 14);
    }),
    mapa: cena('#e9d3a0', '#d2b06d', (x) => {
      x.fillStyle = '#8fb58a'; x.beginPath(); x.ellipse(500, 350, 290, 230, 0.3, 0, 7); x.fill();
      x.strokeStyle = '#6b4a2b'; x.lineWidth = 14; x.setLineDash([34, 26]); x.beginPath(); x.moveTo(330, 520); x.quadraticCurveTo(380, 300, 560, 330); x.stroke();
      x.setLineDash([]); x.strokeStyle = '#c23b2a'; x.lineWidth = 26; x.beginPath(); x.moveTo(570, 230); x.lineTo(650, 310); x.moveTo(650, 230); x.lineTo(570, 310); x.stroke();
    }),
  };
}
