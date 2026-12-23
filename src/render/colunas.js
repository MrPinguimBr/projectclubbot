/**
 * Reparte os cartões entre colunas para a página ficar deitada, e não comprida.
 * itens: [{ alturas: [altura em cada coluna], coluna: 1 ou 2 }], na ordem escolhida pela pessoa.
 * inicios: onde cada coluna começa. `esquerda`: quantas delas ficam no lado "coluna 1" do editor.
 * Devolve a coluna de cada item. O lado escolhido vale, menos quando deixaria a página bem mais alta.
 */
export function repartir(itens, inicios, esquerda, vao) {
  const TROCA = 40; // quanto de altura a mais se aceita para respeitar o lado escolhido
  const n = inicios.length;
  const fundo = [...inicios];
  const usos = Array(n).fill(0);
  const atual = [];
  let melhor = { custo: Infinity, onde: [] };
  (function tentar(i, trocas) {
    const alto = Math.max(...fundo);
    if (alto + trocas * TROCA >= melhor.custo) return;
    if (i === itens.length) {
      // Um cartão sozinho embaixo do cabeçalho deixa um buraco do lado.
      const buraco = esquerda > 1 && usos.slice(0, esquerda).some(Boolean) && !usos.slice(0, esquerda).every(Boolean) ? 160 : 0;
      const custo = alto + trocas * TROCA + buraco + (alto - Math.min(...fundo)) * 0.1;
      if (custo < melhor.custo) melhor = { custo, onde: [...atual] };
      return;
    }
    const { alturas, coluna } = itens[i];
    for (let k = 0; k < n; k++) {
      const antes = fundo[k];
      fundo[k] += alturas[k] + vao; usos[k]++; atual.push(k);
      tentar(i + 1, trocas + ((k < esquerda) === (coluna !== 2) ? 0 : 1));
      fundo[k] = antes; usos[k]--; atual.pop();
    }
  })(0, 0);
  return melhor.onde;
}
