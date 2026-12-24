// As imagens ficam fora da memória que o Node vigia, e ele demora a soltá-las. No plano de 512 MB, isso derrubaria o bot.
import { setFlagsFromString } from 'node:v8';
import { runInNewContext } from 'node:vm';

const LIMITE = 300 * 1024 * 1024;
setFlagsFromString('--expose-gc');
const limpar = runInNewContext('gc');

/** Depois de um desenho: solta as imagens que ninguém usa mais, só quando a memória está alta. */
export function aliviarMemoria() {
  if (process.memoryUsage.rss() > LIMITE) limpar();
}
