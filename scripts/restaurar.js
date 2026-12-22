import { existsSync, readFileSync } from 'node:fs';
import { abrirBanco } from '../src/banco/index.js';
import { restaurar } from '../src/banco/copia.js';
import { lerConfigBanco } from '../src/config.js';

if (existsSync('.env')) process.loadEnvFile('.env');
const arquivo = process.argv[2];
if (!arquivo) {
  console.error('Uso: npm run restaurar -- backups/arquivo.json.gz');
  process.exit(1);
}
const bd = await abrirBanco(lerConfigBanco());
try {
  await restaurar(bd, readFileSync(arquivo));
  console.log('Backup restaurado.');
} finally {
  await bd.fechar();
}
