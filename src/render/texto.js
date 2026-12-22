const letras = new Intl.Segmenter('pt-BR', { granularity: 'grapheme' });
export const separar = (t) => [...letras.segment(t)].map((s) => s.segment);

export function encurtar(ctx, texto, largura) {
  if (ctx.measureText(texto).width <= largura) return texto;
  const partes = separar(texto);
  while (partes.length && ctx.measureText(partes.join('').trimEnd() + '…').width > largura) partes.pop();
  return partes.join('').trimEnd() + '…';
}

export function quebrar(ctx, texto, largura, maxLinhas = Infinity) {
  const linhas = [];
  for (const paragrafo of texto.split('\n')) {
    let atual = '';
    for (const palavra of paragrafo.split(' ')) {
      const junto = atual ? `${atual} ${palavra}` : palavra;
      if (ctx.measureText(junto).width <= largura) { atual = junto; continue; }
      if (atual) linhas.push(atual);
      atual = '';
      // Palavra maior que a linha: corta entre letras, sem partir emoji nem acento.
      for (const l of separar(palavra)) {
        if (atual && ctx.measureText(atual + l).width > largura) { linhas.push(atual); atual = ''; }
        atual += l;
      }
    }
    linhas.push(atual);
  }
  if (linhas.length <= maxLinhas) return linhas;
  const corte = linhas.slice(0, maxLinhas);
  corte[maxLinhas - 1] = encurtar(ctx, `${corte[maxLinhas - 1]} ${linhas[maxLinhas]} ${' '.repeat(80)}.`, largura);
  return corte;
}
