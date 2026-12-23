const ID = /^\d{17,20}$/;

/** Lê e confere as variáveis de ambiente. Lança um erro com tudo o que falta. */
export function lerConfig(env = process.env) {
  const problemas = [];
  if (!env.DISCORD_TOKEN) problemas.push('DISCORD_TOKEN está vazio');
  for (const nome of ['GUILD_ID', 'STAFF_ROLE_ID', 'STAFF_CHANNEL_ID']) {
    if (!ID.test(env[nome] ?? '')) problemas.push(`${nome} precisa ser um ID do Discord (só números)`);
  }
  if (env.DONO_ID && !ID.test(env.DONO_ID)) problemas.push('DONO_ID precisa ser um ID do Discord (ou fique vazio)');
  if (env.PAINEL_URL && !lerUrl(env.PAINEL_URL)) problemas.push('PAINEL_URL precisa ser um endereço como https://painelrobbie.shardweb.app');
  if (!env.DATABASE_URL && !env.BANCO_LOCAL) problemas.push('preencha DATABASE_URL (nuvem) ou BANCO_LOCAL (no PC)');
  if (problemas.length) throw new Error(`Configuração incompleta:\n- ${problemas.join('\n- ')}`);
  return {
    token: env.DISCORD_TOKEN,
    guildId: env.GUILD_ID,
    staffRoleId: env.STAFF_ROLE_ID,
    staffChannelId: env.STAFF_CHANNEL_ID,
    donoId: env.DONO_ID || null, // vazio: vale o dono do servidor
    painel: lerConfigPainel(env),
    banco: lerConfigBanco(env),
  };
}

function lerUrl(texto) {
  try {
    const u = new URL(texto);
    const local = ['localhost', '127.0.0.1'].includes(u.hostname);
    return u.protocol === 'https:' || (local && u.protocol === 'http:') ? u.origin : null;
  } catch {
    return null;
  }
}

/** O painel é opcional: sem estas variáveis, o bot funciona igual. */
function lerConfigPainel(env) {
  const nuvem = Boolean(env.DATABASE_URL);
  return {
    url: lerUrl(env.PAINEL_URL ?? '') ?? (nuvem ? null : 'http://localhost:3000'),
    segredo: env.DISCORD_CLIENT_SECRET || null,
    porta: Number(env.PORT) || (nuvem ? 80 : 3000),
    endereco: nuvem ? '0.0.0.0' : '127.0.0.1',
  };
}

export function lerConfigBanco(env = process.env) {
  return env.DATABASE_URL ? { url: env.DATABASE_URL } : { pasta: env.BANCO_LOCAL };
}
