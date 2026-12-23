import { encaixe, fotoOuLetra } from './enfeites.js';
import { fonte } from './fontes.js';
import { encurtar } from './texto.js';

/**
 * Nome da pessoa com a etiqueta do clube ao lado, no maior tamanho que couber em `larg`.
 * Sem etiqueta própria, vale a foto do clube.
 */
export function nomeComEtiqueta(c, p, clube, larg, maior) {
  let t = maior;
  const marca = () => {
    if (!clube) return { w: 0, h: 0, vao: 0 };
    const h = Math.max(30, t * 0.9);
    const img = clube.etiqueta ?? clube.emblema;
    return { ...(img ? encaixe(img, Math.min(190, larg * 0.38), h) : { w: h, h }), vao: 14 };
  };
  const largNome = () => larg - marca().w - marca().vao;
  do c.font = fonte(p.fonteTitulo, t, true); while (c.measureText(p.nome).width > largNome() && (t -= 2) > 25);
  const nome = encurtar(c, p.nome, largNome());
  const w = c.measureText(nome).width;
  return {
    t,
    /** x é a esquerda; y é o meio da linha. */
    desenhar(x, y) {
      c.save();
      c.textBaseline = 'middle';
      c.textAlign = 'left';
      c.font = fonte(p.fonteTitulo, t, true);
      c.fillStyle = p.cores.titulo;
      c.fillText(nome, x, y);
      if (clube) {
        const m = marca();
        const mx = x + w + m.vao;
        const img = clube.etiqueta ?? clube.emblema;
        if (img) c.drawImage(img, mx, y - m.h / 2, m.w, m.h);
        else fotoOuLetra(c, null, mx, y - m.h / 2, m.h, clube.nome, p.cores, 0);
      }
      c.restore();
    },
  };
}
