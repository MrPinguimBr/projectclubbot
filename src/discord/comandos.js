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
  cmd('conquistas', 'Mostra as conquistas').addUserOption((o) => pessoa(o, false)),
  cmd('clubes', 'Mostra os clubes para entrar'),
  cmd('cores', 'Escolhe a cor do seu nome no servidor'),
  cmd('loja', 'Compre temas e cores com as suas moedas e gemas'),
  cmd('bau-diario', 'Abre um baú por dia, com moedas e gemas'),
  cmd('missoes', 'Missões do dia, da semana e da comunidade'),
  cmd('minigames', 'Quatro jogos rápidos, valendo moedas'),
  cmd('tocar', 'Toca uma música na sua call')
    .addStringOption((o) => o.setName('musica').setDescription('Nome da música ou link do Audius').setMaxLength(200).setAutocomplete(true))
    .addAttachmentOption((o) => o.setName('arquivo').setDescription('Ou um MP3 seu, de até 25 MB')),
  cmd('jukebox', 'Traz o painel da música para o fim deste chat'),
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
    .addSubcommand((s) => s.setName('painel').setDescription('Mostra os comandos com ponto e as boas-vindas'))
    .addSubcommand((s) => s.setName('palavras').setDescription('Edita a lista de palavras proibidas'))
    .addSubcommand((s) => s.setName('registro').setDescription('Mostra as últimas ações da staff')),
  cmd('jornal', 'Cria e corrige o Penguin Times')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addSubcommand((s) => s.setName('criar').setDescription('Abre o editor da próxima edição'))
    .addSubcommand((s) => s.setName('corrigir').setDescription('Muda uma edição que já saiu')
      .addIntegerOption((o) => o.setName('numero').setDescription('Número da edição').setMinValue(1).setRequired(true))),
  cmd('entrada', 'Cargos que todo mundo recebe ao entrar')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageRoles)
    .addSubcommand((s) => s.setName('ligar').setDescription('Escolhe os cargos e já dá para quem não tem')
      .addRoleOption((o) => o.setName('pinguim').setDescription('O cargo de pinguim').setRequired(true))
      .addRoleOption((o) => o.setName('divisoria').setDescription('O cargo da estrelinha, que serve de divisória')))
    .addSubcommand((s) => s.setName('conferir').setDescription('Dá os cargos para quem ainda não tem'))
    .addSubcommand((s) => s.setName('desligar').setDescription('Para de dar cargos a quem entra')),
  cmd('estrelas', 'Cargos de estrelas, dados por nível')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageRoles)
    .addSubcommand((s) => s.setName('ligar').setDescription('Acha os cargos pelo desenho do nome e dá para quem já tem nível'))
    .addSubcommand((s) => s.setName('nivel').setDescription('Muda o nível de um cargo, ou junta outro cargo')
      .addRoleOption((o) => o.setName('cargo').setDescription('Qual cargo?').setRequired(true))
      .addIntegerOption((o) => o.setName('nivel').setDescription('A partir de qual nível?').setRequired(true).setMinValue(1).setMaxValue(1000)))
    .addSubcommand((s) => s.setName('lista').setDescription('Mostra o nível de cada cargo'))
    .addSubcommand((s) => s.setName('desligar').setDescription('Subir de nível para de mudar os cargos')),
  cmd('clubnet', 'Desenhos do Miiverse no chat, de 30 em 30 minutos')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addSubcommand((s) => s.setName('ligar').setDescription('Escolhe o canal e já manda o primeiro')
      .addChannelOption((o) => o.setName('canal').setDescription('Onde postar?').setRequired(true).addChannelTypes(ChannelType.GuildText)))
    .addSubcommand((s) => s.setName('desligar').setDescription('Para de postar'))
    .addSubcommand((s) => s.setName('agora').setDescription('Manda um desenho agora')),
  cmd('suporte', 'Atendimento em tópicos privados')
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
    .addSubcommand((s) => s.setName('ligar').setDescription('Põe o painel de atendimento no canal de suporte')
      .addChannelOption((o) => o.setName('canal').setDescription('Sem escolher, uso o canal com "suporte" no nome').addChannelTypes(ChannelType.GuildText)))
    .addSubcommand((s) => s.setName('desligar').setDescription('Tira o painel'))
    .addSubcommand((s) => s.setName('lista').setDescription('Mostra os atendimentos abertos')),
  new ContextMenuCommandBuilder().setName('Ver perfil').setType(ApplicationCommandType.User).setContexts(InteractionContextType.Guild),
].map((c) => c.toJSON());
