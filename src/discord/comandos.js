import {
  ApplicationCommandType, ChannelType, ContextMenuCommandBuilder, InteractionContextType, PermissionFlagsBits, SlashCommandBuilder,
} from 'discord.js';

const cmd = (nome, descricao) => new SlashCommandBuilder().setName(nome).setDescription(descricao).setContexts(InteractionContextType.Guild);
const pessoa = (o, obrigatorio = true) => o.setName('membro').setDescription('De quem?').setRequired(obrigatorio);
const motivo = (o) => o.setName('motivo').setDescription('Por quê? Fica no registro da staff').setRequired(true).setMaxLength(300);

export const COMANDOS = [
  cmd('perfil', 'Mostra um perfil').addUserOption((o) => pessoa(o, false)),
  cmd('editar', 'Deixa o seu perfil com a sua cara'),
  cmd('recado', 'Deixa um recado no perfil de alguém').addUserOption((o) => pessoa(o)),
  cmd('depoimento', 'Escreve um depoimento para alguém').addUserOption((o) => pessoa(o)),
  cmd('amigos', 'Escolhe até 8 amigos para mostrar no perfil'),
  cmd('conquistas', 'Mostra as conquistas').addUserOption((o) => pessoa(o, false)),
  cmd('clubes', 'Mostra os clubes para entrar'),
  cmd('cores', 'Escolhe a cor do seu nome no servidor'),
  cmd('tocar', 'Toca uma música na sua call')
    .addStringOption((o) => o.setName('musica').setDescription('Nome da música ou link do Audius').setMaxLength(200).setAutocomplete(true))
    .addAttachmentOption((o) => o.setName('arquivo').setDescription('Ou um MP3 seu, de até 25 MB')),
  cmd('jukebox', 'Traz o painel da música para o fim deste chat'),
  cmd('nivel', 'Mostra o nível e o XP').addUserOption((o) => pessoa(o, false)),
  cmd('ranking', 'Mostra quem tem mais XP'),
  cmd('avisos', 'Mostra o que chegou para você'),
  cmd('privacidade', 'Visitantes, bloqueios e os seus dados'),
  cmd('mod', 'Ferramentas da staff')
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
    .addSubcommand((s) => s.setName('suspender').setDescription('Impede alguém de editar e escrever')
      .addUserOption((o) => pessoa(o))
      .addIntegerOption((o) => o.setName('dias').setDescription('Por quanto tempo?').setRequired(true)
        .addChoices({ name: '1 dia', value: 1 }, { name: '7 dias', value: 7 }, { name: '30 dias', value: 30 }, { name: 'Até a staff liberar', value: 0 }))
      .addStringOption(motivo))
    .addSubcommand((s) => s.setName('liberar').setDescription('Encerra uma suspensão').addUserOption((o) => pessoa(o)).addStringOption(motivo))
    .addSubcommand((s) => s.setName('palavras').setDescription('Edita a lista de palavras proibidas'))
    .addSubcommand((s) => s.setName('registro').setDescription('Mostra as últimas ações da staff')),
  cmd('projectnet', 'Desenhos do Miiverse no chat, de 30 em 30 minutos')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addSubcommand((s) => s.setName('ligar').setDescription('Escolhe o canal e já manda o primeiro')
      .addChannelOption((o) => o.setName('canal').setDescription('Onde postar?').setRequired(true).addChannelTypes(ChannelType.GuildText)))
    .addSubcommand((s) => s.setName('desligar').setDescription('Para de postar'))
    .addSubcommand((s) => s.setName('agora').setDescription('Manda um desenho agora')),
  new ContextMenuCommandBuilder().setName('Ver perfil').setType(ApplicationCommandType.User).setContexts(InteractionContextType.Guild),
].map((c) => c.toJSON());
