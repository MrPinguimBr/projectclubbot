import { ChannelType, MessageFlags, PermissionFlagsBits, ThreadAutoArchiveDuration } from 'discord.js';
import { ErroUsuario } from '../erros.js';
import { desenharBalcao } from '../render/suporte.js';
import { ASSUNTOS } from '../servicos/suporte.js';
import * as t from './telas.js';

const SO_EU = MessageFlags.Ephemeral;
const PRECISA = {
  ViewChannel: 'Ver canal', SendMessages: 'Enviar mensagens', AttachFiles: 'Anexar arquivos', ReadMessageHistory: 'Ver histórico de mensagens',
  CreatePrivateThreads: 'Criar tópicos privados', SendMessagesInThreads: 'Enviar mensagens em tópicos', ManageThreads: 'Gerenciar tópicos',
};
const simples = (nome) => nome.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
/** Só o tópico ou a mensagem que sumiu conta como "não existe". Outros erros não podem fechar o atendimento de ninguém. */
const seSumiu = (erro) => { if (erro.code === 10003 || erro.code === 10008) return null; throw erro; };

/** Atendimento: um painel no canal de suporte, e cada pedido em um tópico privado dali. */
export function criarSuporte({ s, acharCanal, avisarStaff }) {
  const topico = (ticket) => (ticket.topico ? acharCanal(ticket.topico).catch(seSumiu) : null);

  function acharSuporte(servidor) {
    const canais = [...servidor.channels.cache.values()].filter((c) => c.type === ChannelType.GuildText && simples(c.name).includes('suporte'));
    if (!canais.length) throw new ErroUsuario('Não encontrei um canal com "suporte" no nome. Escolha em /suporte ligar, na opção **canal**.');
    if (canais.length > 1) throw new ErroUsuario(`Encontrei mais de um canal de suporte: ${canais.slice(0, 10).map((c) => `<#${c.id}>`).join(', ')}. Escolha em /suporte ligar, na opção **canal**.`);
    return canais[0];
  }

  async function apagarPainel({ canal, mensagem }) {
    if (!canal || !mensagem) return;
    try { await (await acharCanal(canal)).messages.delete(mensagem); } catch (erro) { console.error('[suporte] painel antigo:', erro.message); }
  }

  async function ligar(i) {
    const canal = i.options.getChannel('canal') ?? acharSuporte(i.guild);
    const pode = canal.permissionsFor(i.guild.members.me);
    const falta = Object.entries(PRECISA).filter(([p]) => !pode?.has(PermissionFlagsBits[p])).map(([, nome]) => nome);
    if (falta.length) throw new ErroUsuario(`Preciso destas permissões em <#${canal.id}>: ${falta.join(', ')}. Ajuste no canal e tente de novo.`);
    const antes = await s.lerSuporte();
    const { attachments, ...painel } = t.telaSuporte(await desenharBalcao());
    const msg = await canal.send(painel);
    await s.ligarSuporte(i.user.id, canal.id, msg.id);
    await apagarPainel(antes);
    const todos = canal.permissionsFor(i.guild.roles.everyone);
    const dicas = [
      !todos?.has(PermissionFlagsBits.ViewChannel) && 'O cargo @everyone não vê esse canal. Confira se quem precisa de ajuda consegue ver.',
      !todos?.has(PermissionFlagsBits.SendMessagesInThreads) && 'O cargo @everyone não pode **Enviar mensagens em tópicos** ali. Sem isso, a pessoa não consegue responder no próprio atendimento.',
      todos?.has(PermissionFlagsBits.SendMessages) && 'Para o painel não subir na conversa, tire **Enviar mensagens** do @everyone nesse canal. Os tópicos continuam funcionando.',
    ].filter(Boolean);
    return `Suporte ligado em <#${canal.id}>.${dicas.length ? `\n\n${dicas.map((d) => `- ${d}`).join('\n')}` : ''}`;
  }

  async function comando(i) {
    await i.deferReply({ flags: SO_EU });
    const qual = i.options.getSubcommand();
    if (qual === 'lista') return i.editReply(t.telaTickets(await s.ticketsAbertos()));
    if (qual === 'ligar') return i.editReply({ content: await ligar(i) });
    const antes = await s.desligarSuporte(i.user.id);
    if (antes) await apagarPainel(antes);
    return i.editReply({ content: antes ? 'Suporte desligado. Os atendimentos abertos continuam até alguém fechar.' : 'O suporte já estava desligado.' });
  }

  async function criar(i) {
    await i.deferReply({ flags: SO_EU });
    const quem = i.user.id;
    const { canal: idDoCanal } = await s.lerSuporte();
    if (!idDoCanal) throw new ErroUsuario('O suporte está desligado agora.');
    const antigo = await s.ticketAberto(quem);
    if (antigo) {
      const aberto = await topico(antigo);
      if (aberto) throw new ErroUsuario(`Você já tem um atendimento aberto: <#${antigo.topico}>. Continue por lá.`);
      if (antigo.topico) await s.topicoSumiu(antigo.topico);
      // Sem tópico: outro clique está criando, ou o bot caiu no meio.
      else if (Date.now() - new Date(antigo.criado_em) < 60_000) throw new ErroUsuario('Seu atendimento já está sendo aberto. Espere alguns segundos.');
      else await s.cancelarTicket(antigo.id);
    }
    const pedido = i.fields.getTextInputValue('texto').trim();
    if (!pedido) throw new ErroUsuario('Conte o que está acontecendo.');
    const ticket = await s.abrirTicket(quem, i.fields.getStringSelectValues('assunto')[0]);
    let novo;
    try {
      const canal = await acharCanal(idDoCanal);
      novo = await canal.threads.create({
        name: `${String(ticket.id).padStart(4, '0')} · ${ASSUNTOS[ticket.assunto]} · ${i.member.displayName}`.slice(0, 100),
        type: ChannelType.PrivateThread, invitable: false, autoArchiveDuration: ThreadAutoArchiveDuration.OneWeek,
      });
      const { attachments, ...abertura } = t.telaTicket(ticket, pedido);
      await novo.send({ ...abertura, allowedMentions: { users: [quem] } });
      await novo.members.add(quem);
      await s.ligarTopico(ticket.id, novo.id);
    } catch (erro) {
      await s.cancelarTicket(ticket.id);
      await novo?.delete().catch(() => {});
      console.error('[suporte] não consegui abrir:', erro.message);
      throw new ErroUsuario('Não consegui abrir o atendimento agora. Tente de novo em alguns minutos ou chame alguém da staff.');
    }
    await avisarStaff(t.telaTicketStaff({ ...ticket, topico: novo.id }, pedido));
    await i.editReply({ content: `Pronto! Seu atendimento está em <#${novo.id}>. Só você e a staff veem.` });
  }

  /** A staff clicou em Atender: entra no tópico, e a pessoa fica sabendo quem é. */
  async function atender(i, id) {
    await i.deferReply({ flags: SO_EU });
    const ticket = await s.lerTicket(id);
    if (!ticket.aberto) throw new ErroUsuario('Esse atendimento já foi fechado.');
    const canal = await topico(ticket);
    if (!canal) { await s.topicoSumiu(ticket.topico); throw new ErroUsuario('O tópico foi apagado, então encerrei esse atendimento.'); }
    if (canal.archived) await canal.setArchived(false);
    await canal.members.add(i.user.id);
    const primeiro = await s.atenderTicket(ticket.id, i.user.id);
    if (primeiro) await canal.send({ content: `<@${i.user.id}> vai cuidar do seu atendimento.` });
    const outro = !primeiro && ticket.atendente && ticket.atendente !== i.user.id;
    await i.editReply({ content: `Você está em <#${ticket.topico}>.${outro ? ` Quem está cuidando é <@${ticket.atendente}>.` : ''}` });
  }

  /** Quem abriu ou a staff. O formulário serve de confirmação. */
  async function fechar(i, id, ehStaff) {
    const ticket = await s.lerTicket(id);
    if (ticket.membro !== i.user.id && !ehStaff) throw new ErroUsuario('Só quem abriu ou a staff pode fechar.');
    if (!ticket.aberto) throw new ErroUsuario('Esse atendimento já foi fechado.');
    if (!i.isModalSubmit()) return i.showModal(t.formFecharTicket(ticket));
    await i.deferReply({ flags: SO_EU });
    await s.fecharTicket(id, i.user.id);
    const nota = i.fields.getTextInputValue('nota').trim();
    // Responde antes: mandar algo depois de arquivar abriria o tópico de novo.
    await i.editReply({ content: 'Atendimento fechado.' });
    try {
      const canal = await topico(ticket);
      await canal?.send(t.telaTicketFechado(i.user.id, nota));
      await canal?.edit({ archived: true, locked: true });
    } catch (erro) { console.error('[suporte] não consegui arquivar:', erro.message); }
    await avisarStaff(t.telaTicketFechadoStaff(ticket, i.user.id, nota));
  }

  async function reabrir(i, id) {
    await i.deferReply({ flags: SO_EU });
    const ticket = await s.lerTicket(id);
    const canal = await topico(ticket);
    if (!canal) throw new ErroUsuario('O tópico foi apagado, então não dá para reabrir.');
    await s.reabrirTicket(id, i.user.id);
    // Primeiro abre, depois destranca: o Discord não aceita mexer em tópico arquivado.
    await canal.setArchived(false);
    await canal.setLocked(false);
    await canal.members.add(i.user.id);
    await canal.send({ content: `${ticket.membro ? `<@${ticket.membro}>, seu` : 'Este'} atendimento foi reaberto por <@${i.user.id}>.`, allowedMentions: { users: ticket.membro ? [ticket.membro] : [] } });
    await i.editReply({ content: `Reaberto: <#${ticket.topico}>.` });
  }

  return { comando, criar, atender, fechar, reabrir };
}
