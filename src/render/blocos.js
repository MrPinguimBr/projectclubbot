// O conteúdo de cada bloco do perfil. Serve para todos os formatos de página.
import { CONQUISTAS } from './catalogo.js';
import { desenharMedalha } from './colecao.js';
import { encaixe, fotoOuLetra } from './enfeites.js';
import { fonte } from './fontes.js';
import { encurtar, quebrar } from './texto.js';

export function temConteudo(id, d) {
  return { sobre: d.perfil.sobre, ouvindo: d.perfil.ouvindo, jogando: d.perfil.jogando, links: d.perfil.links.length, top8: d.top8.length, depoimento: d.depoimento, clubes: d.clube, piclog: d.piclog, conquistas: d.conquistas?.length }[id];
}

export function montar(regua, id, d, { amigos, emblema, piclog }, t, w, corte) {
  const p = d.perfil;
  const passo = Math.round(t * 1.42);
  const f = fonte(p.fonteTexto, t);
  const paragrafo = (texto, max, recuo = 0) => {
    regua.font = f;
    const linhas = quebrar(regua, texto, w - recuo, max);
    return {
      altura: linhas.length * passo,
      desenhar(c, x, y) {
        c.font = f;
        linhas.forEach((l, i) => c.fillText(l, x + recuo, y + passo * (i + 0.76)));
      },
    };
  };
  if (id === 'vazio') return paragrafo('Perfil novinho em folha. Quando quiser dar uma cara para ele, use /editar.', 4);
  if (id === 'sobre') return paragrafo(p.sobre, Math.round(18 * corte));
  if (id === 'jogando') return paragrafo(p.jogando, 3);
  if (id === 'links') return paragrafo(p.links.map((l) => `🔗 ${l.rotulo}`).join('\n'), corte < 1 ? 3 : 6);
  if (id === 'ouvindo') {
    const recuo = 52;
    const corpo = paragrafo(p.ouvindo, 3, recuo);
    return {
      altura: Math.max(corpo.altura, 40),
      desenhar(c, x, y) {
        c.fillStyle = p.cores.destaque;
        [16, 30, 22, 36].forEach((h, i) => c.fillRect(x + i * 10, y + 38 - h, 7, h));
        c.fillStyle = p.cores.texto;
        corpo.desenhar(c, x, y);
      },
    };
  }
  if (id === 'depoimento') {
    const corpo = paragrafo(`“${d.depoimento.texto}”`, Math.round(16 * corte));
    return {
      altura: corpo.altura + passo,
      desenhar(c, x, y) {
        corpo.desenhar(c, x, y);
        c.fillStyle = p.cores.titulo;
        c.font = fonte(p.fonteTexto, t, true);
        c.textAlign = 'right';
        c.fillText(encurtar(c, d.depoimento.autor, w), x + w, y + corpo.altura + passo * 0.8);
      },
    };
  }
  if (id === 'clubes') {
    const lado = 72;
    const icone = emblema ? encaixe(emblema, Math.min(130, w * 0.4), lado) : { w: lado, h: lado };
    const recuo = icone.w + 18;
    return {
      altura: lado,
      desenhar(c, x, y) {
        c.font = f;
        const linhas = quebrar(c, d.clube.nome, w - recuo, 2);
        c.textBaseline = 'middle';
        linhas.forEach((l, i) => c.fillText(l, x + recuo, y + lado / 2 + (i - (linhas.length - 1) / 2) * passo));
        if (emblema) c.drawImage(emblema, x, y + (lado - icone.h) / 2, icone.w, icone.h);
        else fotoOuLetra(c, null, x, y, lado, d.clube.nome, p.cores, 0);
      },
    };
  }
  if (id === 'conquistas') {
    const cols = w < 300 ? 2 : 4;
    const lado = w / cols;
    const m = Math.min(96, lado - 8);
    const letra = Math.max(15, Math.min(18, t - 4));
    const linhaH = m + letra * 1.3 * 2 + 14;
    return {
      altura: Math.ceil(d.conquistas.length / cols) * linhaH - 8,
      desenhar(c, x, y) {
        d.conquistas.forEach((q, i) => {
          const px = x + lado * ((i % cols) + 0.5);
          const py = y + Math.floor(i / cols) * linhaH;
          desenharMedalha(c, q, px, py + m / 2, m);
          c.font = fonte(p.fonteTexto, letra);
          c.fillStyle = p.cores.texto;
          c.textAlign = 'center';
          quebrar(c, CONQUISTAS[q].nome, lado - 6, 2).forEach((l, k) => c.fillText(l, px, py + m + letra * (1.25 + k * 1.2)));
        });
      },
    };
  }
  if (id === 'piclog') {
    // Mostra a imagem inteira, sem cortar; se for alta demais ou faltar espaço, ela fica mais estreita e centralizada.
    const razao = piclog ? piclog.height / piclog.width : 0.6;
    const h = Math.max(24, Math.round(Math.min(w * razao, w * 0.8 * corte * Math.min(1, t / 21))));
    const lw = Math.min(w, h / razao);
    const legenda = p.legenda ? paragrafo(p.legenda, 2) : null;
    return {
      altura: h + (legenda ? legenda.altura + 8 : 0),
      desenhar(c, x, y) {
        c.save();
        c.beginPath(); c.roundRect(x + (w - lw) / 2, y, lw, h, Math.min(12, p.caixa.raio)); c.clip();
        if (piclog) c.drawImage(piclog, x + (w - lw) / 2, y, lw, h);
        else { c.fillStyle = p.cores.borda; c.fillRect(x, y, w, h); }
        c.restore();
        legenda?.desenhar(c, x, y + h + 8);
      },
    };
  }
  // Amigos: sempre 4 por fileira, em todos os temas.
  const cols = 4;
  const vao = w < 300 ? 8 : 14;
  const lado = Math.min(corte < 0.4 ? 72 : 130, (w - vao * (cols - 1)) / cols);
  const letra = w < 300 ? 14 : Math.max(15, Math.min(19, t - 3));
  const linhaH = lado + letra * 1.9;
  return {
    altura: Math.ceil(d.top8.length / cols) * linhaH - 4,
    desenhar(c, x, y) {
      const passoX = lado + (w - lado * cols) / (cols - 1);
      d.top8.forEach((a, i) => {
        const px = x + (i % cols) * passoX;
        const py = y + Math.floor(i / cols) * linhaH;
        fotoOuLetra(c, amigos[i], px, py, lado, a.nome, p.cores, Math.min(12, p.caixa.raio));
        c.font = fonte(p.fonteTexto, letra);
        c.fillStyle = p.cores.texto;
        c.textAlign = 'center';
        c.fillText(encurtar(c, a.nome, lado + vao - 4), px + lado / 2, py + lado + letra * 1.15);
      });
    },
  };
}
