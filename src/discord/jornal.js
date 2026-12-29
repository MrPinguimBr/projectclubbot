import { MessageFlags, PermissionFlagsBits } from 'discord.js';
import { ErroUsuario } from '../erros.js';
import * as t from './telas.js';

const SO_EU = MessageFlags.Ephemeral;
const PRECISA = { ViewChannel: 'Ver canal', SendMessages: 'Enviar mensagens', AttachFiles: 'Anexar arquivos' };
const sumiu = (erro) => [10003, 10008].includes(erro.code);

/** O editor do Penguin Times. Toda ação confere de novo se quem clicou é o dono; só "Ler em texto" é de todos. */
export function criarJornal({ s, galeria, exigirDono, lerEnvio }) {
  async function editor(i, id, nota) {
    const j = await s.lerJornal(id);
    await i.editReply(t.telaEditorDoJornal(j, await galeria.jornal(j), nota));
  }
  const doDono = (fn) => async (i, ...args) => { exigirDono(i); await fn(i, ...args); };
  const mudar = (fn) => doDono(async (i, id, ...args) => { await i.deferUpdate(); await editor(i, id, await fn(i, id, ...args)); });

  async function acharCanal(i, id) {
    const canal = await i.guild.channels.fetch(id).catch((erro) => { if (sumiu(erro)) return null; throw erro; });
    if (!canal) throw new ErroUsuario('Não encontrei esse canal. Escolha outro.');
    const pode = canal.permissionsFor(i.guild.members.me);
    const falta = Object.entries(PRECISA).filter(([p]) => !pode?.has(PermissionFlagsBits[p])).map(([, nome]) => nome);
    if (falta.length) throw new ErroUsuario(`Preciso destas permissões em <#${id}>: ${falta.join(', ')}. Ajuste no canal e tente de novo.`);
    return canal;
  }

  return {
    async comando(i) {
      exigirDono(i);
      await i.deferReply({ flags: SO_EU });
      const j = i.options.getSubcommand() === 'corrigir' ? await s.jornalDeNumero(i.options.getInteger('numero')) : await s.rascunhoDoJornal();
      await editor(i, j.id);
    },
    rotas: {
      // Vêm de mensagens públicas: o editor abre à parte, só para o dono.
      criar: doDono(async (i) => { await i.deferReply({ flags: SO_EU }); await editor(i, (await s.rascunhoDoJornal()).id); }),
      corrigir: doDono(async (i, numero) => { await i.deferReply({ flags: SO_EU }); await editor(i, (await s.jornalDeNumero(Number(numero))).id); }),
      parte: doDono(async (i, id, parte) => i.showModal(t.formDoJornal(await s.lerJornal(id), parte))),
      salvar: mudar(async (i, id, parte) => {
        const campos = t.camposDoJornal(parte);
        await s.escreverNoJornal(id, parte, Object.fromEntries(campos.map((k) => [k, i.fields.getTextInputValue(k)])), t.parteTemFoto(parte) ? await lerEnvio(i) : null);
      }),
      tirar: mudar((i, id) => s.tirarDoJornal(id, i.values[0])),
      canal: mudar(async (i, id) => { await acharCanal(i, i.values[0]); await s.destinoDoJornal(id, i.values[0]); }),
      abrir: mudar(() => {}),
      postar: mudar(async (i, id) => {
        const { destino } = await s.lerJornal(id);
        if (!destino) throw new ErroUsuario('Escolha primeiro o canal, em "Onde postar".');
        const canal = await acharCanal(i, destino);
        let link;
        await s.postarJornal(i.user.id, id, destino, async (j) => {
          const msg = await canal.send(t.telaDoJornal(j, await galeria.jornal(j)));
          link = msg.url;
          return msg.id;
        });
        return `Jornal postado em <#${destino}>!${link ? ` ${link}` : ''}`;
      }),
      atualizar: mudar(async (i, id) => {
        const j = await s.lerJornal(id);
        if (!j.mensagem) throw new ErroUsuario('Essa edição não tem mensagem para atualizar. Use **Postar de novo**.');
        const tela = t.telaDoJornal(j, await galeria.jornal(j));
        try {
          const canal = await i.guild.channels.fetch(j.canal);
          if (!canal) throw Object.assign(new Error('canal apagado'), { code: 10003 });
          await canal.messages.edit(j.mensagem, { ...tela, attachments: [] });
        } catch (erro) {
          if (sumiu(erro)) throw new ErroUsuario('A mensagem do jornal foi apagada. Use **Postar de novo**.');
          throw erro;
        }
        return `Jornal atualizado em <#${j.canal}>.`;
      }),
      descartar: doDono(async (i, id) => { await i.deferUpdate(); await i.editReply(t.telaDescartarJornal(await s.lerJornal(id))); }),
      apagar: doDono(async (i, id) => { await i.deferUpdate(); await s.descartarJornal(id); await i.editReply(t.telaAvisoDoJornal('Rascunho descartado. Para começar outro, use /jornal criar.')); }),
      async texto(i, id) {
        await i.deferReply({ flags: SO_EU });
        const [primeira, ...resto] = t.telasDoTextoDoJornal(await s.lerJornal(id));
        await i.editReply(primeira);
        for (const x of resto) await i.followUp({ ...x, flags: x.flags | SO_EU });
      },
    },
  };
}
