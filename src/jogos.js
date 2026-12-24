// Regras dos minigames: contas puras, sem banco, sem Discord e sem desenho.
// Ninguém aposta moedas: perder não custa nada, e ganhar rende um prêmio com limite por dia.
// `sortear(n)` devolve um inteiro de 0 a n - 1.
import { PALAVRAS } from './palavras.js';

export const JOGOS = { tesouro: 'Caça ao tesouro', palavra: 'Palavra secreta', memoria: 'Jogo da memória', blackjack: 'Blackjack' };
export const LIMITE_POR_DIA = 60;
export const PREMIOS = { tesouro: 15, porPaSobrando: 3, palavra: 10, porBalaoSobrando: 1, memoria: 10, porErroSobrando: 1, blackjack: 10, vinteEUmDeCara: 15 };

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

function embaralhar(sortear, b = Array.from({ length: 52 }, (_, i) => i)) {
  for (let i = b.length - 1; i > 0; i--) { const j = sortear(i + 1); [b[i], b[j]] = [b[j], b[i]]; }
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

// ---------- jogo da memória ----------
export const LADO_MEMORIA = 4;
export const ERROS_MEMORIA = 8;
export const FIGURAS_MEMORIA = { estrela: 'estrela', coracao: 'coração', cassete: 'fita cassete', controle: 'controle', flor: 'flor', tv: 'televisão', lua: 'lua', camera: 'câmera' };
export const nomeDaCarta = (casa) => `${'ABCD'[casa % LADO_MEMORIA]}${Math.floor(casa / LADO_MEMORIA) + 1}`;

export const novaMemoria = (sortear) => ({
  cartas: embaralhar(sortear, Object.keys(FIGURAS_MEMORIA).flatMap((f) => [f, f])), achadas: [], viradas: [], erros: 0, vez: 0, fim: null, premio: 0,
});

/** Vira uma carta. Um par errado continua à vista até a próxima jogada. */
export function virar(e, casa) {
  if (e.fim || !Number.isInteger(casa) || casa < 0 || casa >= e.cartas.length || e.achadas.includes(casa)) return e;
  const primeira = e.viradas.length === 1 ? e.viradas[0] : null;
  if (primeira === casa) return e;
  const novo = { ...e, vez: e.vez + 1 };
  if (primeira === null) return { ...novo, viradas: [casa] };
  if (e.cartas[primeira] !== e.cartas[casa]) {
    const erros = e.erros + 1;
    return { ...novo, viradas: [primeira, casa], erros, fim: erros >= ERROS_MEMORIA ? 'perdeu' : null };
  }
  const achadas = [...e.achadas, primeira, casa];
  const ganhou = achadas.length === e.cartas.length;
  return { ...novo, achadas, viradas: [], fim: ganhou ? 'ganhou' : null, premio: ganhou ? PREMIOS.memoria + (ERROS_MEMORIA - e.erros) * PREMIOS.porErroSobrando : 0 };
}

/** Só as cartas achadas ou viradas têm figura; as outras vão como `null` até o fim. */
export const verMemoria = (e) => ({
  cartas: e.cartas.map((f, i) => (e.fim || e.achadas.includes(i) || e.viradas.includes(i) ? f : null)),
  achadas: e.achadas, viradas: e.viradas, restam: ERROS_MEMORIA - e.erros, vez: e.vez, fim: e.fim,
});

// ---------- palavra secreta ----------
export const BALOES = 6;
export const LETRAS = 'ABCDEFGHIJLMNOPQRSTUVXZ';
/** A letra sem acento, como nos botões: Ç vira C, Ã vira A. */
export const semAcento = (t) => t.normalize('NFD').replace(/\p{M}/gu, '').toUpperCase();
const TODAS = Object.entries(PALAVRAS).flatMap(([dica, lista]) => lista.map((palavra) => ({ palavra, dica })));

/** `anterior` é a última partida: a mesma palavra não sai duas vezes seguidas. */
export function novaPalavra(sortear, anterior) {
  const lista = TODAS.filter((x) => x.palavra !== anterior?.palavra);
  return { ...lista[sortear(lista.length)], tentadas: '', fim: null, premio: 0 };
}

const errosDaPalavra = (e) => [...e.tentadas].filter((l) => !semAcento(e.palavra).includes(l)).length;

export function tentar(e, letra) {
  if (e.fim || letra?.length !== 1 || !LETRAS.includes(letra) || e.tentadas.includes(letra)) return e;
  const novo = { ...e, tentadas: e.tentadas + letra };
  if ([...semAcento(e.palavra)].every((l) => novo.tentadas.includes(l))) {
    return { ...novo, fim: 'ganhou', premio: PREMIOS.palavra + (BALOES - errosDaPalavra(novo)) * PREMIOS.porBalaoSobrando };
  }
  return { ...novo, fim: errosDaPalavra(novo) >= BALOES ? 'perdeu' : null };
}

/** `casas` tem a letra com acento quando já apareceu, ou `null`. */
export function verPalavra(e) {
  const certa = semAcento(e.palavra);
  return {
    dica: e.dica, baloes: BALOES - errosDaPalavra(e), fim: e.fim,
    casas: [...e.palavra.normalize('NFC').toUpperCase()].map((l, i) => (e.fim || e.tentadas.includes(certa[i]) ? l : null)),
    faltaram: e.fim === 'perdeu' ? [...certa].map((l) => !e.tentadas.includes(l)) : [],
    tentadas: [...e.tentadas].map((letra) => ({ letra, certa: certa.includes(letra) })),
  };
}

/** O máximo que cada jogo rende em uma partida. */
export const PREMIO_MAXIMO = {
  tesouro: PREMIOS.tesouro + (PAS - 1) * PREMIOS.porPaSobrando, palavra: PREMIOS.palavra + BALOES * PREMIOS.porBalaoSobrando,
  memoria: PREMIOS.memoria + ERROS_MEMORIA * PREMIOS.porErroSobrando, blackjack: PREMIOS.vinteEUmDeCara,
};
