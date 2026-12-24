import { ChannelType } from 'discord.js';

const MINUTO = 60_000;
export const XP_POR_MINUTO_EM_CALL = 10;

/**
 * Conta mensagens e tempo em call na memória e grava de minuto em minuto, em vez de ir ao banco a cada mensagem.
 * O texto das mensagens nunca é lido: o bot nem pede essa permissão ao Discord.
 */
export function criarContador({ s, config, avisar, agora = Date.now, sortear = () => 15 + Math.floor(Math.random() * 11) }) {
  let juntos = new Map(); // id -> { ficha, xp, mensagens, minutos, conversas, canal }
  const ultimoXp = new Map();
  const ficha = (m) => ({ id: m.id, nome: m.displayName, avatar: m.displayAvatarURL({ extension: 'png', size: 256, forceStatic: true }), entrouEm: m.joinedAt });
  function de(m) {
    if (!juntos.has(m.id)) juntos.set(m.id, { ficha: ficha(m), xp: 0, mensagens: 0, minutos: 0, conversas: 0, canal: null });
    return juntos.get(m.id);
  }

  function mensagem(msg) {
    if (msg.guildId !== config.guildId || msg.author.bot || msg.webhookId || msg.system || !msg.member) return;
    const g = de(msg.member);
    g.mensagens++;
    // O aviso de nível não entra em conversa privada, como a do suporte.
    if (msg.channel?.type !== ChannelType.PrivateThread) g.canal = msg.channel;
    // Uma mensagem por minuto dá XP: mandar várias seguidas não adianta.
    if (agora() - (ultimoXp.get(msg.author.id) ?? 0) < MINUTO) return;
    ultimoXp.set(msg.author.id, agora());
    g.xp += sortear();
    g.conversas++; // as missões contam igual ao XP
  }

  /** Conta um minuto para quem está em call de verdade: com companhia, ouvindo e fora do canal de ausentes. */
  function chamadas(servidor) {
    const salas = new Map();
    for (const v of servidor.voiceStates.cache.values()) {
      if (!v.channelId || v.channelId === servidor.afkChannelId || !v.member || v.member.user.bot || v.selfDeaf || v.serverDeaf) continue;
      if (!salas.has(v.channelId)) salas.set(v.channelId, []);
      salas.get(v.channelId).push(v);
    }
    for (const pessoas of salas.values()) {
      if (pessoas.length < 2) continue;
      for (const v of pessoas) {
        const g = de(v.member);
        g.minutos++;
        g.xp += XP_POR_MINUTO_EM_CALL;
        g.canal ??= v.channel;
      }
    }
  }

  /** Grava o que juntou e avisa quem subiu de nível. */
  async function gravar(servidor) {
    if (servidor) chamadas(servidor);
    const ganhos = juntos;
    juntos = new Map();
    for (const [id, t] of ultimoXp) if (agora() - t > MINUTO) ultimoXp.delete(id);
    for (const { id, nivel, premio } of await s.somarXp([...ganhos.values()])) await avisar(ganhos.get(id).canal, id, nivel, premio);
    for (const [id, g] of ganhos) if (g.conversas || g.minutos) await s.contarMissoes(id, { mensagens: g.conversas, call: g.minutos }).catch((erro) => console.error('[missões]', erro.message));
  }
  return { mensagem, gravar };
}
