// Baú diário e mega-baú: raridades, chances e prêmios. Contas puras.
// `peso` é a chance em cada 100. `chance` é a de vir gema junto, também em 100.
export const RARIDADES = {
  comum: { nome: 'Comum', cor: '#5fdc6e' }, raro: { nome: 'Raro', cor: '#5fc8f5' }, epico: { nome: 'Épico', cor: '#c77dff' },
  mitico: { nome: 'Mítico', cor: '#ff6f8f' }, lendario: { nome: 'Lendário', cor: '#ffd84a' }, ultralendario: { nome: 'Ultralendário', cor: '#ffffff' },
};
export const DIARIO = {
  comum: { peso: 50, moedas: [20, 40], gemas: [1, 1], chance: 5 },
  raro: { peso: 27, moedas: [40, 70], gemas: [1, 1], chance: 15 },
  epico: { peso: 13, moedas: [70, 120], gemas: [1, 1], chance: 40 },
  mitico: { peso: 6, moedas: [120, 200], gemas: [1, 2], chance: 100 },
  lendario: { peso: 3, moedas: [250, 400], gemas: [2, 3], chance: 100 },
  ultralendario: { peso: 1, moedas: [600, 1000], gemas: [5, 8], chance: 100 },
};
export const MEGA = {
  comum: { peso: 35, moedas: [120, 180], gemas: [1, 1], chance: 100 },
  raro: { peso: 28, moedas: [180, 260], gemas: [1, 2], chance: 100 },
  epico: { peso: 18, moedas: [260, 360], gemas: [2, 3], chance: 100 },
  mitico: { peso: 11, moedas: [380, 520], gemas: [3, 4], chance: 100 },
  lendario: { peso: 6, moedas: [600, 800], gemas: [5, 6], chance: 100 },
  ultralendario: { peso: 2, moedas: [1200, 1500], gemas: [10, 10], chance: 100 },
};
/** Dias seguidos até o mega-baú. */
export const SEQUENCIA = 5;

/** `sortear(n)` devolve um inteiro de 0 a n - 1. */
export function sortearBau(tabela, sortear) {
  let r = sortear(100);
  const raridade = Object.keys(tabela).find((id) => (r -= tabela[id].peso) < 0);
  const { moedas, gemas, chance } = tabela[raridade];
  const entre = ([a, b]) => a + sortear(b - a + 1);
  return { raridade, moedas: entre(moedas), gemas: sortear(100) < chance ? entre(gemas) : 0 };
}
