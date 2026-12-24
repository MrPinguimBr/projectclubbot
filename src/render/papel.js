// A foto de fundo enviada pela pessoa, tratada para parecer parte do tema.
import { createCanvas } from '@napi-rs/canvas';
import { tratar } from './banner.js';
import { corSobre } from '../perfil.js';
import { TEMAS } from './catalogo.js';
import { desenharEstampa } from './enfeites.js';

/** Mesmo tom e textura do banner, mais a cor e a estampa do fundo do tema. Devolve um canvas de w por h. */
export function papelDeParede(img, w, h, p) {
  const { banner, veu } = TEMAS[p.tema];
  // O brilho de vidro só faz sentido em uma peça pequena.
  const tela = tratar(img, w, h, p, { ...banner, efeito: banner.efeito === 'vidro' ? undefined : banner.efeito, tinta: Math.max(0.2, banner.tinta ?? 0) }, true);
  const c = tela.getContext('2d');
  // Puxa os brancos (tema escuro) ou os pretos (tema claro) para a cor do tema, senão eles viram cinza.
  if (banner.efeito !== 'reticula') {
    const escuro = corSobre(p.fundo.cor) === '#ffffff' && corSobre(p.cores.caixa) === '#ffffff';
    c.globalCompositeOperation = escuro ? 'multiply' : 'screen';
    c.globalAlpha = escuro ? 0.6 : 0.3;
    c.fillStyle = banner.cor ?? p.cores.destaque;
    c.fillRect(0, 0, w, h);
    c.globalCompositeOperation = 'source-over';
  }
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, p.fundo.cor);
  g.addColorStop(1, p.fundo.tipo === 'degrade' ? p.fundo.cor2 : p.fundo.cor);
  c.globalAlpha = veu;
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
  // A estampa vai em uma folha à parte: assim as peças que se cruzam não somam.
  if (p.fundo.tipo === 'padrao') {
    const folha = createCanvas(w, h);
    desenharEstampa(folha.getContext('2d'), w, h, p.fundo);
    c.globalAlpha = 0.45;
    c.drawImage(folha, 0, 0);
  }
  c.globalAlpha = 1;
  return tela;
}
