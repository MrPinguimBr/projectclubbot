import { readFileSync } from 'node:fs';
import { Client, Events, GatewayIntentBits } from 'discord.js';
import { abrirBanco } from './banco/index.js';
import { lerConfig } from './config.js';
import { COMANDOS } from './discord/comandos.js';
import { criarGaleria } from './discord/galeria.js';
import { criarInteracoes } from './discord/interacoes.js';
import { seguro } from './discord/telas.js';
import { quantia } from './loja.js';
import { criarCores } from './discord/cores.js';
import { criarControleDeMusica } from './discord/jukebox.js';
import { criarEntrada } from './discord/entrada.js';
import { criarEstrelas } from './discord/estrelas.js';
import { criarContador } from './discord/niveis.js';
import { criarProjectNet } from './discord/projectnet.js';
import { criarStaff, leConteudo } from './discord/staff.js';
import { criarSuporte } from './discord/suporte.js';
import { criarPainel } from './painel/index.js';
import { carregarFontes } from './render/fontes.js';
import { criarServicos } from './servicos/index.js';

const { version: versao } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));

export async function iniciar() {
  let config;
  try {
    config = lerConfig();
  } catch (erro) {
    console.error(erro.message);
    process.exitCode = 1;
    return;
  }
  carregarFontes();
  const bd = await abrirBanco(config.banco);
  const s = criarServicos(bd);

  // Os comandos com ponto precisam ler a mensagem. Sem a permissão, o resto do bot funciona igual.
  const comConteudo = await leConteudo(config.token);
  const cliente = new Client({
    intents: [...(comConteudo ? [GatewayIntentBits.MessageContent] : []), GatewayIntentBits.Guilds, GatewayIntentBits.GuildMembers, GatewayIntentBits.GuildMessages, GatewayIntentBits.GuildVoiceStates],
    // Nada escrito por membros consegue marcar alguém.
    allowedMentions: { parse: [] },
  });

  async function avisarStaff(mensagem) {
    try {
      const canal = await cliente.channels.fetch(config.staffChannelId);
      await canal.send(mensagem);
    } catch (erro) {
      console.error('[staff] não consegui escrever no canal da staff:', erro.message);
    }
  }

  const galeria = criarGaleria(s);
  const projectNet = criarProjectNet({ s, acharCanal: (id) => cliente.channels.fetch(id) });
  const musica = criarControleDeMusica({ s });
  const estrelas = criarEstrelas({ s });
  const contador = criarContador({
    s, config,
    async avisar(canal, id, nivel, premio) {
      const cargo = await estrelas.subir(cliente.guilds.cache.get(config.guildId), id, nivel).catch((erro) => { console.error('[estrelas]', erro.message); return null; });
      await canal?.send(`🎉 <@${id}> subiu para o **nível ${nivel}**!${premio ? ` Ganhou ${quantia(premio)}.` : ''}${cargo ? ` Cargo novo: <@&${cargo.id}>` : ''}`).catch(() => {});
    },
  });
  const cores = criarCores({ s });
  const entrada = criarEntrada({ s });
  const suporte = criarSuporte({ s, avisarStaff, acharCanal: (id) => cliente.channels.fetch(id) });
  const staff = criarStaff({ s, galeria, config });
  await staff.carregarFonte().catch((erro) => console.error('[staff] fonte:', erro.message));
  const tratar = criarInteracoes({ staff, s, galeria, config, avisarStaff, projectNet, musica, cores, suporte, entrada, estrelas });

  const painel = criarPainel({
    s, galeria, ...config.painel,
    donoId: () => config.donoId ?? cliente.guilds.cache.get(config.guildId)?.ownerId ?? null,
    appId: () => cliente.application?.id ?? null,
  });
  // Se a porta não abrir, só o painel fica fora: o bot continua.
  painel.on('error', (erro) => console.error('[painel] não abriu:', erro.message));
  painel.listen(config.painel.porta, config.painel.endereco, () => console.log(`[painel] no ar em ${config.painel.url ?? `porta ${config.painel.porta} (falta PAINEL_URL)`}`));

  const seguroDeErro = (nome, fn) => (...args) => fn(...args).catch((erro) => console.error(`[${nome}]`, erro.message));
  const doServidor = (m) => m.guild.id === config.guildId;
  const ficha = (m) => ({ id: m.id, nome: m.displayName, avatar: m.displayAvatarURL({ extension: 'png', size: 256, forceStatic: true }) });

  cliente.on(Events.InteractionCreate, tratar);
  cliente.on(Events.MessageCreate, (m) => { contador.mensagem(m); staff.mensagem(m); });
  cliente.on(Events.VoiceStateUpdate, (_, v) => { if (v.guild.id === config.guildId) musica.conferirSala(v.guild.members.me?.voice.channel ?? null); });
  cliente.on(Events.GuildMemberRemove, seguroDeErro('saída', async (m) => { if (doServidor(m)) await s.saiu(m.id); }));
  cliente.on(Events.GuildMemberAdd, seguroDeErro('entrada', async (m) => { if (doServidor(m)) { await s.atualizarMembro(ficha(m)); await entrada.receber(m); await estrelas.voltar(m); } }));
  cliente.on(Events.GuildMemberAdd, seguroDeErro('boas-vindas', async (m) => { if (doServidor(m)) await staff.receber(m); }));
  cliente.on(Events.GuildMemberUpdate, seguroDeErro('mudança', async (antes, m) => {
    if (!doServidor(m)) return;
    await s.atualizarMembro(ficha(m));
    if (antes.pending && !m.pending) { await entrada.receber(m); await estrelas.voltar(m); } // acabou de aceitar as regras
  }));
  cliente.on(Events.ThreadDelete, seguroDeErro('suporte', async (x) => { if (x.guildId === config.guildId) await s.topicoSumiu(x.id); }));
  cliente.on(Events.Error, (erro) => console.error('[discord]', erro.message));

  const rotina = seguroDeErro('rotina', async () => {
    await s.faxina();
    for (const { id, textos } of await s.resumosDoDia()) {
      const mostrados = textos.slice(-8).map((x) => `- ${seguro(x)}`).join('\n');
      const resto = textos.length > 8 ? `\n…e mais ${textos.length - 8}.` : '';
      // Quem fecha as mensagens diretas continua vendo tudo em /avisos.
      await cliente.users.send(id, { content: `**Novidades no Project Club**\n${mostrados}${resto}\n\nPara parar: /privacidade no servidor.`.slice(0, 2000) }).catch(() => {});
    }
  });
  const minutoDoXp = seguroDeErro('xp', () => contador.gravar(cliente.guilds.cache.get(config.guildId)));
  const horaDoDesenho = seguroDeErro('clubnet', () => projectNet.conferirHora());
  let relogio;
  let relogioDoDesenho;
  let relogioDoXp;

  cliente.once(Events.ClientReady, async () => {
    try {
      const servidor = await cliente.guilds.fetch(config.guildId);
      await servidor.commands.set(COMANDOS);
      console.log(`Pronto! ${cliente.user.tag} está em ${servidor.name}. Versão ${versao}, comandos: ${COMANDOS.map((c) => c.name).join(', ')}.`);
      if (!comConteudo) console.log('[staff] comandos com ponto desligados: ligue "Message Content Intent" no Developer Portal, na aba Bot, e reinicie. Até lá, marque o bot antes (@Robbie .painel) ou use /mod painel.');
      // Sem a permissão, só as cores ficam fora: o bot continua.
      await cores.prepararCargos(servidor).then(({ mudou }) => { if (mudou) console.log('[cores] cargos prontos no servidor.'); }).catch((erro) => console.error('[cores]', erro.message));
      // Quem entrou com o bot desligado. Não espera terminar: em servidor grande, demora.
      for (const [nome, x] of [['entrada', entrada], ['estrelas', estrelas]]) {
        x.conferir(servidor).then(({ deu, falhou }) => { if (deu || falhou) console.log(`[${nome}] cargos dados: ${deu}, falhas: ${falhou}.`); }).catch((erro) => console.error(`[${nome}]`, erro.message));
      }
      await rotina();
      relogio = setInterval(rotina, 60 * 60 * 1000);
      relogioDoXp = setInterval(minutoDoXp, 60 * 1000);
      relogioDoDesenho = setInterval(horaDoDesenho, 60 * 1000);
    } catch (erro) {
      console.error('Não consegui preparar o servidor. Confira o GUILD_ID e se o bot foi convidado:', erro.message);
      await parar(1);
    }
  });

  let parando = false;
  async function parar(codigo = 0) {
    if (parando) return;
    parando = true;
    clearInterval(relogio);
    clearInterval(relogioDoDesenho);
    clearInterval(relogioDoXp);
    musica.parar();
    await contador.gravar().catch(() => {}); // o último minuto
    painel.close();
    painel.closeAllConnections();
    await cliente.destroy();
    await bd.fechar();
    process.exit(codigo);
  }
  process.on('SIGINT', () => parar());
  process.on('SIGTERM', () => parar());

  try {
    await cliente.login(config.token);
  } catch (erro) {
    const dica = /disallowed intents/i.test(erro.message)
      ? 'Ligue "Server Members Intent" no Developer Portal, na aba Bot.'
      : erro.code === 'TokenInvalid' ? 'O DISCORD_TOKEN não foi aceito. Gere outro no Developer Portal.' : erro.message;
    console.error(`Não consegui entrar no Discord. ${dica}`);
    await parar(1);
  }
}
