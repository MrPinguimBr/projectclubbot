// Cargos de estrelas por nível. O primeiro item é o de baixo. Cada um vale do seu nível até o próximo começar.
// `forma`: v é estrela vazia, c é cheia e x é a do meio, diferente das outras.
export const FAIXAS = [
  { nivel: 1, forma: 'v', exemplo: '(☆)' }, { nivel: 5, forma: 'c', exemplo: '(★)' }, { nivel: 10, forma: 'cc', exemplo: '(★★)' },
  { nivel: 21, forma: 'ccc', exemplo: '(★★★)' }, { nivel: 40, forma: 'cccc', exemplo: '(★★★★)' }, { nivel: 60, forma: 'vccc', exemplo: '(☆★★★)' },
  { nivel: 80, forma: 'vvccc', exemplo: '(☆☆★★★)' }, { nivel: 91, forma: 'vvvcc', exemplo: '(☆☆☆★★)' }, { nivel: 96, forma: 'vvvvc', exemplo: '(☆☆☆☆★)' },
  { nivel: 100, forma: 'vvvvv', exemplo: '(☆☆☆☆☆)' }, { nivel: 200, forma: 'vvxvv', exemplo: '(☆☆✯☆☆)' },
];

const VAZIAS = '☆✩✰⚝⭒';
const CHEIAS = '★✭✮✯✪✫✬✱✲✳✴✵⭐⭑🟉🟊';
/** Lê o desenho de um nome como "(✩✩★)". Devolve null se tiver qualquer outra coisa escrita. */
export function lerForma(nome) {
  const letras = [...nome.replace(/[\s()（）\u200b-\u200d\ufe0e\ufe0f]/g, '')];
  if (!letras.length || !letras.every((l) => VAZIAS.includes(l) || CHEIAS.includes(l))) return null;
  const forma = letras.map((l) => (VAZIAS.includes(l) ? 'v' : 'c')).join('');
  const [a, b, meio, d, e] = letras;
  if (letras.length === 5 && [a, b, d, e].every((l) => l === a && VAZIAS.includes(l)) && meio !== a) return 'vvxvv';
  return forma;
}
