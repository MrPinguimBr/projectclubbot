const ID = /^\d{17,20}$/;

/** Lê e confere as variáveis de ambiente. Lança um erro com tudo o que falta. */
export function lerConfig(env = process.env) {
  const problemas = [];
  if (!env.DISCORD_TOKEN) problemas.push('DISCORD_TOKEN está vazio');
  for (const nome of ['GUILD_ID', 'STAFF_ROLE_ID', 'STAFF_CHANNEL_ID']) {
    if (!ID.test(env[nome] ?? '')) problemas.push(`${nome} precisa ser um ID do Discord (só números)`);
  }
  if (env.DONO_ID && !ID.test(env.DONO_ID)) problemas.push('DONO_ID precisa ser um ID do Discord (ou fique vazio)');
  if (!env.DATABASE_URL && !env.BANCO_LOCAL) problemas.push('preencha DATABASE_URL (nuvem) ou BANCO_LOCAL (no PC)');
  if (problemas.length) throw new Error(`Configuração incompleta:\n- ${problemas.join('\n- ')}`);
  return {
    token: env.DISCORD_TOKEN,
    guildId: env.GUILD_ID,
    staffRoleId: env.STAFF_ROLE_ID,
    staffChannelId: env.STAFF_CHANNEL_ID,
    donoId: env.DONO_ID || null, // vazio: vale o dono do servidor
    banco: lerConfigBanco(env),
  };
}

export function lerConfigBanco(env = process.env) {
  return env.DATABASE_URL ? { url: env.DATABASE_URL } : { pasta: env.BANCO_LOCAL };
}
