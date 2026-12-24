// O quadro de missões: um mural de cortiça com as diárias, as semanais e a missão da comunidade.
// O Discord mostra a imagem com cerca de um terço do tamanho, então nenhuma letra tem menos de 32.
import { createCanvas } from '@napi-rs/canvas';
import { bola, cx, pinta } from './artes.js';
import { carregarFontes, fonte } from './fontes.js';
import { desenharIcone, numero } from './progresso.js';

const L = 1600;
const A = 1060;
const TINTA = '#33241a';
const VERDE = '#2c8a4b';

export async function desenharMissoes(v) {
  carregarFontes();
  const tela = createCanvas(L, A);
  const c = tela.getContext('2d');
  c.textBaseline = 'middle';
  const com = (fn) => { c.save(); fn(); c.restore(); };
  const escrever = (t, x, y, f, cor, lado = 'left') => { c.font = f; c.fillStyle = cor; c.textAlign = lado; c.fillText(t, x, y); };
  const sombra = (forca, y) => { c.shadowColor = 'rgba(50,25,5,.45)'; c.shadowBlur = forca; c.shadowOffsetY = y; };
  const alfinete = (x, y, cor) => { com(() => { sombra(6, 5); bola(c, x, y, 16); pinta(c, cor); }); bola(c, x - 5, y - 5, 5); pinta(c, 'rgba(255,255,255,.7)'); };
  /** Escreve ícone e valor terminando em x. Devolve onde começou. */
  const valor = (qual, n, x, y, tam, cor) => {
    c.font = fonte('inter', tam, true);
    const w = c.measureText(numero(n)).width;
    escrever(numero(n), x, y, fonte('inter', tam, true), cor, 'right');
    desenharIcone(c, qual, x - w - tam * 0.85, y, tam * 1.35);
    return x - w - tam * 1.7;
  };
  const barra = (x, y, w, h, parte, cor) => {
    cx(c, x, y, w, h, h / 2); pinta(c, 'rgba(60,35,15,.18)');
    if (parte > 0) { cx(c, x, y, Math.max(h, w * Math.min(1, parte)), h, h / 2); pinta(c, cor); }
  };
  const visto = (x, y, r) => {
    bola(c, x, y, r); pinta(c, VERDE);
    c.strokeStyle = '#ffffff'; c.lineWidth = r * 0.3; c.lineCap = 'round'; c.lineJoin = 'round';
    c.beginPath(); c.moveTo(x - r * 0.45, y + r * 0.05); c.lineTo(x - r * 0.1, y + r * 0.4); c.lineTo(x + r * 0.5, y - r * 0.35); c.stroke();
  };

  // ---------- mural ----------
  c.fillStyle = '#6e4322'; c.fillRect(0, 0, L, A);
  cx(c, 22, 22, L - 44, A - 44, 14); pinta(c, '#c99763');
  com(() => {
    c.clip();
    for (let i = 0; i < 1500; i++) { c.fillStyle = i % 3 ? 'rgba(110,65,30,.20)' : 'rgba(255,225,175,.28)'; bola(c, (i * 379.7) % L, (i * 613.3) % A, 2 + (i % 4)); c.fill(); }
  });

  // ---------- topo ----------
  com(() => { sombra(12, 6); cx(c, 56, 48, 420, 104, 14); pinta(c, TINTA); });
  escrever('Missões', 266, 102, fonte('cartaz', 80), '#ffd23f', 'center');
  com(() => { sombra(12, 6); cx(c, L - 56 - 510, 56, 510, 88, 44); pinta(c, TINTA); });
  valor('moedas', v.moedas, valor('gemas', v.gemas, L - 96, 101, 44, '#ffffff') - 26, 101, 44, '#ffffff');

  // ---------- diárias e semanais ----------
  const folha = (x, titulo, grupo, papel, cor, pino) => {
    const [y, w, h] = [186, 728, 600];
    com(() => { sombra(16, 8); cx(c, x, y, w, h, 10); pinta(c, papel); });
    alfinete(x + w / 2, y + 6, pino);
    escrever(titulo, x + 32, y + 62, fonte('cartaz', 58), cor);
    if (grupo.fechou) { visto(x + w - 58, y + 62, 28); escrever('Completas', x + w - 98, y + 62, fonte('inter', 35, true), VERDE, 'right'); }
    else escrever('Todas:', valor('gemas', grupo.gemas, x + w - 32, y + 62, 40, cor) - 6, y + 62, fonte('inter', 36, true), cor, 'right');
    const alto = (h - 118) / grupo.lista.length;
    grupo.lista.forEach((q, i) => {
      const t = y + 106 + i * alto;
      c.fillStyle = 'rgba(60,35,15,.16)'; c.fillRect(x + 32, t, w - 64, 3);
      const meio = t + alto / 2;
      com(() => {
        if (q.feita) c.globalAlpha = 0.55;
        escrever(q.texto, x + 32, meio - 17, fonte('inter', 35, true), TINTA);
        valor('moedas', q.moedas, x + w - 32 - (q.feita ? 70 : 0), meio - 17, 38, TINTA);
      });
      if (q.feita) visto(x + w - 58, meio - 17, 24);
      barra(x + 32, meio + 16, 500, 18, q.valor / q.alvo, q.feita ? VERDE : cor);
      escrever(`${numero(q.valor)}/${numero(q.alvo)}`, x + w - 32, meio + 26, fonte('inter', 32), TINTA, 'right');
    });
  };
  folha(56, 'Diárias', v.diarias, '#fff3c4', '#b5540e', '#d62f2f');
  folha(816, 'Semanais', v.semanais, '#dcebfa', '#1c5a96', '#f0b429');

  // ---------- comunidade ----------
  const k = v.comunidade;
  const [x, y, w, h] = [56, 818, L - 112, 188];
  com(() => { sombra(16, 8); cx(c, x, y, w, h, 10); pinta(c, '#fffaf0'); });
  alfinete(x + 26, y + 26, '#3f8a45'); alfinete(x + w - 26, y + 26, '#3f8a45');
  escrever('Comunidade', x + 58, y + 50, fonte('cartaz', 50), '#7a2f86');
  c.font = fonte('cartaz', 50);
  escrever(k.texto, x + 58 + c.measureText('Comunidade').width + 28, y + 52, fonte('inter', 38, true), TINTA);
  if (k.recebeu) visto(x + w - 88, y + 52, 28);
  valor('moedas', k.moedas, valor('gemas', k.gemas, x + w - 58 - (k.recebeu ? 78 : 0), y + 52, 40, TINTA) - 20, y + 52, 40, TINTA);
  barra(x + 58, y + 90, w - 116, 32, k.total / k.meta, k.cumprida ? VERDE : '#a64fb4');
  escrever(k.cumprida ? 'Cumprida!' : `${numero(k.total)} de ${numero(k.meta)}`, x + 58, y + 154, fonte('inter', 36, true), k.cumprida ? VERDE : TINTA);
  const sua = k.recebeu ? 'Você ajudou!' : k.minha >= k.ajuda ? `Você já ajudou: ${numero(k.minha)}` : `Sua parte: ${numero(k.minha)} de ${k.ajuda}`;
  escrever(`${numero(k.pessoas)} ${k.pessoas === 1 ? 'pessoa ajudando' : 'pessoas ajudando'}  ·  ${sua}`, x + w - 58, y + 154, fonte('inter', 35), TINTA, 'right');
  return tela.encode('png');
}
