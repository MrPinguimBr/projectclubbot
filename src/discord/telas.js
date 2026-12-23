// Monta o que aparece na tela. Não lê o banco nem decide permissões.
import {
  ActionRowBuilder, AttachmentBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder, FileUploadBuilder, LabelBuilder, ModalBuilder,
  StringSelectMenuBuilder, TextInputBuilder, TextInputStyle, UserSelectMenuBuilder, escapeMarkdown,
} from 'discord.js';
import { CORES } from '../cores.js';
import { GANHOS, PRECOS, itensDaLoja, nomeDoItem, quantia } from '../loja.js';
import { LIMITES } from '../perfil.js';
import { BLOCOS, CONQUISTAS, FONTES, MOLDURAS, TEMAS } from '../render/catalogo.js';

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

export function telaTexto(perfil, { top8, depoimento, clube, conquistas, visitas, nivel, carteira }) {
  const partes = [`**${seguro(perfil.nome)}**${clube ? ` · ${seguro(clube.nome)}` : ''}`];
  if (nivel) partes.push(`**Nível ${nivel.nivel}:** ${nivel.noNivel} de ${nivel.precisa} XP`);
  partes.push(`**Moedas:** ${carteira.moedas.toLocaleString('pt-BR')} · **Gemas:** ${carteira.gemas.toLocaleString('pt-BR')}`);
  if (perfil.status) partes.push(`“${seguro(perfil.status)}”`);
  for (const [k, r] of [['humor', 'Humor'], ['ouvindo', 'Ouvindo'], ['jogando', 'Jogando'], ['sobre', 'Sobre mim']]) {
    const visivel = perfil.blocos.find((b) => b.id === k)?.visivel ?? true;
    if (perfil[k] && visivel) partes.push(`**${r}:** ${seguro(perfil[k])}`);
  }
  const ver = (id) => perfil.blocos.find((b) => b.id === id).visivel;
  if (conquistas.length && ver('conquistas')) partes.push(`**Conquistas:** ${conquistas.map((q) => CONQUISTAS[q].nome).join(', ')}`);
  if (top8.length && ver('top8')) partes.push(`**Amigos:** ${top8.map((a) => seguro(a.nome)).join(', ')}`);
  if (depoimento && ver('depoimento')) partes.push(`**Depoimento de ${seguro(depoimento.autor)}:** ${seguro(depoimento.texto)}`);
  if (perfil.piclog && perfil.legenda && ver('piclog')) partes.push(`**Piclog:** ${seguro(perfil.legenda)}`);
  if (clube && ver('clubes')) partes.push(`**Clube:** ${seguro(clube.nome)}`);
  partes.push(`**Visitas:** ${visitas}`);
  const links = ver('links') ? perfil.links : [];
  return {
    content: cortar(partes.join('\n'), 2000),
    components: links.length ? [linha(...links.map((l) => new ButtonBuilder().setStyle(ButtonStyle.Link).setLabel(l.rotulo).setURL(l.url)))] : [],
  };
}

export function telaMais(dono, { ehDono, bloqueado }) {
  if (ehDono) return { content: 'Este é o seu perfil.', components: [linha(botao('ed:abrir', 'Editar perfil', Primary), botao('top:abrir', 'Amigos'), botao('av:abrir', 'Avisos'), botao('pri:abrir', 'Privacidade'))] };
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
  const textos = itens.map((i) => `**${seguro(i.autor_nome)}** ${quando(i.criado_em)}${i.destaque ? ' · em destaque' : ''}\n${cortar(seguro(i.texto), 330)}`);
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
  if (tipo === 'dep' && ehDono && !item.destaque) botoes.push(botao(`dep:destacar:${item.id}`, 'Destacar no perfil', Primary));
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

export const FORMS_EDITOR = {
  frases: (p) => formulario('ed:salvarfrases', 'Nome e frases',
    campo('nome', 'Nome no perfil', { max: LIMITES.nome, valor: p.nome, obrigatorio: true }), campo('status', 'Frase de status', { max: LIMITES.status, valor: p.status }),
    campo('humor', 'Humor', { max: LIMITES.humor, valor: p.humor }), campo('ouvindo', 'Ouvindo', { max: LIMITES.ouvindo, valor: p.ouvindo }),
    campo('jogando', 'Jogando', { max: LIMITES.jogando, valor: p.jogando })),
  sobre: (p) => formulario('ed:salvarsobre', 'Sobre mim e links',
    campo('sobre', 'Sobre mim', { max: LIMITES.sobre, longo: true, valor: p.sobre }),
    campo('links', 'Links, um por linha (até 3)', { max: 750, longo: true, valor: p.links.map((l) => `${l.rotulo} | ${l.url}`).join('\n'), dica: 'Exemplo: Meu canal | https://youtube.com/@canal' })),
  piclog: (p) => new ModalBuilder().setCustomId('ed:enviarpiclog').setTitle('Piclog').addLabelComponents(
    new LabelBuilder().setLabel(p.piclog ? 'Imagem nova (opcional)' : 'Imagem').setDescription('PNG, JPG ou WebP, até 8 MB. A staff também vê as imagens enviadas.')
      .setFileUploadComponent(new FileUploadBuilder().setCustomId('arquivo').setMinValues(p.piclog ? 0 : 1).setMaxValues(1).setRequired(!p.piclog)),
    campo('legenda', 'Legenda (opcional)', { max: LIMITES.legenda, valor: p.legenda })),
};
// ---------- clubes ----------
export const formClube = (clube) => new ModalBuilder().setCustomId(clube ? `clu:salvar:${clube.id}` : 'clu:criar').setTitle(clube ? 'Editar clube' : 'Criar clube').addLabelComponents(
  campo('nome', 'Nome do clube', { max: LIMITES.clube, valor: clube?.nome, obrigatorio: true }),
  new LabelBuilder().setLabel(clube ? 'Foto nova (opcional)' : 'Foto do clube').setDescription('PNG, JPG ou WebP, até 8 MB. Aparece inteira, sem corte.')
    .setFileUploadComponent(new FileUploadBuilder().setCustomId('arquivo').setMinValues(clube ? 0 : 1).setMaxValues(1).setRequired(!clube)),
  new LabelBuilder().setLabel(clube ? 'Etiqueta nova (opcional)' : 'Etiqueta (opcional)').setDescription('Aparece ao lado do nome de quem participa. PNG sem fundo, mais larga que alta.')
    .setFileUploadComponent(new FileUploadBuilder().setCustomId('etiqueta').setMinValues(0).setMaxValues(1).setRequired(false)));

export function telaClubes({ itens, pagina, paginas, total }, { podeCriar = false } = {}) {
  const textos = itens.map((c) => `**${seguro(c.nome)}** · ${c.total} ${c.total === 1 ? 'pessoa' : 'pessoas'}${c.dentro ? ' · seu clube' : ''}`);
  const vazio = podeCriar ? 'Nenhum clube ainda. Crie o primeiro!' : 'Nenhum clube ainda. Volte em breve!';
  const botoes = [
    ...(paginas > 1 ? [botao(`clu:todos:${pagina - 1}`, 'Anteriores', undefined, pagina === 0), botao(`clu:todos:${pagina + 1}`, 'Próximos', undefined, pagina >= paginas - 1)] : []),
    ...(podeCriar ? [botao('clu:novo', 'Criar clube', Success)] : []),
  ];
  return {
    content: cortar([`**Clubes** (${total}) · cada pessoa participa de um`, textos.join('\n') || vazio].join('\n\n'), 2000),
    files: [], attachments: [],
    components: [
      ...(itens.length ? [linha(menu('clu:abrir', 'Abrir um clube', itens.map((c) => [c.id, c.nome, `${c.total} participando`])))] : []),
      ...(botoes.length ? [linha(...botoes)] : []),
    ],
  };
}

export const telaSemClube = (nome) => ({
  content: `**${seguro(nome)}** ainda não está em um clube.`, files: [], attachments: [],
  components: [linha(botao('clu:todos:0', 'Ver os clubes', Primary))],
});

export function telaClube(c, { podeEditar = false, nota } = {}) {
  const nomes = c.pessoas.slice(0, 20).map((p) => seguro(p.nome)).join(', ');
  const resto = c.pessoas.length - 20;
  return {
    content: cortar([nota, c.outro && `Você está em **${seguro(c.outro)}**. Cada pessoa tem um clube só, então entrar aqui faz você sair de lá.`, `**${seguro(c.nome)}** · ${c.pessoas.length} participando`, nomes ? `${nomes}${resto > 0 ? ` e mais ${resto}` : ''}` : 'Ninguém entrou ainda. Que tal ser a primeira pessoa?'].filter(Boolean).join('\n'), 2000),
    files: [
      new AttachmentBuilder(c.foto, { name: 'clube.webp', description: `Foto do clube ${c.nome}`.slice(0, 200) }),
      ...(c.etiqueta ? [new AttachmentBuilder(c.etiqueta, { name: 'etiqueta.webp', description: `Etiqueta do clube ${c.nome}`.slice(0, 200) })] : []),
    ],
    attachments: [],
    components: [linha(
      c.dentro ? botao(`clu:sair:${c.id}`, 'Sair do clube') : botao(`clu:entrar:${c.id}`, c.outro ? 'Trocar para este clube' : 'Entrar no clube', Success),
      botao('clu:todos:0', 'Ver todos'),
      ...(podeEditar ? [botao(`clu:editar:${c.id}`, 'Editar'), botao(`clu:apagar:${c.id}`, 'Apagar', Danger)] : []),
    )],
  };
}

export const telaApagarClube = (c) => ({
  content: `**Apagar o clube ${seguro(c.nome)}?** Ele some do perfil de ${c.pessoas.length} ${c.pessoas.length === 1 ? 'pessoa' : 'pessoas'}. Não dá para desfazer.`,
  components: [linha(botao(`clu:confirmar:${c.id}`, 'Apagar clube', Danger), botao(`clu:ver:${c.id}`, 'Voltar'))],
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
export const ABAS = { tema: 'Tema', piclog: 'Piclog', textos: 'Textos', blocos: 'Blocos' };

export function telaEditor({ perfil: p, mudou, podeDesfazer }, png, { aba = 'tema', sel, nota, compras = [] } = {}) {
  const meio = {
    tema: () => [linha(menu('ed:tema', 'Escolha um tema', Object.entries(TEMAS).filter(([id]) => !PRECOS[`tema:${id}`] || compras.includes(`tema:${id}`) || id === p.tema).map(([id, x]) => [id, x.nome, `Fonte ${FONTES[x.fonteTexto].nome.toLowerCase()}, moldura ${MOLDURAS[x.moldura].toLowerCase()}`]), p.tema))],
    piclog: () => [linha(botao('ed:form:piclog', p.piclog ? 'Trocar imagem ou legenda' : 'Enviar imagem', Primary), botao('ed:tirarpiclog', 'Tirar do perfil', undefined, !p.piclog))],
    textos: () => [linha(botao('ed:form:frases', 'Nome e frases', Primary), botao('ed:form:sobre', 'Sobre mim e links', Primary))],
    blocos: () => {
      const b = p.blocos.find((x) => x.id === sel) ?? p.blocos[0];
      return [
        linha(menu('ed:bloco', 'Qual bloco?', p.blocos.map((x) => [x.id, BLOCOS[x.id], x.visivel ? `Coluna ${x.coluna}` : 'Escondido']), b.id)),
        linha(botao(`ed:mover:${b.id}:-1`, 'Subir'), botao(`ed:mover:${b.id}:1`, 'Descer'), botao(`ed:coluna:${b.id}`, 'Trocar de coluna'), botao(`ed:mostrar:${b.id}`, b.visivel ? 'Esconder' : 'Mostrar')),
      ];
    },
  };
  return {
    content: [mudou ? '**Editando.** Só você vê isto. Clique em Salvar para publicar.' : '**Este é o seu perfil agora.** Mude à vontade: nada é publicado antes de Salvar.', aba === 'tema' ? 'Tem mais temas em /loja.' : '', nota].filter(Boolean).join('\n'),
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
const limpa = { embeds: [], files: [], attachments: [] };
export function telaLoja({ moedas, gemas, bonus, compras, atrasado }, nota) {
  const escolha = (tipo, dica) => linha(menu(`loj:${tipo}`, dica, itensDaLoja(tipo).map((item) => [item, nomeDoItem(item).replace(/^\S+ /, ''), compras.includes(item) ? 'Já é seu' : quantia(PRECOS[item])])));
  return {
    ...limpa,
    content: [
      '## 🛒 Loja do Robbie',
      `Você tem **${moedas.toLocaleString('pt-BR')} 🪙** e **${gemas.toLocaleString('pt-BR')} 💎**.`,
      nota,
      atrasado && `Pelos níveis que você já tinha, ganhou ${quantia(atrasado)}.`,
      `\n**Como ganhar**\nSubir de nível: ${quantia({ moedas: GANHOS.moedasPorNivel })}, e ${quantia({ gemas: 1 })} a cada ${GANHOS.niveisPorGema} níveis.\nConquista nova: ${quantia({ gemas: GANHOS.gemasPorConquista })}.\nBônus do dia: ${quantia({ moedas: GANHOS.bonusDoDia })}, aqui embaixo.`,
      '\nEscolha um item para ver antes de comprar.',
    ].filter(Boolean).join('\n'),
    components: [
      escolha('tema', 'Temas de perfil'), escolha('cor', 'Cores para o nome'),
      linha(botao('loj:bonus', bonus ? `Pegar ${quantia({ moedas: GANHOS.bonusDoDia })} de hoje` : 'Bônus de hoje já pego', Success, !bonus)),
    ],
  };
}

export function telaItemDaLoja(item, { moedas, gemas, compras }, png) {
  const [tipo, id] = item.split(':');
  const meu = compras.includes(item);
  return {
    ...limpa,
    content: `## ${nomeDoItem(item)}\n${meu ? 'Já é seu.' : `Custa **${quantia(PRECOS[item])}**. Você tem ${moedas.toLocaleString('pt-BR')} 🪙 e ${gemas.toLocaleString('pt-BR')} 💎.`}${tipo === 'tema' ? '\nÉ assim que o seu perfil fica:' : ''}`,
    ...(png ? { files: [new AttachmentBuilder(png, { name: 'tema.png', description: `Seu perfil com o ${nomeDoItem(item)}` })] } : {}),
    ...(tipo === 'cor' ? { embeds: [new EmbedBuilder().setColor(CORES[id].cor).setTitle(`${CORES[id].emoji} ${CORES[id].nome}`).setDescription('A cor é a da faixa ao lado.')] } : {}),
    components: [linha(
      meu ? botao(`loj:usar:${item}`, 'Usar agora', Success) : botao(`loj:comprar:${item}`, `Comprar por ${quantia(PRECOS[item])}`, Success),
      botao('loj:abrir', 'Voltar para a loja'),
    )],
  };
}

// ---------- top 8, avisos, privacidade ----------
export function telaTop8(lista) {
  const escolha = new UserSelectMenuBuilder().setCustomId('top:definir').setPlaceholder('Escolha até 8 pessoas').setMinValues(0).setMaxValues(8);
  if (lista.length) escolha.setDefaultUsers(lista.map((a) => a.id));
  return {
    content: lista.length ? `**Seus amigos no perfil**\n${lista.map((a, i) => `${i + 1}. ${seguro(a.nome)}`).join('\n')}` : 'Você ainda não escolheu os amigos do seu perfil.',
    components: [linha(escolha), ...(lista.length > 1 ? [linha(menu('top:subir', 'Subir uma posição', lista.slice(1).map((a, i) => [a.id, `Subir ${a.nome}`, `Hoje em ${i + 2}º`])))] : [])],
  };
}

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
      'Eu guardo seu ID, nome, perfil, imagens, recados, depoimentos, amigos, clube, conquistas, XP, moedas, gemas, compras, bloqueios, visitas (30 dias) e avisos (60 dias). Não leio o texto das conversas. Se você sair, seu perfil some na hora e é apagado em 30 dias.',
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
