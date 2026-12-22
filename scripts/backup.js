import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { abrirBanco } from '../src/banco/index.js';
import { exportar } from '../src/banco/copia.js';
import { lerConfigBanco } from '../src/config.js';

if (existsSync('.env')) process.loadEnvFile('.env');
const bd = await abrirBanco(lerConfigBanco());
try {
  mkdirSync('backups', { recursive: true, mode: 0o700 });
  const nome = `backups/projectclubbot-${new Date().toISOString().replace(/[:.]/g, '-')}.json.gz`;
  writeFileSync(nome, await exportar(bd), { mode: 0o600 });
  console.log(`Backup salvo em ${nome}. Ele tem dados pessoais: não publique.`);
} finally {
  await bd.fechar();
}
