import { MessageFlags, PermissionFlagsBits } from 'discord.js';
import { ErroUsuario } from '../erros.js';

// Um cargo que todo mundo recebe não pode dar poder de staff.
const PODERES = ['Administrator', 'ManageGuild', 'ManageRoles', 'ManageChannels', 'ManageMessages', 'ManageThreads', 'ManageWebhooks', 'ManageNicknames', 'ManageGuildExpressions',
  'ManageEvents', 'KickMembers', 'BanMembers', 'ModerateMembers', 'MoveMembers', 'MuteMembers', 'DeafenMembers', 'MentionEveryone', 'ViewAuditLog'];
const pessoas = (n) => `${n.toLocaleString('pt-BR')} ${n === 1 ? 'pessoa' : 'pessoas'}`;
const lista = (cargos) => cargos.map((c) => `<@&${c.id}>`).join(' e ');

/** Cargos que todo mundo recebe ao entrar, e a conferência de quem ainda não tem. */
export function criarEntrada({ s }) {
  let conferindo = false;

  function problema(cargo, servidor) {
    if (cargo.id === servidor.id) return 'O @everyone já é de todo mundo. Escolha outro cargo.';
    if (cargo.managed) return `<@&${cargo.id}> é de um bot ou de uma integração, e o Discord não deixa dar para pessoas.`;
    if (PODERES.some((p) => cargo.permissions.has(PermissionFlagsBits[p], false))) return `<@&${cargo.id}> dá poder de staff. Tire essas permissões dele antes, senão todo mundo que entrar ganha esse poder.`;
    if (!servidor.members.me.permissions.has(PermissionFlagsBits.ManageRoles)) return 'Preciso da permissão **Gerenciar cargos**.';
    if (!cargo.editable) return `<@&${cargo.id}> está acima do meu cargo. Em Configurações do servidor > Cargos, arraste o cargo do Robbie para cima dele.`;
    return null;
  }

  /** Os cargos guardados que ainda existem e podem ser dados. */
  async function cargosDe(servidor) {
    const cargos = [];
    for (const id of await s.lerEntrada()) {
      const cargo = servidor.roles.cache.get(id);
      const motivo = cargo ? problema(cargo, servidor) : `O cargo ${id} foi apagado. Use /entrada ligar de novo.`;
      if (motivo) console.error('[entrada]', motivo);
      else cargos.push(cargo);
    }
    return cargos;
  }

  /** Um pedido por cargo: mandar a lista inteira poderia apagar um cargo dado no mesmo instante. */
  async function dar(m, cargos) {
    const faltam = cargos.filter((c) => !m.roles.cache.has(c.id));
    for (const c of faltam) await m.roles.add(c.id, 'Cargo de entrada');
    return faltam.length > 0;
  }

  /** Quem ainda não aceitou as regras do servidor recebe logo depois de aceitar. */
  async function receber(m) {
    if (m.user.bot || m.pending) return;
    await dar(m, await cargosDe(m.guild));
  }

  /** Dá os cargos para quem não tem. `aoSaber(n)` avisa quantas pessoas faltam, antes de começar. */
  async function conferir(servidor, aoSaber = async () => {}) {
    if (conferindo) throw new ErroUsuario('Já estou dando os cargos. Espere terminar.');
    conferindo = true;
    try {
      const cargos = await cargosDe(servidor);
      if (!cargos.length) return { deu: 0, falhou: 0, esperando: 0 };
      const todos = [...(await servidor.members.fetch()).values()].filter((m) => !m.user.bot && cargos.some((c) => !m.roles.cache.has(c.id)));
      const prontos = todos.filter((m) => !m.pending);
      const r = { deu: 0, falhou: 0, esperando: todos.length - prontos.length };
      await aoSaber(prontos.length);
      for (const m of prontos) {
        try { await dar(m, cargos); r.deu++; } catch (erro) {
          if (erro.code === 10007) continue; // saiu do servidor no meio
          r.falhou++;
          console.error('[entrada]', m.id, erro.message);
        }
      }
      return r;
    } finally {
      conferindo = false;
    }
  }

  async function comando(i) {
    await i.deferReply({ flags: MessageFlags.Ephemeral });
    if (!i.memberPermissions.has(PermissionFlagsBits.ManageRoles)) throw new ErroUsuario('Só quem pode **Gerenciar cargos** usa este comando.');
    const dizer = (content) => i.editReply({ content, allowedMentions: { parse: [] } });
    const qual = i.options.getSubcommand();
    if (qual === 'desligar') {
      const tinha = (await s.lerEntrada()).length;
      await s.definirEntrada(i.user.id, []);
      return dizer(tinha ? 'Pronto, quem entrar não recebe mais cargos. Quem já tem continua com eles.' : 'Os cargos de entrada já estavam desligados.');
    }
    if (qual === 'ligar') {
      const cargos = [...new Map([i.options.getRole('pinguim'), i.options.getRole('divisoria')].filter(Boolean).map((c) => [c.id, c])).values()];
      for (const c of cargos) {
        const motivo = problema(c, i.guild);
        if (motivo) throw new ErroUsuario(motivo);
        if (i.user.id !== i.guild.ownerId && i.member.roles.highest.comparePositionTo(c) <= 0) throw new ErroUsuario(`<@&${c.id}> está acima do seu cargo mais alto. Peça para o dono do servidor.`);
      }
      if (conferindo) throw new ErroUsuario('Já estou dando os cargos. Espere terminar.');
      await s.definirEntrada(i.user.id, cargos.map((c) => c.id));
    }
    const cargos = await cargosDe(i.guild);
    if (!cargos.length) throw new ErroUsuario('Nenhum cargo de entrada está ligado. Use /entrada ligar.');
    const inicio = `Quem entrar no servidor recebe ${lista(cargos)}.`;
    const { deu, falhou, esperando } = await conferir(i.guild, (n) => (n ? dizer(`${inicio}\nAgora estou dando para ${pessoas(n)} que não ${n === 1 ? 'tinha' : 'tinham'}. Com muita gente, demora alguns minutos.`) : null));
    const fim = [
      inicio, deu ? `Pronto! Dei para ${pessoas(deu)} que não ${deu === 1 ? 'tinha' : 'tinham'}.` : !falhou && 'Todo mundo que já está aqui tem.',
      falhou && `Não consegui com ${pessoas(falhou)}. Use /entrada conferir para tentar de novo.`,
      esperando && `${pessoas(esperando)} ainda não ${esperando === 1 ? 'aceitou' : 'aceitaram'} as regras do servidor e ${esperando === 1 ? 'recebe assim que aceitar' : 'recebem assim que aceitarem'}.`,
    ].filter(Boolean).join('\n');
    // A resposta do comando vale 15 minutos. Em servidor grande, os cargos continuam mesmo sem ela.
    return dizer(fim).catch((erro) => console.log(`[entrada] ${fim.replaceAll('\n', ' ')} (${erro.message})`));
  }
  return { receber, conferir, comando };
}
