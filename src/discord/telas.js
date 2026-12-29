// Monta o que aparece na tela. Não lê o banco nem decide permissões.
import {
  ActionRowBuilder, AttachmentBuilder, ButtonBuilder, ButtonStyle, ChannelSelectMenuBuilder, ChannelType, ContainerBuilder, EmbedBuilder, FileUploadBuilder, LabelBuilder, MediaGalleryBuilder, MessageFlags,
  ModalBuilder, RoleSelectMenuBuilder, TextDisplayBuilder,
  StringSelectMenuBuilder, TextInputBuilder, TextInputStyle, UserSelectMenuBuilder, escapeMarkdown,
} from 'discord.js';
import { MAX_TEXTO, TEXTO_PADRAO } from '../boasvindas.js';
import { CORES } from '../cores.js';
import { ErroUsuario } from '../erros.js';
import { GANHOS, PRECOS, itensDaLoja, nomeDoItem, quantia } from '../loja.js';
import { PARTES, dataPorExtenso, lerConversa, lerEventos, paginas, temAlgo } from '../jornal.js';
import { DIARIO, MEGA, RARIDADES, SEQUENCIA } from '../baus.js';
import { FIGURAS_MEMORIA, JOGOS, LADO, LADO_MEMORIA, LETRAS, PISTAS, PREMIO_MAXIMO, nomeDaCarta, nomeDaCasa } from '../jogos.js';
import { IMAGENS, LIMITES } from '../perfil.js';
import { BLOCOS, CONQUISTAS, FONTES, MOLDURAS, TEMAS } from '../render/catalogo.js';
import { ASSUNTOS } from '../servicos/suporte.js';

/** Texto de membro mostrado como foi escrito, sem virar link disfarçado nem formatação. */
export const seguro = (t) => escapeMarkdown(String(t), { maskedLink: true, heading: true, bulletedList: true, numberedList: true })
  .replace(/</g, '\\<').replace(/^>/gm, '\\>');
const quando = (d) => `<t:${Math.floor(new Date(d).getTime() / 1000)}:R>`;
const linha = (...itens) => new ActionRowBuilder().addComponents(...itens);
export const botao = (id, texto, estilo = ButtonStyle.Secondary, desligado = false) =>
  new ButtonBuilder().setCustomId(id).setLabel(texto).setStyle(estilo).setDisabled(desligado);
const { Primary, Success, Danger } = ButtonStyle;
const cortar = (t, n) => ([...t].length > n ? [...t].slice(0, n - 1).join('') + '…' : t);

const menu = (id, dica, opcoes, atual) => new StringSelectMenuBuilder().setCustomId(id).setPlaceholder(dica)
  .addOptions(opcoes.slice(0, 25).map(([valor, rotulo, descricao]) => ({
    value: String(valor), label: cortar(rotulo, 100), default: String(valor) === String(atual),
    ...(descricao ? { description: cortar(descricao, 100) } : {}),
  })));
const nomes = (obj) => Object.entries(obj).map(([id, v]) => [id, typeof v === 'string' ? v : v.nome]);

const imagem = (png, nome) => new AttachmentBuilder(png, { name: 'perfil.png', description: `Perfil de ${nome}`.slice(0, 200) });

/**
 * Tela em Components V2: uma imagem, um texto curto e os botões, tudo no mesmo quadro.
 * Uma mensagem V2 não aceita `content` nem `embeds`, e não volta a ser comum: quem sai daqui para outra tela responde à parte.
 */
function quadro({ cor, png, nome, descricao, texto, linhas = [] }) {
  const c = new ContainerBuilder();
  if (cor !== undefined) c.setAccentColor(cor);
  if (png) c.addMediaGalleryComponents(new MediaGalleryBuilder().addItems((i) => i.setURL(`attachment://${nome}`).setDescription(cortar(descricao, 1000))));
  if (texto) c.addTextDisplayComponents(new TextDisplayBuilder().setContent(cortar(texto, 3000)));
  if (linhas.length) c.addActionRowComponents(...linhas);
  return { flags: MessageFlags.IsComponentsV2, components: [c], files: png ? [new AttachmentBuilder(png, { name: nome })] : [], attachments: [] };
}
const VERDE = 0x17543f;
const TOLDO = 0xd8342f;

// ---------- perfil ----------
export function telaPerfil(dono, perfil, png) {
  return {
    content: '',
    files: [imagem(png, perfil.nome)],
    components: [linha(
      botao(`rec:ver:${dono}:0`, 'Recados', Primary), botao(`dep:ver:${dono}:0`, 'Depoimentos'),
      botao(`clu:de:${dono}`, 'Clube'),
      botao(`per:texto:${dono}`, 'Ver em texto'), botao(`per:mais:${dono}`, 'Mais'),
    ), linha(botao(`con:ver:${dono}`, 'Conquistas'))],
  };
}

export function telaTexto(perfil, { top8, clube, conquistas, visitas, nivel, carteira }) {
  const partes = [`**${seguro(perfil.nome)}**${clube ? ` · ${seguro(clube.nome)}` : ''}`];
  if (nivel) partes.push(`**Nível ${nivel.nivel}:** ${nivel.noNivel} de ${nivel.precisa} XP`);
  partes.push(`**Moedas:** ${carteira.moedas.toLocaleString('pt-BR')} · **Gemas:** ${carteira.gemas.toLocaleString('pt-BR')}`);
  if (perfil.status) partes.push(`“${seguro(perfil.status)}”`);
  for (const [k, r] of [['humor', 'Humor'], ['sobre', 'Sobre mim']]) {
    const visivel = perfil.blocos.find((b) => b.id === k)?.visivel ?? true;
    if (perfil[k] && visivel) partes.push(`**${r}:** ${seguro(perfil[k])}`);
  }
  const ver = (id) => perfil.blocos.find((b) => b.id === id).visivel;
  if (conquistas.length && ver('conquistas')) partes.push(`**Conquistas:** ${conquistas.map((q) => CONQUISTAS[q].nome).join(', ')}`);
  if (top8.length && ver('top8')) partes.push(`**Amigos:** ${top8.map((a) => seguro(a.nome)).join(', ')}`);
  if (perfil.piclog && perfil.legenda && ver('piclog')) partes.push(`**Piclog:** ${seguro(perfil.legenda)}`);
  if (clube && ver('clubes')) partes.push(`**Clube:** ${seguro(clube.nome)}`);
  partes.push(`**Visitas:** ${visitas}`);
  return {
    content: cortar(partes.join('\n'), 2000),
    components: [],
  };
}

export function telaMais(dono, { ehDono, bloqueado }) {
  if (ehDono) return { content: 'Este é o seu perfil.', components: [linha(botao('ed:abrir', 'Editar perfil', Primary), botao('av:abrir', 'Avisos'), botao('pri:abrir', 'Privacidade'))] };
  return {
    content: 'O que você quer fazer?',
    components: [linha(
      botao(`rec:novo:${dono}`, 'Escrever recado', Primary), botao(`dep:novo:${dono}`, 'Escrever depoimento'),
      botao(`blo:${bloqueado ? 'tirar' : 'por'}:${dono}`, bloqueado ? 'Desbloquear' : 'Bloquear'), botao(`den:perfil:${dono}`, 'Denunciar', Danger),
    )],
  };
}

// ---------- recados e depoimentos ----------
export function telaLista(tipo, dono, nome, { itens, pagina, paginas, total }) {
  const recado = tipo === 'rec';
  const titulo = `**${recado ? 'Recados' : 'Depoimentos'} de ${seguro(nome)}** (${total})`;
  const textos = itens.map((i) => `**${seguro(i.autor_nome)}** ${quando(i.criado_em)}\n${cortar(seguro(i.texto), 330)}`);
  const vazio = recado ? 'Nenhum recado ainda. Que tal deixar o primeiro?' : 'Nenhum depoimento ainda.';
  const componentes = [linha(
    botao(`${tipo}:ver:${dono}:${pagina - 1}`, 'Mais novos', undefined, pagina === 0),
    botao(`${tipo}:ver:${dono}:${pagina + 1}`, 'Mais antigos', undefined, pagina >= paginas - 1),
    botao(`${tipo}:novo:${dono}`, 'Escrever', Primary),
  )];
  if (itens.length) {
    componentes.push(linha(menu(`${tipo}:item`, 'Abrir um item: ler inteiro, apagar, denunciar…',
      itens.map((i) => [`${i.id}:${i.autor}`, `De ${i.autor_nome}`, i.texto.replace(/\s+/g, ' ')]))));
  }
  return { content: cortar([titulo, ...(textos.length ? textos : [vazio])].join('\n\n'), 2000), components: componentes };
}

export function telaItem(tipo, item, { ehDono, ehAutor }) {
  const botoes = [];
  if (ehDono || ehAutor) botoes.push(botao(`${tipo}:apagar:${item.id}`, 'Apagar', Danger));
  if (!ehAutor) botoes.push(botao(`den:${tipo === 'rec' ? 'recado' : 'depoimento'}:${item.id}`, 'Denunciar'));
  return { content: cortar(`**${seguro(item.autor_nome)}** ${quando(item.criado_em)}\n\n${seguro(item.texto)}`, 2000), components: [linha(...botoes)] };
}

// ---------- formulários ----------
const campo = (id, rotulo, { valor = '', max, min = 0, longo = false, dica, obrigatorio = false } = {}) => {
  const t = new TextInputBuilder().setCustomId(id).setStyle(longo ? TextInputStyle.Paragraph : TextInputStyle.Short).setRequired(obrigatorio).setMaxLength(max);
  if (min) t.setMinLength(min);
  if (valor) t.setValue([...valor].slice(0, max).join(''));
  const l = new LabelBuilder().setLabel(rotulo).setTextInputComponent(t);
  return dica ? l.setDescription(cortar(dica, 100)) : l;
};
const formulario = (id, titulo, ...campos) => new ModalBuilder().setCustomId(id).setTitle(titulo).addLabelComponents(...campos);

export const formRecado = (dono) => formulario(`rec:enviar:${dono}`, 'Deixar um recado', campo('texto', 'Seu recado', { max: LIMITES.recado, longo: true, obrigatorio: true, dica: 'Todo mundo no servidor pode ler.' }));
export const formDepoimento = (dono) => formulario(`dep:enviar:${dono}`, 'Escrever um depoimento', campo('texto', 'Seu depoimento', { max: LIMITES.depoimento, longo: true, obrigatorio: true, dica: 'Só aparece se a pessoa aceitar. Substitui o seu anterior.' }));
export const formDenuncia = (tipo, alvo) => formulario(`den:enviar:${tipo}:${alvo}`, 'Denunciar para a staff', campo('motivo', 'O que aconteceu?', { max: LIMITES.motivo, longo: true, obrigatorio: true, dica: 'A pessoa denunciada não fica sabendo quem denunciou.' }));
export const formSuspender = (denuncia) => formulario(`mod:suspender:${denuncia}`, 'Suspender',
  campo('dias', 'Dias: 1, 7, 30 ou 0 para sem prazo', { max: 2, valor: '7', obrigatorio: true }),
  campo('motivo', 'Motivo', { max: LIMITES.motivo, longo: true, obrigatorio: true, dica: 'A pessoa vê este texto.' }));
export const formPalavras = (lista) => formulario('mod:palavras', 'Palavras proibidas', campo('lista', 'Uma por linha', { max: 4000, longo: true, valor: lista.join('\n'), dica: 'Vale a palavra inteira, com ou sem acento.' }));

const formImagem = (id) => () => new ModalBuilder().setCustomId(`ed:enviarimagem:${id}`).setTitle(IMAGENS[id].nome).addLabelComponents(
  new LabelBuilder().setLabel('Imagem').setDescription(cortar(`${IMAGENS[id].dica} PNG, JPG ou WebP, até 8 MB.`, 100))
    .setFileUploadComponent(new FileUploadBuilder().setCustomId('arquivo').setMinValues(1).setMaxValues(1).setRequired(true)),
);
export const FORMS_EDITOR = {
  ...Object.fromEntries(Object.keys(IMAGENS).map((id) => [id, formImagem(id)])),
  frases: (p) => formulario('ed:salvarfrases', 'Nome e frases',
    campo('nome', 'Nome no perfil', { max: LIMITES.nome, valor: p.nome, obrigatorio: true }), campo('status', 'Frase de status', { max: LIMITES.status, valor: p.status }),
    campo('humor', 'Humor', { max: LIMITES.humor, valor: p.humor })),
  sobre: (p) => formulario('ed:salvarsobre', 'Sobre mim',
    campo('sobre', 'Sobre mim', { max: LIMITES.sobre, longo: true, valor: p.sobre })),
  piclog: (p) => new ModalBuilder().setCustomId('ed:enviarpiclog').setTitle('Piclog').addLabelComponents(
    new LabelBuilder().setLabel(p.piclog ? 'Imagem nova (opcional)' : 'Imagem').setDescription('PNG, JPG ou WebP, até 8 MB. A staff também vê as imagens enviadas.')
      .setFileUploadComponent(new FileUploadBuilder().setCustomId('arquivo').setMinValues(p.piclog ? 0 : 1).setMaxValues(1).setRequired(!p.piclog)),
    campo('legenda', 'Legenda (opcional)', { max: LIMITES.legenda, valor: p.legenda })),
};
// ---------- clubes ----------
export const formClube = (clube) => new ModalBuilder().setCustomId(clube ? `clu:salvar:${clube.id}` : 'clu:criar').setTitle(clube ? 'Editar clube' : 'Criar clube').addLabelComponents(
  campo('nome', 'Nome do clube', { max: LIMITES.clube, valor: clube?.nome, obrigatorio: true }),
  new LabelBuilder().setLabel(clube ? 'Imagem nova (opcional)' : 'Imagem do clube').setDescription('Aparece ao lado do nome de quem participa. PNG sem fundo fica melhor. Até 8 MB.')
    .setFileUploadComponent(new FileUploadBuilder().setCustomId('arquivo').setMinValues(clube ? 0 : 1).setMaxValues(1).setRequired(!clube)));

const pessoas = (n) => `${n} ${n === 1 ? 'pessoa' : 'pessoas'}`;
export function telaClubes({ itens, pagina, paginas, total }, png, { podeCriar = false } = {}) {
  const botoes = [
    ...(paginas > 1 ? [botao(`clu:todos:${pagina - 1}`, 'Anteriores', undefined, pagina === 0), botao(`clu:todos:${pagina + 1}`, 'Próximos', undefined, pagina >= paginas - 1)] : []),
    ...(podeCriar ? [botao('clu:novo', 'Criar clube', Success)] : []),
  ];
  return quadro({
    cor: VERDE, png, nome: 'clubes.png',
    descricao: total ? `Clubes: ${itens.map((c) => `${c.nome}, ${pessoas(c.total)}${c.dentro ? ', seu clube' : ''}`).join('; ')}` : 'Nenhum clube ainda',
    texto: total ? '' : podeCriar ? 'Crie o primeiro!' : 'Volte em breve!',
    linhas: [
      ...(itens.length ? [linha(menu('clu:abrir', 'Abrir um clube', itens.map((c) => [c.id, c.nome, `${pessoas(c.total)}${c.dentro ? ' · seu clube' : ''}`])))] : []),
      ...(botoes.length ? [linha(...botoes)] : []),
    ],
  });
}

export const telaSemClube = (nome) => quadro({ cor: VERDE, texto: `**${seguro(nome)}** ainda não está em um clube.`, linhas: [linha(botao('clu:todos:0', 'Ver os clubes', Primary))] });

export function telaClube(c, png, { podeEditar = false, nota } = {}) {
  return quadro({
    cor: VERDE, png, nome: 'clube.png',
    descricao: `Clube ${c.nome}, ${pessoas(c.pessoas.length)}${c.pessoas.length ? `: ${c.pessoas.slice(0, 40).map((p) => p.nome).join(', ')}` : ''}`,
    texto: [nota, c.outro && `Você está em **${seguro(c.outro)}**. Cada pessoa tem um clube só, então entrar aqui faz você sair de lá.`].filter(Boolean).join('\n'),
    linhas: [linha(
      c.dentro ? botao(`clu:sair:${c.id}`, 'Sair do clube') : botao(`clu:entrar:${c.id}`, c.outro ? 'Trocar para este clube' : 'Entrar no clube', Success),
      botao('clu:todos:0', 'Ver todos'),
      ...(podeEditar ? [botao(`clu:editar:${c.id}`, 'Editar'), botao(`clu:apagar:${c.id}`, 'Apagar', Danger)] : []),
    )],
  });
}

export const telaApagarClube = (c) => quadro({
  cor: TOLDO, texto: `**Apagar o clube ${seguro(c.nome)}?** Ele some do perfil de ${pessoas(c.pessoas.length)}. Não dá para desfazer.`,
  linhas: [linha(botao(`clu:confirmar:${c.id}`, 'Apagar clube', Danger), botao(`clu:ver:${c.id}`, 'Voltar'))],
});

// ---------- conquistas ----------
export function telaConquistas({ ganhas, destaques }, png, { nome, ehDono }) {
  const faltam = Object.entries(CONQUISTAS).filter(([id]) => !ganhas.includes(id));
  const escolha = ganhas.length && new StringSelectMenuBuilder().setCustomId('con:destacar').setPlaceholder('Destacar até 4 no perfil')
    .setMinValues(0).setMaxValues(Math.min(4, ganhas.length))
    .addOptions(ganhas.map((id) => ({ value: id, label: CONQUISTAS[id].nome, description: CONQUISTAS[id].como, default: destaques.includes(id) })));
  return {
    content: cortar([
      `**Conquistas de ${seguro(nome)}** · ${ganhas.length} de ${Object.keys(CONQUISTAS).length}`,
      ehDono && faltam.length && `**Faltam:**\n${faltam.map(([, q]) => `- ${q.nome}: ${q.como.toLowerCase()}`).join('\n')}`,
    ].filter(Boolean).join('\n'), 2000),
    files: [new AttachmentBuilder(png, { name: 'conquistas.png', description: cortar(`Conquistas: ${ganhas.map((id) => CONQUISTAS[id].nome).join(', ') || 'nenhuma ainda'}`, 1000) })],
    attachments: [],
    components: ehDono && escolha ? [linha(escolha)] : [],
  };
}

export const textoConquistaNova = (ids) => `🏅 **Conquista nova: ${ids.map((id) => CONQUISTAS[id].nome).join(', ')}!** Você ganhou ${quantia({ gemas: ids.length * GANHOS.gemasPorConquista })}. Destaque no seu perfil em /conquistas.`;

// ---------- editor ----------
export const ABAS = { tema: 'Tema', imagens: 'Foto, banner e fundo', piclog: 'Piclog', textos: 'Textos', amigos: 'Amigos', blocos: 'Blocos' };

export function telaEditor({ perfil: p, mudou, podeDesfazer }, png, { aba = 'tema', sel, nota, compras = [], amigos = [] } = {}) {
  const meio = {
    tema: () => [linha(menu('ed:tema', 'Escolha um tema', Object.entries(TEMAS).filter(([id]) => !PRECOS[`tema:${id}`] || compras.includes(`tema:${id}`) || id === p.tema).map(([id, x]) => [id, x.nome, `Fonte ${FONTES[x.fonteTexto].nome.toLowerCase()}, moldura ${MOLDURAS[x.moldura].toLowerCase()}`]), p.tema))],
    imagens: () => [
      linha(...Object.entries(IMAGENS).map(([id, x]) => botao(`ed:form:${id}`, `${p[id] ? 'Trocar' : 'Enviar'}: ${x.nome}`, Primary))),
      linha(botao('ed:tirarimagem:retrato', 'Usar a foto do Discord', undefined, !p.retrato), botao('ed:tirarimagem:faixa', 'Usar o banner do Discord', undefined, !p.faixa), botao('ed:tirarimagem:papel', 'Usar o fundo do tema', undefined, !p.papel)),
    ],
    piclog: () => [linha(botao('ed:form:piclog', p.piclog ? 'Trocar imagem ou legenda' : 'Enviar imagem', Primary), botao('ed:tirarpiclog', 'Tirar do perfil', undefined, !p.piclog))],
    textos: () => [linha(botao('ed:form:frases', 'Nome e frases', Primary), botao('ed:form:sobre', 'Sobre mim', Primary))],
    amigos: () => {
      const escolha = new UserSelectMenuBuilder().setCustomId('top:definir').setPlaceholder('Escolha até 8 pessoas').setMinValues(0).setMaxValues(8);
      if (amigos.length) escolha.setDefaultUsers(amigos.map((a) => a.id));
      return [linha(escolha), ...(amigos.length > 1 ? [linha(menu('top:subir', 'Subir uma posição', amigos.slice(1).map((a, i) => [a.id, `Subir ${a.nome}`, `Hoje em ${i + 2}º`])))] : [])];
    },
    blocos: () => {
      const b = p.blocos.find((x) => x.id === sel) ?? p.blocos[0];
      return [
        linha(menu('ed:bloco', 'Qual bloco?', p.blocos.map((x) => [x.id, BLOCOS[x.id], x.visivel ? `Coluna ${x.coluna}` : 'Escondido']), b.id)),
        linha(botao(`ed:mover:${b.id}:-1`, 'Subir'), botao(`ed:mover:${b.id}:1`, 'Descer'), botao(`ed:coluna:${b.id}`, 'Trocar de coluna'), botao(`ed:mostrar:${b.id}`, b.visivel ? 'Esconder' : 'Mostrar')),
      ];
    },
  };
  return {
    content: [mudou ? '**Editando.** Só você vê isto. Clique em Salvar para publicar.' : '**Este é o seu perfil agora.** Mude à vontade: nada é publicado antes de Salvar.', { tema: 'Tem mais temas em /loja.', imagens: 'O fundo ganha as cores e a textura do tema, e muda junto quando você troca de tema.', amigos: 'Os amigos mudam na hora, sem precisar de Salvar.' }[aba], nota].filter(Boolean).join('\n'),
    files: [imagem(png, p.nome)],
    attachments: [],
    components: [
      linha(menu('ed:aba', 'O que você quer mudar?', nomes(ABAS), aba)),
      ...meio[aba](),
      linha(botao('ed:salvar', 'Salvar', Success, !mudou), botao('ed:descartar', 'Descartar', undefined, !mudou), botao('ed:desfazer', 'Voltar à versão anterior', undefined, !podeDesfazer)),
    ],
  };
}

// ---------- loja ----------
const saldo = ({ moedas, gemas }) => `${moedas.toLocaleString('pt-BR')} moedas e ${gemas.toLocaleString('pt-BR')} ${gemas === 1 ? 'gema' : 'gemas'}`;
const etiquetaDePreco = (item, compras) => (compras.includes(item) ? 'já é seu' : quantia(PRECOS[item]));
export function telaLoja(estado, png, nota) {
  const { bonus, compras, atrasado } = estado;
  const escolha = (tipo, dica) => linha(menu(`loj:${tipo}`, dica, itensDaLoja(tipo).map((item) => [item, nomeDoItem(item).replace(/^\S+ /, ''), etiquetaDePreco(item, compras)])));
  return quadro({
    cor: TOLDO, png, nome: 'loja.png',
    descricao: `Loja do Robbie. Você tem ${saldo(estado)}. À venda: ${Object.keys(PRECOS).map((i) => `${nomeDoItem(i)}, ${etiquetaDePreco(i, compras)}`).join('; ')}`,
    texto: [nota, atrasado && `Pelos níveis que você já tinha, ganhou ${quantia(atrasado)}.`].filter(Boolean).join('\n'),
    linhas: [
      escolha('tema', 'Ver um tema de perfil'), escolha('cor', 'Ver uma cor para o nome'),
      linha(botao('loj:bonus', bonus ? `Pegar ${quantia({ moedas: GANHOS.bonusDoDia })} de hoje` : 'Bônus de hoje já pego', Success, !bonus)),
    ],
  });
}

export function telaItemDaLoja(item, estado, png, nota) {
  const [tipo, id] = item.split(':');
  const meu = estado.compras.includes(item);
  return quadro({
    cor: tipo === 'cor' ? CORES[id].cor : TOLDO, png, nome: 'item.png',
    descricao: `${nomeDoItem(item)}, ${etiquetaDePreco(item, estado.compras)}. ${tipo === 'tema' ? 'Mostra o seu perfil com esse tema.' : 'Mostra o seu nome com essa cor.'} Você tem ${saldo(estado)}.`,
    texto: nota,
    linhas: [linha(
      meu ? botao(`loj:usar:${item}`, 'Usar agora', Success) : botao(`loj:comprar:${item}`, `Comprar por ${quantia(PRECOS[item])}`, Success),
      botao('loj:abrir', 'Voltar para a loja'),
    )],
  });
}

// ---------- baú diário ----------
const faixa = ([a, b], nome) => (a === b ? quantia({ [nome]: a }) : `${a.toLocaleString('pt-BR')} a ${quantia({ [nome]: b })}`);
const tabelaDeBaus = (tabela) => Object.entries(tabela).map(([id, b]) => `• **${RARIDADES[id].nome}** (${b.peso}%): ${faixa(b.moedas, 'moedas')}${b.chance === 100 ? ` e ${faixa(b.gemas, 'gemas')}` : `, com ${b.chance}% de chance de vir ${faixa(b.gemas, 'gemas')}`}`).join('\n');
export const AJUDA_DOS_BAUS = [
  `**Baú diário**\nUm por dia, de graça. A raridade é sorteada na hora de abrir.\n${tabelaDeBaus(DIARIO)}`,
  `**Mega-baú**\nAbra o baú diário ${SEQUENCIA} dias seguidos para ganhar um. Se pular um dia, a contagem recomeça. O mega-baú que você já ganhou fica guardado até você abrir.\n${tabelaDeBaus(MEGA)}`,
  'O dia vira à meia-noite, no horário de Brasília.',
].join('\n\n');

export function telaBau(estado, momento, bau, png) {
  const qual = bau && `${bau.mega ? 'Mega-baú' : 'Baú'} ${RARIDADES[bau.raridade].nome.toLowerCase()}`;
  const trilha = `Trilha: ${estado.feitos} de ${SEQUENCIA} dias.${estado.megas ? ` Mega-baús para abrir: ${estado.megas}.` : ''}`;
  const botoes = momento === 'suspense' ? [] : [
    ...(estado.podeAbrir ? [botao('bau:abrir', 'Abrir o baú de hoje', Success)] : []),
    ...(estado.megas ? [botao(`bau:mega:${estado.megasAbertos}`, estado.megas === 1 ? 'Abrir o mega-baú' : `Abrir mega-baú (${estado.megas})`, Danger)] : []),
    botao('bau:ajuda', 'Chances e prêmios'),
  ];
  return quadro({
    cor: bau ? parseInt(RARIDADES[bau.raridade].cor.slice(1), 16) : 0x1b2145, png, nome: 'bau.png',
    descricao: `${momento === 'pronto' ? 'O baú de hoje está esperando.' : momento === 'suspense' ? `${qual}, abrindo.` : `${qual} aberto: ${quantia(bau)}.`} ${trilha}`,
    texto: momento === 'suspense' || estado.podeAbrir ? undefined : `Próximo baú ${quando(estado.vira)}`,
    linhas: botoes.length ? [linha(...botoes)] : [],
  });
}

// ---------- missões ----------
export const AJUDA_DAS_MISSOES = [
  '**Como funcionam as missões**',
  'O prêmio cai sozinho na carteira quando você cumpre. Não precisa resgatar.',
  '• **Mensagens:** conta uma por minuto, igual ao XP. Mandar várias seguidas não adianta.',
  '• **Call:** precisa de outra pessoa junto, com o seu som ligado.',
  '• **Minigames:** conta quando a partida acaba. O limite diário de prêmio dos jogos não atrapalha.',
  '• **Visitas:** abra o perfil de outras pessoas com /perfil. Cada perfil conta uma vez por dia.',
  '• **Comunidade:** todo mundo soma junto, e cada pessoa conta até um quarto da meta. Quem fez a sua parte ganha o prêmio quando a meta é batida.',
  'As diárias mudam à meia-noite, e as semanais na segunda-feira, no horário de Brasília.',
].join('\n');
const premioDe = (p) => `**${p.texto}**: ${quantia(p)}`;
export const textoDasMissoes = (premios) => `🎯 ${premios.length === 1 ? 'Missão cumprida!' : 'Missões cumpridas!'}\n${premios.map(premioDe).join('\n')}`;

export function telaMissoes(estado, png) {
  const { diarias, semanais, comunidade: k } = estado;
  const ler = (g) => g.lista.map((x) => `${x.texto}, ${x.feita ? 'cumprida' : `${x.valor} de ${x.alvo}`}, ${x.moedas} moedas`).join('; ');
  return quadro({
    cor: 0xc99763, png, nome: 'missoes.png',
    descricao: `Diárias: ${ler(diarias)}. Todas: ${quantia({ gemas: diarias.gemas })}. Semanais: ${ler(semanais)}. Todas: ${quantia({ gemas: semanais.gemas })}. Comunidade: ${k.texto}, ${k.cumprida ? 'cumprida' : `${k.total} de ${k.meta}`}. Sua parte: ${k.minha}.`,
    texto: [`Diárias novas ${quando(estado.viraDia)} · Semanais novas ${quando(estado.viraSemana)}`, estado.semXp && 'O seu XP está desligado em /privacidade, então mensagens e call não contam para as missões.'].filter(Boolean).join('\n'),
    linhas: [linha(botao('jog:abrir', 'Minigames', Primary), botao('loj:abrir', 'Loja', Primary), botao('mis:ajuda', 'Como funciona'), botao('mis:abrir', 'Atualizar'))],
  });
}

// ---------- minigames ----------
const ROXO = 0x2b2350;
const premioEmTexto = (v) => (v.fim !== 'ganhou' ? '' : v.recebeu ? ` Você ganhou ${quantia({ moedas: v.recebeu })}.` : ' O prêmio de hoje já acabou, mas dá para continuar jogando.');

export function telaMinigames(estado, png) {
  const { jogos, hoje, limite } = estado;
  const lista = Object.entries(JOGOS);
  return quadro({
    cor: ROXO, png, nome: 'minigames.png',
    descricao: `Minigames. ${lista.map(([jogo, nome]) => `${nome}: até ${PREMIO_MAXIMO[jogo]} moedas, ${jogos[jogo].vitorias} vitória(s)`).join('. ')}. Perder não custa nada. Prêmio de hoje: ${hoje} de ${limite} moedas. Você tem ${saldo(estado)}.`,
    // Em duas linhas, como na imagem.
    linhas: [0, 2].map((n) => linha(...lista.slice(n, n + 2).map(([jogo, nome]) => botao(`jog:jogar:${jogo}`, `${jogos[jogo].aberta ? 'Continuar: ' : ''}${nome}`, Primary)))).concat(linha(botao('mis:abrir', 'Missões'))),
  });
}

const depoisDoJogo = (v) => linha(...(v.fim ? [botao(`jog:jogar:${v.jogo}`, 'Jogar de novo', Success)] : []), botao('jog:abrir', 'Minigames'));

/** Um botão para cada casa do mapa, na mesma posição da imagem. */
export function telaTesouro(v, png) {
  const casa = (n) => {
    const p = v.cavadas.find((k) => k.casa === n)?.pista;
    const estilo = p === 'bau' ? Success : p === 'pelando' || p === 'quente' ? Danger : p === 'morno' ? Primary : ButtonStyle.Secondary;
    return botao(`jog:cavar:${v.numero}:${n}`, nomeDaCasa(n), estilo, Boolean(p || v.fim));
  };
  const fim = v.fim === 'ganhou' ? `Você achou o baú!${premioEmTexto(v)}` : v.fim ? `Acabaram as pás. O baú estava em ${nomeDaCasa(v.bau)}.` : v.pas === 1 ? 'Resta 1 pá.' : `Restam ${v.pas} pás.`;
  return quadro({
    cor: 0xd8b36a, png, nome: 'tesouro.png',
    descricao: `Mapa de ${LADO} por ${LADO} casas. ${v.cavadas.map((k) => `${nomeDaCasa(k.casa)}: ${PISTAS[k.pista] ?? 'baú'}`).join(', ') || 'Nenhuma casa cavada'}. ${fim}`,
    linhas: [...Array.from({ length: LADO }, (_, y) => linha(...Array.from({ length: LADO }, (_x, x) => casa(y * LADO + x)))), depoisDoJogo(v)],
  });
}

export function telaBlackjack(v, png) {
  const mao = (cartas) => cartas.map((k) => (k ? `${k.figura} de ${k.naipe}` : 'uma carta virada')).join(', ');
  const fim = { ganhou: `Você ganhou!${premioEmTexto(v)}`, perdeu: 'O Robbie ganhou.', empate: 'Empate.', estourou: 'Você passou de 21.' }[v.fim] ?? 'Sua vez.';
  return quadro({
    cor: 0x14684a, png, nome: 'blackjack.png',
    descricao: `Você tem ${v.soma}: ${mao(v.eu)}. O Robbie mostra ${v.somaDaMesa}: ${mao(v.mesa)}. ${fim}`,
    linhas: [
      ...(v.fim ? [] : [linha(botao(`jog:pedir:${v.numero}:${v.eu.length}`, 'Pedir carta', Primary), botao(`jog:parar:${v.numero}:${v.eu.length}`, 'Parar', Danger))]),
      depoisDoJogo(v),
    ],
  });
}

/** Um botão para cada carta, na mesma posição da imagem. */
export function telaMemoria(v, png) {
  const carta = (n) => {
    const achada = v.achadas.includes(n);
    return botao(`jog:virar:${v.numero}:${n}:${v.vez}`, nomeDaCarta(n), achada ? Success : v.viradas.includes(n) ? Primary : ButtonStyle.Secondary, Boolean(achada || v.fim || (v.viradas.length === 1 && v.viradas[0] === n)));
  };
  const vistas = v.cartas.map((f, n) => f && `${nomeDaCarta(n)}: ${FIGURAS_MEMORIA[f]}`).filter(Boolean).join(', ');
  const fim = v.fim === 'ganhou' ? `Você achou todos os pares!${premioEmTexto(v)}` : v.fim ? 'Acabaram as chances.' : v.restam === 1 ? 'Só mais um erro.' : `Você pode errar mais ${v.restam} vezes.`;
  return quadro({
    cor: 0xb93a5a, png, nome: 'memoria.png',
    descricao: `Jogo da memória com 16 cartas. ${vistas ? `À vista: ${vistas}` : 'Todas viradas para baixo'}. ${fim}`,
    linhas: [...Array.from({ length: LADO_MEMORIA }, (_, y) => linha(...Array.from({ length: LADO_MEMORIA }, (_x, x) => carta(y * LADO_MEMORIA + x)))), depoisDoJogo(v)],
  });
}

export function telaPalavra(v, png) {
  const letra = (l) => {
    const feita = v.tentadas.find((x) => x.letra === l);
    return botao(`jog:letra:${v.numero}:${l}`, l, feita ? (feita.certa ? Success : Danger) : ButtonStyle.Secondary, Boolean(feita));
  };
  const fim = v.fim === 'ganhou' ? `Você acertou!${premioEmTexto(v)}` : v.fim ? 'Os balões acabaram.' : v.baloes === 1 ? 'Resta 1 balão.' : `Restam ${v.baloes} balões.`;
  return quadro({
    cor: 0x1f6fb2, png, nome: 'palavra.png',
    descricao: `Palavra secreta. Dica: ${v.dica}. ${v.casas.map((l) => l ?? 'vazio').join(' ')}. ${fim}`,
    linhas: [...(v.fim ? [] : Array.from({ length: Math.ceil(LETRAS.length / 5) }, (_, y) => linha(...[...LETRAS.slice(y * 5, y * 5 + 5)].map(letra)))), depoisDoJogo(v)],
  });
}
export const TELAS_DE_JOGO = { tesouro: telaTesouro, palavra: telaPalavra, memoria: telaMemoria, blackjack: telaBlackjack };

// ---------- avisos e privacidade ----------
export function telaAvisos(avisos, pendente) {
  const partes = [];
  if (pendente) partes.push(`**Depoimento esperando você** (${pendente.total})\nDe **${seguro(pendente.autor_nome)}**:\n${seguro(pendente.texto)}`);
  partes.push(avisos.length ? `**Últimos avisos**\n${avisos.map((a) => `${quando(a.criado_em)} ${seguro(a.texto)}`).join('\n')}` : 'Nenhum aviso por enquanto.');
  return {
    content: cortar(partes.join('\n\n'), 2000),
    components: pendente ? [linha(botao(`dep:aceitar:${pendente.id}`, 'Aceitar', Success), botao(`dep:recusar:${pendente.id}`, 'Recusar'), botao(`den:depoimento:${pendente.id}`, 'Denunciar', Danger))] : [],
  };
}

// ---------- níveis ----------
export function telaRanking(lista, eu, id) {
  const linhas = lista.map((l, i) => `${['🥇', '🥈', '🥉'][i] ?? `${i + 1}.`} **${seguro(l.nome)}** · nível ${l.nivel} · ${l.xp.toLocaleString('pt-BR')} XP`);
  if (eu.posicao && !lista.some((l) => l.id === id)) linhas.push(`\nVocê está em ${eu.posicao}º, no nível ${eu.nivel}.`);
  return { embeds: [new EmbedBuilder().setColor(0x8a2be2).setTitle('🏆 | Ranking do Project Club').setDescription(linhas.join('\n') || 'Ninguém tem XP ainda. Converse no chat ou entre em uma call!')] };
}

export function telaPrivacidade(m, bloqueados, xpLigado = true) {
  return {
    content: [
      '**Privacidade**',
      `**Visitantes recentes:** ${m.visitantes_ligado ? 'ligado. Você vê quem passou e aparece para quem também ligou.' : 'desligado. Ninguém sabe que você visitou.'}`,
      `**Resumo por mensagem direta:** ${m.dm_ligada ? 'ligado, no máximo um por dia.' : 'desligado.'}`,
      `**Níveis e XP:** ${xpLigado ? 'ligado. Conto quantas mensagens você manda e seus minutos em call.' : 'desligado. Não conto nada seu.'}`,
      '',
      'Eu guardo seu ID, nome, perfil, imagens, recados, depoimentos, amigos, clube, conquistas, XP, moedas, gemas, compras, partidas dos minigames, missões, baús, bloqueios, visitas (30 dias) e avisos (60 dias). Não leio o texto das conversas. Se você sair, seu perfil some na hora e é apagado em 30 dias.',
      'Denúncias e ações da staff ficam por 180 dias, mesmo que você apague os seus dados.',
    ].join('\n'),
    components: [
      linha(botao('pri:alternar:visitantes', m.visitantes_ligado ? 'Desligar visitantes' : 'Ligar visitantes'), botao('pri:visitantes', 'Quem passou por aqui', undefined, !m.visitantes_ligado), botao('pri:alternar:dm', m.dm_ligada ? 'Desligar mensagens' : 'Ligar mensagens')),
      ...(bloqueados.length ? [linha(menu('pri:desbloquear', 'Desbloquear alguém', bloqueados.map((b) => [b.id, b.nome])))] : []),
      linha(botao('pri:xp', xpLigado ? 'Desligar XP e apagar o meu' : 'Ligar XP'), botao('pri:baixar', 'Baixar meus dados'), botao('pri:apagar', 'Apagar meus dados', Danger)),
    ],
  };
}

export const telaConfirmarApagar = () => ({
  content: '**Apagar tudo?** Seu perfil, suas imagens, os recados e depoimentos que você recebeu e os que escreveu em outros perfis somem. Não dá para desfazer.\nSe você continuar conversando aqui, o XP volta a contar do zero. Para evitar isso, volte e desligue o XP antes.',
  components: [linha(botao('pri:confirmar', 'Apagar tudo', Danger), botao('pri:abrir', 'Voltar'))],
});

export const telaVisitantes = (lista) => ({
  content: lista.length ? `**Quem passou por aqui**\n${lista.map((v) => `${quando(v.quando)} ${seguro(v.nome)}`).join('\n')}` : 'Ninguém que também ligou essa opção passou por aqui ainda.',
  components: [linha(botao('pri:abrir', 'Voltar'))],
});

// ---------- staff ----------
export const telaDenuncia = (d) => ({
  content: cortar(`**Denúncia ${d.id}** · ${d.tipo}\nAutor: <@${d.acusado}> (${d.acusado})\nDenunciado por: <@${d.denunciante}>\n**Motivo:** ${seguro(d.motivo)}\n**Conteúdo:**\n${seguro(d.conteudo)}`, 2000),
  components: [linha(
    botao(`mod:resolver:${d.id}:removida`, d.tipo === 'perfil' ? 'Limpar perfil' : 'Remover', Danger),
    botao(`mod:resolver:${d.id}:ignorada`, 'Ignorar'), botao(`mod:suspender:${d.id}`, 'Suspender'),
  )],
});

export const telaImagemStaff = (dono, img) => ({
  content: img.status === 'pendente'
    ? `**Imagem esperando aprovação** de <@${dono}>. Quem entrou há menos de 7 dias precisa do seu ok.`
    : `**Imagem nova** no perfil de <@${dono}>.`,
  files: [new AttachmentBuilder(Buffer.from(img.dados), { name: 'SPOILER_imagem.webp' })],
  components: [linha(...(img.status === 'pendente' ? [botao(`mod:aprovar:${img.id}`, 'Aprovar', Success)] : []), botao(`mod:remover:${img.id}`, 'Remover', Danger))],
});

export const telaRegistro = (itens) => ({
  content: itens.length ? cortar(itens.map((r) => `${quando(r.criado_em)} <@${r.staff}> ${seguro(r.acao)}: ${/^\d+$/.test(r.alvo) ? `<@${r.alvo}>` : seguro(r.alvo)}. ${cortar(seguro(r.motivo), 90)}`).join('\n'), 2000) : 'Nenhuma ação registrada.',
});

// ---------- suporte ----------
const BALCAO = 0x1f4e5f;
const numeroDoTicket = (id) => String(id).padStart(4, '0');
export const telaSuporte = (png) => quadro({
  cor: BALCAO, png, nome: 'suporte.png', descricao: 'Precisa de ajuda? Dúvida, problema ou sugestão: conte para a gente. Clique no botão, conte o que houve e fale com a staff em particular.',
  texto: 'Clique no botão, escolha o assunto e conte o que houve. Abro um tópico que só você e a staff veem.',
  linhas: [linha(botao('tic:novo', 'Abrir atendimento', Success))],
});

export const formTicket = () => new ModalBuilder().setCustomId('tic:criar').setTitle('Abrir atendimento').addLabelComponents(
  new LabelBuilder().setLabel('Assunto').setStringSelectMenuComponent(menu('assunto', 'Escolha um', Object.entries(ASSUNTOS)).setRequired(true)),
  new LabelBuilder().setLabel('O que está acontecendo?').setDescription('Depois você pode mandar mais mensagens e prints. Nunca envie senhas.')
    .setTextInputComponent(new TextInputBuilder().setCustomId('texto').setStyle(TextInputStyle.Paragraph).setMaxLength(1000).setRequired(true)),
);
export const formFecharTicket = (ticket) => new ModalBuilder().setCustomId(`tic:fechar:${ticket.id}`).setTitle(`Fechar o atendimento ${numeroDoTicket(ticket.id)}?`).addLabelComponents(
  new LabelBuilder().setLabel('Como terminou? (opcional)').setDescription('Aparece no tópico e no canal da staff.')
    .setTextInputComponent(new TextInputBuilder().setCustomId('nota').setStyle(TextInputStyle.Paragraph).setMaxLength(500).setRequired(false)),
);

/** Primeira mensagem do tópico. */
export const telaTicket = (ticket, pedido) => quadro({
  cor: BALCAO,
  texto: `## Atendimento ${numeroDoTicket(ticket.id)}\n**Assunto:** ${ASSUNTOS[ticket.assunto]}\n**Aberto por:** <@${ticket.membro}>\n\n${seguro(pedido)}\n\n-# Alguém da staff responde aqui. Nunca envie senhas, nem se pedirem.`,
  linhas: [linha(botao(`tic:atender:${ticket.id}`, 'Atender (staff)', Primary), botao(`tic:fechar:${ticket.id}`, 'Fechar atendimento', Danger))],
});
export const telaTicketStaff = (ticket, pedido) => ({
  content: cortar(`**Atendimento ${numeroDoTicket(ticket.id)}** · ${ASSUNTOS[ticket.assunto]}\nDe <@${ticket.membro}> em <#${ticket.topico}>\n${seguro(cortar(pedido, 300))}`, 2000),
  components: [linha(botao(`tic:atender:${ticket.id}`, 'Atender', Success), botao(`tic:fechar:${ticket.id}`, 'Fechar'))],
});
const nota = (texto) => (texto ? `\n${seguro(texto)}` : '');
export const telaTicketFechado = (quem, texto) => ({ content: cortar(`**Atendimento fechado** por <@${quem}>.${nota(texto)}\nSe precisar de mais ajuda, abra outro no canal de suporte.`, 2000) });
export const telaTicketFechadoStaff = (ticket, quem, texto) => ({
  content: cortar(`**Atendimento ${numeroDoTicket(ticket.id)} fechado** por <@${quem}>: <#${ticket.topico}>${nota(texto)}`, 2000),
  components: [linha(botao(`tic:reabrir:${ticket.id}`, 'Reabrir'))],
});
export const telaTickets = (lista) => ({
  content: lista.length
    ? cortar(`**${lista.length} ${lista.length === 1 ? 'atendimento aberto' : 'atendimentos abertos'}**\n${lista.slice(0, 15).map((x) => `- ${x.topico ? `<#${x.topico}>` : numeroDoTicket(x.id)} · ${ASSUNTOS[x.assunto]} · ${quando(x.criado_em)} · ${x.atendente ? `com <@${x.atendente}>` : '**esperando**'}`).join('\n')}${lista.length > 15 ? `\n…e mais ${lista.length - 15}.` : ''}`, 2000)
    : 'Nenhum atendimento aberto.',
});

// ---------- Penguin Times ----------
const PRETO = 0x23262b;
export const camposDoJornal = (parte) => {
  if (!Object.hasOwn(PARTES, parte)) throw new ErroUsuario('Essa parte do jornal não existe.');
  return Object.keys(PARTES[parte].campos);
};
export const parteTemFoto = (parte) => Boolean(PARTES[parte]?.foto);

export function formDoJornal(j, parte) {
  const campos = camposDoJornal(parte);
  const p = PARTES[parte];
  const atual = j.dados[parte];
  return new ModalBuilder().setCustomId(`jor:salvar:${j.id}:${parte}`).setTitle(p.nome).addLabelComponents(
    ...campos.map((k) => {
      const x = p.campos[k];
      const l = campo(k, x.nome, { max: x.max, longo: x.longo, obrigatorio: x.obrigatorio, valor: atual?.[k], dica: parte === 'eventos' && k === 'texto' ? 'Separe com barras: quando | nome | detalhe' : undefined });
      if (x.exemplo) l.data.component.setPlaceholder(cortar(x.exemplo, 100));
      return l;
    }),
    ...(p.foto ? [new LabelBuilder().setLabel(p.foto).setDescription(atual?.foto ? 'Deixe vazio para manter a foto atual. Até 8 MB.' : 'Opcional. PNG, JPG ou WebP, até 8 MB.')
      .setFileUploadComponent(new FileUploadBuilder().setCustomId('arquivo').setMinValues(0).setMaxValues(1).setRequired(false))] : []),
  );
}

const nomeDaPagina = (n) => ['capa.jpg', 'verso.jpg'][n];
function folhasDoJornal(j, imagens) {
  const c = new ContainerBuilder().setAccentColor(PRETO);
  paginas(j.dados).forEach((f, n) => {
    const manchetes = [...f.principal, ...f.lateral].map((id) => j.dados[id].titulo || PARTES[id].nome).join('; ');
    c.addMediaGalleryComponents(new MediaGalleryBuilder().addItems((x) => x.setURL(`attachment://${nomeDaPagina(n)}`)
      .setDescription(cortar(`Penguin Times, edição nº ${j.numero}, ${n ? 'verso' : 'capa'}: ${manchetes || 'ainda vazio'}`, 1000))));
  });
  return { c, files: imagens.map((img, n) => new AttachmentBuilder(img, { name: nomeDaPagina(n) })) };
}

/** A mensagem que todo mundo vê. */
export function telaDoJornal(j, imagens) {
  const { c, files } = folhasDoJornal(j, imagens);
  c.addActionRowComponents(linha(botao(`jor:texto:${j.id}`, 'Ler em texto')));
  return { flags: MessageFlags.IsComponentsV2, components: [c], files, allowedMentions: { parse: [] } };
}

export function telaEditorDoJornal(j, imagens, nota) {
  const { c, files } = folhasDoJornal(j, imagens);
  const ids = Object.keys(PARTES);
  const feitas = ids.filter((id) => j.dados[id]);
  const partes = ids.map((id) => botao(`jor:parte:${j.id}:${id}`, PARTES[id].nome, j.dados[id] ? Success : undefined));
  c.addTextDisplayComponents(new TextDisplayBuilder().setContent([
    `**${j.postado ? `Corrigindo a edição nº ${j.numero}` : `Rascunho da edição nº ${j.numero}`}**`,
    nota ?? (feitas.length ? 'Clique em uma parte para escrever ou mudar. As verdes já estão no jornal.' : 'Clique em uma parte para começar. O que ficar vazio não aparece.'),
    ...(j.postado && !nota ? ['O jornal postado só muda quando você clicar em **Atualizar o jornal**.'] : []),
  ].join('\n')));
  c.addActionRowComponents(linha(...partes.slice(0, 4)), linha(...partes.slice(4)));
  if (feitas.length) {
    c.addActionRowComponents(linha(menu(`jor:tirar:${j.id}`, 'Tirar alguma coisa', feitas.flatMap((id) => [
      [id, `Tirar: ${PARTES[id].nome}`], ...(j.dados[id].foto ? [[`${id}.foto`, `Tirar só a foto: ${PARTES[id].nome}`]] : []),
    ]))));
  }
  const canal = new ChannelSelectMenuBuilder().setCustomId(`jor:canal:${j.id}`).setPlaceholder('Onde postar').setChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement);
  if (j.destino) canal.setDefaultChannels(j.destino);
  c.addActionRowComponents(linha(canal), linha(
    ...(j.postado ? [botao(`jor:atualizar:${j.id}`, 'Atualizar o jornal', Primary, !feitas.length || !j.mensagem)] : []),
    botao(`jor:postar:${j.id}`, j.postado ? 'Postar de novo' : 'Postar', j.postado ? undefined : Primary, !feitas.length || !j.destino),
    ...(j.postado ? [] : [botao(`jor:descartar:${j.id}`, 'Descartar', Danger)]),
  ));
  return { flags: MessageFlags.IsComponentsV2, components: [c], files, attachments: [] };
}
export const telaDescartarJornal = (j) => quadro({ cor: PRETO, texto: `Descartar o rascunho da edição nº ${j.numero}? Os textos e as fotos serão apagados.`,
  linhas: [linha(botao(`jor:apagar:${j.id}`, 'Descartar', Danger), botao(`jor:abrir:${j.id}`, 'Voltar'))] });
export const telaAvisoDoJornal = (texto) => quadro({ cor: PRETO, texto });

/** O jornal inteiro em texto, para leitor de tela ou letra pequena. Pode passar de uma mensagem. */
export function telasDoTextoDoJornal(j) {
  const conversa = (x) => lerConversa(x).map((g) => [g.pergunta && `**${seguro(g.pergunta)}**`, g.resposta && seguro(g.resposta)].filter(Boolean).join('\n')).join('\n\n');
  const partes = paginas(j.dados).flatMap((f) => [...f.principal, ...f.lateral]).map((id) => {
    const d = j.dados[id];
    const corpo = id === 'eventos'
      ? [...lerEventos(d.texto).map((e) => `- ${[e.quando, e.titulo, e.detalhe].filter(Boolean).map(seguro).join(': ')}`), ...(d.faixa ? ['', seguro(d.faixa)] : [])].join('\n')
      : ['coluna', 'piadas'].includes(id) ? conversa(d.texto) : seguro(d.texto);
    const titulo = d.titulo ? `${id === 'segredos' ? 'Segredos: ' : ''}${d.titulo}` : PARTES[id].nome;
    return [`### ${seguro(titulo)}`, d.autor && `Por ${seguro(d.autor)}`, d.foto && d.legenda && `Foto: ${seguro(d.legenda)}`, corpo].filter(Boolean).join('\n');
  });
  const blocos = [`## Penguin Times, edição nº ${j.numero}\n${dataPorExtenso(j.data)}`];
  for (const p of temAlgo(j.dados) ? partes : ['Esta edição está vazia.']) {
    if (blocos.at(-1).length + p.length > 2800) blocos.push(p); else blocos[blocos.length - 1] += `\n\n${p}`;
  }
  return blocos.map((texto) => quadro({ cor: PRETO, texto }));
}

// ---------- staff e boas-vindas ----------
const NEVE = 0x2f6f9f;
export const telaBoasVindas = (img, nome, texto) => quadro({ cor: NEVE, png: img, nome: 'boas-vindas.jpg', descricao: `Boas-vindas, ${nome}!`, texto });

/** Cada grupo traz os comandos com ponto e os botões que fazem o mesmo. Uma mensagem V2 aceita até 40 peças. */
export function telaPainelDaStaff({ boas, suporte, clubnet, entrada, estrelas }) {
  const em = (canal) => (canal ? `ligado em <#${canal}>` : 'desligado');
  const fazer = (nome, sub, rotulo, estilo) => botao(`sta:fazer:${nome}:${sub}`, rotulo, estilo);
  const c = new ContainerBuilder().setAccentColor(PRETO);
  const texto = (x) => c.addTextDisplayComponents(new TextDisplayBuilder().setContent(x));
  texto('## Painel da staff\nEscreva o comando ou clique no botão. O que os botões respondem aparece só para quem clicou. `.painel` mostra esta tela.');
  const grupos = [
    [`**Boas-vindas** · ${boas ? `ligadas em <#${boas}>` : 'desligadas'}\n\`.boasvindas\` · \`.boasvindas @pessoa\` · \`.boasvindas ligar\` · \`.boasvindas desligar\``,
      botao('sta:testar', 'Ver o cartão'), botao('sta:ligar', 'Ligar neste canal', Success), botao('sta:desligar', 'Desligar', Danger), botao('sta:texto', 'Mudar a mensagem'), botao('sta:fonte', 'Trocar a fonte')],
    ['**Penguin Times** · só o dono\n`.jornal` · `.jornal corrigir 3`', botao('jor:criar', 'Abrir o editor', Primary)],
    [`**Painel de atendimento** · ${em(suporte)}\n\`.suporte ligar\` · \`.suporte desligar\` · \`.suporte lista\``,
      fazer('suporte', 'ligar', 'Ligar no canal de suporte', Success), fazer('suporte', 'desligar', 'Desligar', Danger), botao('sta:atendimentos', 'Atendimentos abertos')],
    [`**ClubNet** · ${em(clubnet)}\n\`.clubnet ligar\` · \`.clubnet agora\` · \`.clubnet desligar\``,
      fazer('clubnet', 'ligar', 'Ligar neste canal', Success), fazer('clubnet', 'agora', 'Mandar um agora'), fazer('clubnet', 'desligar', 'Desligar', Danger)],
    [`**Cargos de entrada** · ${entrada.length ? entrada.map((id) => `<@&${id}>`).join(' e ') : 'desligados'}\n\`.entrada ligar\` · \`.entrada conferir\` · \`.entrada desligar\``,
      botao('sta:cargos', 'Escolher os cargos', Success), fazer('entrada', 'conferir', 'Conferir'), fazer('entrada', 'desligar', 'Desligar', Danger)],
    [`**Cargos de estrelas** · ${estrelas ? `ligados, com ${estrelas} ${estrelas === 1 ? 'cargo' : 'cargos'}` : 'desligados'}\n\`.estrelas ligar\` · \`.estrelas nivel cargo 10\` · \`.estrelas lista\` · \`.estrelas desligar\``,
      fazer('estrelas', 'ligar', 'Ligar', Success), fazer('estrelas', 'lista', 'Ver a lista'), fazer('estrelas', 'desligar', 'Desligar', Danger)],
    ['**Moderação**\n`.suspender @pessoa 7 motivo` · `.liberar @pessoa motivo` · `.palavras` · `.registro`',
      botao('sta:palavras', 'Palavras proibidas'), botao('sta:registro', 'Registro da staff')],
  ];
  for (const [x, ...botoes] of grupos) { texto(x); c.addActionRowComponents(linha(...botoes)); }
  return { flags: MessageFlags.IsComponentsV2, components: [c], files: [], attachments: [], allowedMentions: { parse: [] } };
}
export const telaAbrir = (id, rotulo) => ({ content: 'Clique para abrir. Só quem é da staff consegue, e só quem clicou vê.', components: [linha(botao(id, rotulo, Primary))] });
export const telaAbrirJornal = (numero) => ({
  content: numero ? `Corrigir a edição nº ${numero} do Penguin Times. O editor aparece só para você.` : 'Penguin Times: o editor aparece só para você.',
  components: [linha(botao(numero ? `jor:corrigir:${numero}` : 'jor:criar', 'Abrir o editor', Primary))],
});
export const telaCargosDeEntrada = () => ({
  content: 'Escolha 1 ou 2 cargos para quem entrar no servidor. Quem já está aqui e não tem recebe na hora.',
  components: [linha(new RoleSelectMenuBuilder().setCustomId('sta:entrar').setPlaceholder('Cargos de entrada').setMinValues(1).setMaxValues(2))],
});
export const formBoasVindas = (texto) => formulario('sta:salvartexto', 'Mensagem de boas-vindas',
  campo('texto', 'Mensagem (vazia volta à padrão)', { max: MAX_TEXTO, longo: true, valor: texto || TEXTO_PADRAO, dica: 'Pode usar {pessoa}, {servidor}, {numero} e {regras}.' }));
export const formFonte = () => new ModalBuilder().setCustomId('sta:salvarfonte').setTitle('Fonte do cartão').addLabelComponents(
  new LabelBuilder().setLabel('Arquivo da fonte').setDescription('TTF, OTF, WOFF ou WOFF2, até 3 MB. Fica só no banco do bot.')
    .setFileUploadComponent(new FileUploadBuilder().setCustomId('arquivo').setMinValues(1).setMaxValues(1).setRequired(true)));
