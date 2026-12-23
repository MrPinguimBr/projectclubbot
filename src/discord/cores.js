import { ActionRowBuilder, EmbedBuilder, MessageFlags, PermissionFlagsBits, StringSelectMenuBuilder } from 'discord.js';
import { ErroUsuario } from '../erros.js';

/** Cada cor vira um cargo sem nenhuma permissão. A segunda cor só aparece em servidores com cargos em degradê. */
export const CORES = {
  cereja: { nome: 'Cereja', emoji: '🍒', cor: 0xf0476a, segunda: 0xff8fb1 },
  tangerina: { nome: 'Tangerina', emoji: '🍊', cor: 0xff8a34, segunda: 0xffd23f },
  limao: { nome: 'Limão', emoji: '🍋', cor: 0x8bcf3f, segunda: 0xe4f25a },
  oceano: { nome: 'Oceano', emoji: '🌊', cor: 0x35a7ff, segunda: 0x3fe0d0 },
  uva: { nome: 'Uva', emoji: '🍇', cor: 0xa566ff, segunda: 0xff77dd },
};
const nomeDoCargo = (c) => `${c.emoji} ${c.nome}`;
const SEM_PERMISSAO = 'Preciso da permissão **Gerenciar cargos** para cuidar das cores. Peça para o dono do servidor ligar no meu cargo.';

export function criarCores({ s }) {
  let vez = Promise.resolve();

  /** Garante os cargos no servidor: cria os que faltam e refaz os que alguém apagou. Um pedido por vez, para não duplicar. */
  function prepararCargos(servidor) {
    const feito = vez.then(async () => {
      const guardados = await s.lerCargosDeCor();
      const existentes = await servidor.roles.fetch();
      const pode = servidor.members.me.permissions.has(PermissionFlagsBits.ManageRoles);
      const cargos = {};
      let mudou = false;
      for (const [id, c] of Object.entries(CORES)) {
        // Se o banco for trocado, reaproveita o cargo de mesmo nome, desde que ele não dê poder nenhum.
        let cargo = existentes.get(guardados[id]) ?? existentes.find((r) => r.name === nomeDoCargo(c) && !r.managed && r.permissions.bitfield === 0n);
        if (!cargo) {
          if (!pode) throw new ErroUsuario(SEM_PERMISSAO);
          const degrade = servidor.features.includes('ENHANCED_ROLE_COLORS');
          cargo = await servidor.roles.create({
            name: nomeDoCargo(c), colors: { primaryColor: c.cor, ...(degrade ? { secondaryColor: c.segunda } : {}) },
            permissions: [], hoist: false, mentionable: false, reason: 'Cores do /cores',
          });
        }
        cargos[id] = cargo;
        if (guardados[id] !== cargo.id) { guardados[id] = cargo.id; mudou = true; await s.guardarCargosDeCor(guardados); }
      }
      return { cargos, mudou };
    });
    vez = feito.catch(() => {});
    return feito;
  }

  const atualDe = (membro, cargos) => Object.keys(CORES).find((id) => membro.roles.cache.has(cargos[id].id));

  function tela(cargos, atual, aviso) {
    const linhas = Object.keys(CORES).map((id) => `<@&${cargos[id].id}>${id === atual ? ' ← a sua' : ''}`);
    return {
      embeds: [new EmbedBuilder().setColor(CORES[atual]?.cor ?? 0x8a2be2).setTitle('🎨 | Cores').setDescription(`${aviso ? `${aviso}\n\n` : ''}Escolha a cor do seu nome no servidor.\n\n${linhas.join('\n')}`)],
      components: [new ActionRowBuilder().addComponents(new StringSelectMenuBuilder().setCustomId('cor:escolher').setPlaceholder('Escolha uma cor').addOptions(
        ...Object.entries(CORES).map(([id, c]) => ({ label: c.nome, value: id, emoji: c.emoji, default: id === atual })),
        { label: 'Sem cor', value: 'nenhuma', emoji: '🚫', description: 'Tira o cargo de cor' },
      ))],
      allowedMentions: { parse: [] },
    };
  }

  async function abrir(i) {
    await i.deferReply({ flags: MessageFlags.Ephemeral });
    await s.exigirAtivo(i.user.id);
    const { cargos } = await prepararCargos(i.guild);
    await i.editReply(tela(cargos, atualDe(i.member, cargos)));
  }

  async function escolher(i) {
    await i.deferUpdate();
    await s.exigirAtivo(i.user.id);
    const id = i.values[0];
    if (id !== 'nenhuma' && !Object.hasOwn(CORES, id)) throw new ErroUsuario('Essa cor não existe mais. Use /cores de novo.');
    const { cargos } = await prepararCargos(i.guild);
    const novo = cargos[id];
    const tirar = Object.values(cargos).filter((c) => c !== novo && i.member.roles.cache.has(c.id));
    const mexer = [...tirar, ...(novo ? [novo] : [])];
    if (!i.guild.members.me.permissions.has(PermissionFlagsBits.ManageRoles)) throw new ErroUsuario(SEM_PERMISSAO);
    if (mexer.some((c) => !c.editable)) throw new ErroUsuario('Os cargos de cor estão acima do meu cargo. Peça para o dono arrastar o cargo do Robbie para cima deles.');
    // Primeiro entra a nova: se algo falhar no meio, a pessoa não fica sem cor.
    if (novo) await i.member.roles.add(novo, 'Escolheu em /cores');
    for (const c of tirar) await i.member.roles.remove(c, 'Trocou em /cores');
    const outro = novo && i.member.roles.cache.find((r) => r.id !== novo.id && !tirar.includes(r) && r.hexColor !== '#000000' && r.position > novo.position);
    const aviso = !novo ? 'Pronto, você está sem cor.'
      : outro ? `Você ganhou **${CORES[id].nome}**, mas seu nome continua na cor de <@&${outro.id}>, que está acima na lista de cargos.`
        : `Pronto, sua cor agora é **${CORES[id].nome}**.`;
    await i.editReply(tela(cargos, novo ? id : undefined, aviso));
  }
  return { prepararCargos, abrir, escolher };
}
