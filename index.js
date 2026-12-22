import { existsSync } from 'node:fs';

if (existsSync('.env')) process.loadEnvFile('.env');
const { iniciar } = await import('./src/iniciar.js');
await iniciar();
