// O que pode aparecer em /missoes. Contas puras: a mesma data dá as mesmas missões para todo mundo.
// Cada opção é [quanto fazer, moedas]. `metrica` é o que o bot conta; veja quem chama `contarMissoes`.
const s = (n, um, varios) => `${n.toLocaleString('pt-BR')} ${n === 1 ? um : varios}`;
export const TEXTOS = {
  mensagens: (n) => `Mande ${s(n, 'mensagem', 'mensagens')}`,
  call: (n) => `Fique ${n >= 60 && n % 60 === 0 ? s(n / 60, 'hora', 'horas') : s(n, 'minuto', 'minutos')} em call`,
  jogos: (n) => `Jogue ${s(n, 'minigame', 'minigames')}`,
  vitorias: (n) => `Vença ${s(n, 'minigame', 'minigames')}`,
  recados: (n) => `Deixe ${s(n, 'recado', 'recados')}`,
  visitas: (n) => `Visite ${s(n, 'perfil', 'perfis')}`,
  bonus: (n) => (n === 1 ? 'Pegue o bônus na loja' : `Pegue o bônus ${n} vezes`),
  diarias: (n) => `Feche as diárias em ${s(n, 'dia', 'dias')}`,
};

export const GEMAS = { diarias: 1, semanais: 2 };
export const COMUNIDADE = { moedas: 100, gemas: 1, partes: 4 };

const DIARIAS = {
  mensagens: [[10, 15], [20, 25]], jogos: [[3, 15], [5, 20]], // estas duas saem todo dia
  call: [[15, 20], [30, 30]], vitorias: [[1, 15], [2, 20]], recados: [[1, 15], [2, 20]], visitas: [[2, 10], [3, 15]], bonus: [[1, 10], [1, 10]],
};
const SEMANAIS = {
  mensagens: [[100, 80], [150, 100]], jogos: [[20, 70], [25, 80]], call: [[180, 80], [240, 100]], vitorias: [[8, 70], [12, 90]],
  recados: [[5, 60], [7, 70]], visitas: [[8, 50], [10, 60]], diarias: [[3, 90], [4, 110]],
};
// `porPessoa` vezes quem participou na semana anterior dá a meta; `ajuda` é o mínimo para ganhar o prêmio.
const DA_COMUNIDADE = [
  { metrica: 'mensagens', porPessoa: 40, minimo: 300, ajuda: 10, texto: (n) => `Mandar ${s(n, 'mensagem', 'mensagens')}` },
  { metrica: 'jogos', porPessoa: 8, minimo: 60, ajuda: 3, texto: (n) => `Jogar ${s(n, 'minigame', 'minigames')}` },
  { metrica: 'call', porPessoa: 60, minimo: 300, ajuda: 20, texto: (n) => `Somar ${s(n, 'minuto', 'minutos')} em call` },
];

const DIA = 86_400_000;
const numeroDoDia = (dia) => Math.round(Date.parse(`${dia}T00:00:00Z`) / DIA);
const doNumero = (n) => new Date(n * DIA).toISOString().slice(0, 10);
export const somarDias = (dia, n) => doNumero(numeroDoDia(dia) + n);
/** A segunda-feira da semana. 1970-01-01 foi quinta. */
export const segundaDe = (dia) => somarDias(dia, -((numeroDoDia(dia) + 3) % 7));
const numeroDaSemana = (dia) => (numeroDoDia(segundaDe(dia)) + 3) / 7;

const montar = (lista, metrica, vez) => {
  const [alvo, moedas] = lista[metrica][vez % 2];
  return { metrica, alvo, moedas, texto: TEXTOS[metrica](alvo) };
};
const roda = (lista, inicio, quantas) => Array.from({ length: quantas }, (_, i) => lista[(inicio + i) % lista.length]);

/** Cinco por dia: mensagens, minigames e mais três que se revezam. */
export function diariasDe(dia) {
  const n = numeroDoDia(dia);
  return ['mensagens', 'jogos', ...roda(Object.keys(DIARIAS).slice(2), n * 3, 3)].map((m) => montar(DIARIAS, m, n));
}
export function semanaisDe(dia) {
  const n = numeroDaSemana(dia);
  return roda(Object.keys(SEMANAIS), n * 4, 4).map((m) => montar(SEMANAIS, m, n));
}
export const comunitariaDe = (dia) => DA_COMUNIDADE[numeroDaSemana(dia) % DA_COMUNIDADE.length];

/** A missão que já começou, mesmo que a lista mude no meio da semana. */
export const comunitariaPor = (metrica) => DA_COMUNIDADE.find((c) => c.metrica === metrica);

/** Cresce com o servidor, em números redondos. */
export const metaDaComunidade = (c, pessoas) => Math.ceil(Math.max(c.minimo, pessoas * c.porPessoa) / 10) * 10;
/** Ninguém cumpre sozinho: cada pessoa conta até um quarto da meta. */
export const tetoPorPessoa = (meta) => Math.ceil(meta / COMUNIDADE.partes);
