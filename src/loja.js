// O que a loja vende e quanto cada coisa rende. Para vender algo novo, crie o tema ou a cor e ponha o preço aqui.
// Não mude os códigos: eles ficam no banco, nas compras. O que não tem preço é grátis.
import { CORES } from './cores.js';
import { TEMAS } from './render/catalogo.js';

export const PRECOS = {
  'tema:teatro': { gemas: 5 },
  'tema:fliperama': { moedas: 400 },
  'cor:menta': { moedas: 150 },
  'cor:algodao': { moedas: 150 },
  'cor:gelo': { moedas: 150 },
  'cor:rubi': { gemas: 2 },
  'cor:ouro': { gemas: 2 },
  'cor:noel': { moedas: 150 },
  'cor:pinheiro': { moedas: 150 },
  'cor:panetone': { moedas: 150 },
  'cor:champanhe': { moedas: 150 },
  'cor:fogos': { moedas: 150 },
  'cor:meianoite': { moedas: 150 },
  'cor:abobora': { moedas: 150 },
  'cor:fantasma': { moedas: 150 },
  'cor:zumbi': { moedas: 150 },
};
export const GANHOS = { moedasPorNivel: 100, niveisPorGema: 5, gemasPorConquista: 1, bonusDoDia: 20 };

export const nomeDoItem = (item) => {
  const [tipo, id] = item.split(':');
  return tipo === 'tema' ? `Tema ${TEMAS[id].nome}` : `Cor ${CORES[id].nome}`;
};
const conta = (n, um, varios) => `${n.toLocaleString('pt-BR')} ${n === 1 ? um : varios}`;
export const quantia = ({ moedas = 0, gemas = 0 }) => [moedas && conta(moedas, 'moeda', 'moedas'), gemas && conta(gemas, 'gema', 'gemas')].filter(Boolean).join(' e ');
export const itensDaLoja = (tipo) => Object.keys(PRECOS).filter((i) => i.startsWith(`${tipo}:`));

/** Prêmio por passar do nível `de` para o nível `ate`. */
export function premioDeNivel(de, ate) {
  const g = GANHOS.niveisPorGema;
  return { moedas: Math.max(0, ate - de) * GANHOS.moedasPorNivel, gemas: Math.max(0, Math.floor(ate / g) - Math.floor(de / g)) };
}
