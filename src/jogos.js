// Regras dos minigames: contas puras, sem banco, sem Discord e sem desenho.
// Ninguém aposta moedas: perder não custa nada, e ganhar rende um prêmio com limite por dia.
// `sortear(n)` devolve um inteiro de 0 a n - 1.
export const JOGOS = { tesouro: 'Caça ao tesouro', blackjack: 'Blackjack' };
export const LIMITE_POR_DIA = 60;
export const PREMIOS = { tesouro: 15, porPaSobrando: 3, blackjack: 10, vinteEUmDeCara: 15 };

// ---------- caça ao tesouro ----------
export const LADO = 5;
export const PAS = 4;
export const PISTAS = { pelando: 'Pelando', quente: 'Quente', morno: 'Morno', frio: 'Frio' };
export const nomeDaCasa = (casa) => `${'ABCDE'[casa % LADO]}${Math.floor(casa / LADO) + 1}`;

/** Passos entre duas casas, andando reto (sem diagonal). */
export const passos = (a, b) => Math.abs((a % LADO) - (b % LADO)) + Math.abs(Math.floor(a / LADO) - Math.floor(b / LADO));
export function pista(casa, bau) {
  const d = passos(casa, bau);
  return d <= 1 ? 'pelando' : d === 2 ? 'quente' : d <= 4 ? 'morno' : 'frio';
}

export const novoTesouro = (sortear) => ({ bau: sortear(LADO * LADO), cavadas: [], fim: null, premio: 0 });

export function cavar(e, casa) {
  if (e.fim || !Number.isInteger(casa) || casa < 0 || casa >= LADO * LADO || e.cavadas.includes(casa)) return e;
  const cavadas = [...e.cavadas, casa];
  if (casa === e.bau) return { ...e, cavadas, fim: 'ganhou', premio: PREMIOS.tesouro + (PAS - cavadas.length) * PREMIOS.porPaSobrando };
  return { ...e, cavadas, fim: cavadas.length >= PAS ? 'perdeu' : null };
}

/** O que pode aparecer na tela. O lugar do baú só sai daqui quando a partida acaba. */
export const verTesouro = (e) => ({
  cavadas: e.cavadas.map((casa) => ({ casa, pista: casa === e.bau ? 'bau' : pista(casa, e.bau) })),
  pas: PAS - e.cavadas.length, fim: e.fim, bau: e.fim ? e.bau : null,
});

// ---------- blackjack ----------
// Carta: número de 0 a 51. O naipe é a parte inteira por 13; a figura é o resto.
const FIGURAS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const NAIPES = ['espadas', 'copas', 'ouros', 'paus'];
export const lerCarta = (n) => ({ figura: FIGURAS[n % 13], naipe: NAIPES[Math.floor(n / 13)] });

/** Melhor soma da mão: o ás vale 11 quando cabe, senão 1. */
export function somaDaMao(mao) {
  const soma = mao.reduce((t, n) => t + Math.min(10, (n % 13) + 1), 0);
  return mao.some((n) => n % 13 === 0) && soma + 10 <= 21 ? soma + 10 : soma;
}

function embaralhar(sortear) {
  const b = Array.from({ length: 52 }, (_, i) => i);
  for (let i = 51; i > 0; i--) { const j = sortear(i + 1); [b[i], b[j]] = [b[j], b[i]]; }
  return b;
}

const deCara = (mao) => mao.length === 2 && somaDaMao(mao) === 21;

function encerrar(e) {
  const [eu, mesa] = [somaDaMao(e.eu), somaDaMao(e.mesa)];
  const fim = eu > 21 ? 'estourou'
    : deCara(e.eu) !== deCara(e.mesa) ? (deCara(e.eu) ? 'ganhou' : 'perdeu')
      : mesa > 21 || eu > mesa ? 'ganhou' : eu === mesa ? 'empate' : 'perdeu';
  const premio = fim !== 'ganhou' ? 0 : deCara(e.eu) ? PREMIOS.vinteEUmDeCara : PREMIOS.blackjack;
  return { ...e, fim, premio };
}

export function novoBlackjack(sortear) {
  const b = embaralhar(sortear);
  const e = { eu: [b.pop(), b.pop()], mesa: [b.pop(), b.pop()], baralho: b, fim: null, premio: 0 };
  return deCara(e.eu) || deCara(e.mesa) ? encerrar(e) : e;
}

export function pedir(e) {
  if (e.fim) return e;
  const baralho = [...e.baralho];
  const novo = { ...e, eu: [...e.eu, baralho.pop()], baralho };
  const soma = somaDaMao(novo.eu);
  return soma > 21 ? encerrar(novo) : soma === 21 ? parar(novo) : novo;
}

/** O Robbie compra até ter 17 ou mais. */
export function parar(e) {
  if (e.fim) return e;
  const [baralho, mesa] = [[...e.baralho], [...e.mesa]];
  while (somaDaMao(mesa) < 17) mesa.push(baralho.pop());
  return encerrar({ ...e, baralho, mesa });
}

/** O que pode aparecer na tela. A segunda carta do Robbie fica `null` até a partida acabar. */
export function verBlackjack(e) {
  const mesa = e.fim ? e.mesa : [e.mesa[0]];
  return { eu: e.eu.map(lerCarta), soma: somaDaMao(e.eu), mesa: [...mesa.map(lerCarta), ...(e.fim ? [] : [null])], somaDaMesa: somaDaMao(mesa), deCara: deCara(e.eu), fim: e.fim };
}
