import { createRequire } from 'node:module';
import path from 'node:path';
import { GlobalFonts } from '@napi-rs/canvas';
import { FONTES } from './catalogo.js';

const require = createRequire(import.meta.url);
let prontas = false;

export function carregarFontes() {
  if (prontas) return;
  const registrar = (arquivo, familia) => {
    if (!GlobalFonts.registerFromPath(arquivo, familia)) throw new Error(`Fonte não carregou: ${arquivo}`);
  };
  registrar(require.resolve('@expo-google-fonts/noto-color-emoji/400Regular/NotoColorEmoji_400Regular.ttf'), 'PC Emoji');
  for (const [id, f] of Object.entries(FONTES)) {
    const pasta = path.join(path.dirname(require.resolve(`@fontsource/${f.pacote}/package.json`)), 'files');
    for (const [sufixo, peso] of [['', f.base ?? 400], ...(f.peso ? [['-forte', f.peso]] : [])]) {
      registrar(path.join(pasta, `${f.pacote}-latin-${peso}-normal.woff2`), `PC ${id}${sufixo}`);
      try {
        registrar(path.join(pasta, `${f.pacote}-latin-ext-${peso}-normal.woff2`), `PC ${id}${sufixo} ext`);
      } catch {
        // Algumas fontes não têm o conjunto estendido; o português está todo no conjunto básico.
      }
    }
  }
  prontas = true;
}

/** Texto CSS da fonte, com o tamanho já compensado para todas parecerem iguais. */
export function fonte(id, tamanho, forte = false) {
  const f = FONTES[id];
  const nome = `PC ${id}${forte && f.peso ? '-forte' : ''}`;
  return `${Math.round(tamanho * f.escala)}px "${nome}", "${nome} ext", "PC inter", "PC Emoji", sans-serif`;
}
