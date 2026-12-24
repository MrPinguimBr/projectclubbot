import { PermissionFlagsBits } from 'discord.js';
import { ErroUsuario } from '../erros.js';

// Um cargo dado sozinho pelo bot não pode dar poder de staff.
const PODERES = ['Administrator', 'ManageGuild', 'ManageRoles', 'ManageChannels', 'ManageMessages', 'ManageThreads', 'ManageWebhooks', 'ManageNicknames', 'ManageGuildExpressions',
  'ManageEvents', 'KickMembers', 'BanMembers', 'ModerateMembers', 'MoveMembers', 'MuteMembers', 'DeafenMembers', 'MentionEveryone', 'ViewAuditLog'];
export const pessoas = (n) => `${n.toLocaleString('pt-BR')} ${n === 1 ? 'pessoa' : 'pessoas'}`;

/** Por que o bot não pode, ou não deve, dar este cargo. `null` se pode. */
export function problemaDoCargo(cargo, servidor) {
  if (cargo.id === servidor.id) return 'O @everyone já é de todo mundo. Escolha outro cargo.';
  if (cargo.managed) return `<@&${cargo.id}> é de um bot ou de uma integração, e o Discord não deixa dar para pessoas.`;
  if (PODERES.some((p) => cargo.permissions.has(PermissionFlagsBits[p], false))) return `<@&${cargo.id}> dá poder de staff. Tire essas permissões dele antes, senão qualquer pessoa que receber ganha esse poder.`;
  if (!servidor.members.me.permissions.has(PermissionFlagsBits.ManageRoles)) return 'Preciso da permissão **Gerenciar cargos**.';
  if (!cargo.editable) return `<@&${cargo.id}> está acima do meu cargo. Em Configurações do servidor > Cargos, arraste o cargo do Robbie para cima dele.`;
  return null;
}

/** Confere o cargo e se quem pediu também poderia dá-lo. */
export function exigirCargo(i, cargo) {
  const motivo = problemaDoCargo(cargo, i.guild);
  if (motivo) throw new ErroUsuario(motivo);
  if (i.user.id !== i.guild.ownerId && i.member.roles.highest.comparePositionTo(cargo) <= 0) throw new ErroUsuario(`<@&${cargo.id}> está acima do seu cargo mais alto. Peça para o dono do servidor.`);
}
export function exigirGerenteDeCargos(i) {
  if (!i.memberPermissions.has(PermissionFlagsBits.ManageRoles)) throw new ErroUsuario('Só quem pode **Gerenciar cargos** usa este comando.');
}
