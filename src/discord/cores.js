import { ActionRowBuilder, EmbedBuilder, MessageFlags, PermissionFlagsBits, StringSelectMenuBuilder } from 'discord.js';
import { CORES } from '../cores.js';
import { ErroUsuario } from '../erros.js';
import { PRECOS } from '../loja.js';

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
          // Cargo novo nasce no fim da lista. Vai para junto das outras cores, senão um cargo colorido de cima esconderia a dele.
          const altura = Math.max(0, ...Object.keys(CORES).map((x) => existentes.get(guardados[x])).filter((r) => r?.editable && r.id !== cargo.id).map((r) => r.position));
          if (altura > cargo.position) await cargo.setPosition(altura).catch((erro) => console.error('[cores] não consegui mover o cargo:', erro.message));
        }
        cargos[id] = cargo;
        if (guardados[id] !== cargo.id) { guardados[id] = cargo.id; mudou = true; await s.guardarCargosDeCor(guardados); }
      }
      // Cor que saiu do bot: apaga o cargo que ele criou, senão quem usa fica preso nela. Só pelo ID guardado, e nunca um cargo com poder.
      for (const id of Object.keys(guardados).filter((x) => !Object.hasOwn(CORES, x))) {
        const velho = existentes.get(guardados[id]);
        if (velho && velho.permissions.bitfield === 0n && !Object.values(cargos).some((c) => c.id === velho.id)) {
          if (!pode || !velho.editable) { console.error(`[cores] não consegui apagar o cargo ${velho.name}: ele está acima do meu ou me falta permissão.`); continue; }
          try { await velho.delete('Essa cor saiu do /cores'); } catch (erro) { console.error('[cores]', velho.name, erro.message); continue; }
        }
        delete guardados[id];
        mudou = true;
        await s.guardarCargosDeCor(guardados);
      }
      return { cargos, mudou };
    });
    vez = feito.catch(() => {});
    return feito;
  }

  const atualDe = (membro, cargos) => Object.keys(CORES).find((id) => membro.roles.cache.has(cargos[id].id));

  /** Mostra as grátis, as compradas e a que a pessoa já usa. */
  function tela(cargos, atual, compras, aviso) {
    const minhas = Object.keys(CORES).filter((id) => !PRECOS[`cor:${id}`] || compras.includes(`cor:${id}`) || id === atual);
    const linhas = minhas.map((id) => `<@&${cargos[id].id}>${id === atual ? ' ← a sua' : ''}`);
    return {
      embeds: [new EmbedBuilder().setColor(CORES[atual]?.cor ?? 0x8a2be2).setTitle('🎨 | Cores').setDescription(`${aviso ? `${aviso}\n\n` : ''}Escolha a cor do seu nome no servidor.\n\n${linhas.join('\n')}${minhas.length < Object.keys(CORES).length ? '\n\nTem mais cores em /loja.' : ''}`)],
      content: '',
      files: [],
      attachments: [],
      components: [new ActionRowBuilder().addComponents(new StringSelectMenuBuilder().setCustomId('cor:escolher').setPlaceholder('Escolha uma cor').addOptions(
        ...minhas.map((id) => ({ label: CORES[id].nome, value: id, emoji: CORES[id].emoji, default: id === atual })),
        { label: 'Sem cor', value: 'nenhuma', emoji: '🚫', description: 'Tira o cargo de cor' },
      ))],
      allowedMentions: { parse: [] },
    };
  }

  async function abrir(i) {
    await i.deferReply({ flags: MessageFlags.Ephemeral });
    await s.exigirAtivo(i.user.id);
    const { cargos } = await prepararCargos(i.guild);
    await i.editReply(tela(cargos, atualDe(i.member, cargos), await s.comprasDe(i.user.id)));
  }

  async function escolher(i) {
    await i.deferUpdate();
    await aplicar(i, i.values[0]);
  }

  /** Para quem já respondeu ao clique, como a loja. */
  async function aplicar(i, id) {
    await s.exigirAtivo(i.user.id);
    if (id !== 'nenhuma' && !Object.hasOwn(CORES, id)) throw new ErroUsuario('Essa cor não existe mais. Use /cores de novo.');
    await s.exigirItem(i.user.id, `cor:${id}`);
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
    await i.editReply(tela(cargos, novo ? id : undefined, await s.comprasDe(i.user.id), aviso));
  }
  return { prepararCargos, abrir, escolher, aplicar };
}
