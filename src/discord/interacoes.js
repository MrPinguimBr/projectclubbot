import { AttachmentBuilder, MessageFlags, PermissionFlagsBits } from 'discord.js';
import { criarStaff } from './staff.js';
import { criarJornal } from './jornal.js';
import { criarCores } from './cores.js';
import { ErroUsuario } from '../erros.js';
import { CABER_CLUBE, MAX_BYTES, baixarDoDiscord, prepararImagem } from '../imagens/index.js';
import { GANHOS, PRECOS, nomeDoItem, quantia } from '../loja.js';
import { IMAGENS, aplicarTema, moverBloco } from '../perfil.js';
import * as t from './telas.js';

const SO_EU = MessageFlags.Ephemeral;

/**
 * Liga os cliques e comandos às regras.
 * Todo clique é tratado como pedido de quem clicou: o texto do botão nunca prova permissão.
 */
export function criarInteracoes({ s, galeria, config, avisarStaff, projectNet, musica, suporte, entrada, estrelas, cores = criarCores({ s }), buscar = fetch, staff = criarStaff({ s, galeria, config, buscar }), suspense = 1800 }) {
  const ficha = (membro) => ({
    id: membro.id, nome: membro.displayName, avatar: membro.displayAvatarURL({ extension: 'png', size: 256, forceStatic: true }), entrouEm: membro.joinedAt,
  });
  const ehStaff = (i) => i.member.roles.cache.has(config.staffRoleId) || i.memberPermissions.has(PermissionFlagsBits.ManageGuild);
  const exigirStaff = (i) => { if (!ehStaff(i)) throw new ErroUsuario('Só a staff pode fazer isso.'); };

  /** O dono do servidor (ou DONO_ID). Por enquanto, só ele cuida dos clubes e do jornal. */
  const ehDono = (i) => i.user.id === (config.donoId ?? i.guild.ownerId);
  const cuidaDosClubes = ehDono;
  const exigirClubes = (i) => { if (!cuidaDosClubes(i)) throw new ErroUsuario('Por enquanto, só o dono do servidor cria e edita clubes.'); };

  async function alvo(i, { obrigatorio = true } = {}) {
    const m = i.options.getMember('membro');
    if (!m) {
      if (obrigatorio || i.options.getUser('membro')) throw new ErroUsuario('Essa pessoa não está no servidor.');
      return i.user.id;
    }
    if (m.user.bot) throw new ErroUsuario('Bots não têm perfil.');
    if (m.id !== i.user.id) await s.garantirMembro(ficha(m));
    return m.id;
  }

  /** Conta para as missões. Se falhar, a ação da pessoa já deu certo. */
  const contar = (i, feitos) => s.contarMissoes(i.user.id, feitos).catch((erro) => console.error('[missões]', erro.message));

  // ---------- telas que se repetem ----------
  async function mostrarPerfil(i, dono) {
    await i.deferReply();
    if (await s.visitar(dono, i.user.id)) await contar(i, { visitas: 1 });
    if (dono !== i.user.id) await s.conferirConquistas(dono); // o próprio dono é avisado no fim
    const perfil = await s.perfil(dono);
    await atualizarBanner(i, dono);
    try {
      await i.editReply(t.telaPerfil(dono, perfil, await galeria.desenhar(dono)));
    } catch (erro) {
      if (erro instanceof ErroUsuario) throw erro;
      console.error('[desenho] falhou, mostrando em texto:', erro);
      const d = await s.dadosDoDesenho(dono);
      const tela = t.telaTexto(perfil, d);
      await i.editReply({ ...tela, content: `Não consegui desenhar agora, então vai em texto.\n${tela.content}`.slice(0, 2000) });
    }
  }

  const bannersVistos = new Map();
  /** O Discord só conta o banner quando perguntam. Pergunta no máximo a cada 10 minutos por pessoa. */
  async function atualizarBanner(i, id) {
    if (Date.now() - (bannersVistos.get(id) ?? 0) < 600_000) return;
    try {
      const u = await i.client.users.fetch(id, { force: true });
      await s.guardarBanner(id, u.bannerURL({ extension: 'webp', size: 1024, forceStatic: true }) ?? null);
      if (bannersVistos.size > 2000) bannersVistos.clear();
      bannersVistos.set(id, Date.now());
    } catch (erro) {
      console.error('[banner] não consegui ler do Discord:', erro.message); // fica o último conhecido
    }
  }

  async function editor(i, opcoes) {
    const estado = await s.rascunho(i.user.id);
    const png = await galeria.desenhar(i.user.id, { editando: true });
    await i.editReply(t.telaEditor(estado, png, { ...opcoes, compras: await s.comprasDe(i.user.id), amigos: opcoes?.aba === 'amigos' ? await s.listarTop8(i.user.id) : [] }));
  }

  async function lista(i, tipo, dono, pagina) {
    const dados = await (tipo === 'rec' ? s.listarRecados : s.listarDepoimentos)(dono, pagina);
    await i.editReply(t.telaLista(tipo, dono, (await s.perfil(dono)).nome, dados));
  }

  async function clubes(i, pagina = 0) {
    const lista = await s.listarClubes(i.user.id, pagina);
    await i.editReply(t.telaClubes(lista, await galeria.mural(lista), { podeCriar: cuidaDosClubes(i) }));
  }
  async function clube(i, id, nota) {
    const c = await s.lerClube(id, i.user.id);
    await i.editReply(t.telaClube(c, await galeria.clube(c), { podeEditar: cuidaDosClubes(i), nota }));
  }
  async function conquistas(i, dono) {
    const minhas = dono === i.user.id;
    const novas = minhas ? await s.conferirConquistas(dono) : [];
    const lista = await s.listarConquistas(dono);
    await i.editReply(t.telaConquistas(lista, await galeria.conquistas(dono, lista.ganhas), { nome: (await s.perfil(dono)).nome, ehDono: minhas }));
    // Só depois da tela: o Discord usaria um aviso anterior no lugar dela.
    if (novas.length) await i.followUp({ content: t.textoConquistaNova(novas), flags: SO_EU });
  }
  const avisos = async (i) => i.editReply(t.telaAvisos(await s.listarAvisos(i.user.id), await s.proximoPendente(i.user.id)));
  async function loja(i, nota) {
    const estado = await s.abrirLoja(i.user.id);
    await i.editReply(t.telaLoja(estado, await galeria.vitrine(i.user.id, estado), nota));
  }
  async function itemDaLoja(i, item, nota) {
    if (!Object.hasOwn(PRECOS, item)) throw new ErroUsuario('Isso não está mais à venda. Abra /loja de novo.');
    const estado = await s.abrirLoja(i.user.id);
    await i.editReply(t.telaItemDaLoja(item, estado, await galeria.item(i.user.id, item, estado), nota));
  }
  /** Mostra o baú: o que acabou de abrir, o de hoje ou o que está esperando. */
  async function telaDoBau(i, momento, bau) {
    const estado = await s.verBau(i.user.id);
    // O saldo de antes, para não contar o prêmio antes da hora.
    if (momento === 'suspense') { estado.moedas -= bau.moedas; estado.gemas -= bau.gemas; }
    const [qual, x] = momento ? [momento, bau] : estado.ultimo ? ['aberto', estado.ultimo] : ['pronto', null];
    await i.editReply(t.telaBau(estado, qual, x, await galeria.bau(estado, qual, x)));
  }
  /** Fechado primeiro, aberto depois. O prêmio já está na carteira antes da primeira tela. */
  async function abrirComSuspense(i, bau) {
    if (!bau) return telaDoBau(i); // clique repetido
    await telaDoBau(i, 'suspense', bau);
    await new Promise((r) => { setTimeout(r, suspense); });
    await telaDoBau(i, 'aberto', bau);
  }
  const minigames = async (i) => { const estado = await s.verMinigames(i.user.id); await i.editReply(t.telaMinigames(estado, await galeria.menuDeJogos(estado))); };
  const missoes = async (i) => { const estado = await s.verMissoes(i.user.id); await i.editReply(t.telaMissoes(estado, await galeria.missoes(estado))); };
  async function partida(i, v) {
    if (v.acabouAgora) await contar(i, { jogos: 1, vitorias: v.fim === 'ganhou' ? 1 : 0 });
    await i.editReply(t.TELAS_DE_JOGO[v.jogo](v, await galeria.partida(v)));
  }
  const privacidade = async (i) => i.editReply(t.telaPrivacidade(await s.preferencias(i.user.id), await s.listarBloqueados(i.user.id), (await s.verNivel(i.user.id)).ligado));

  /** Botões em mensagens públicas abrem uma resposta só para quem clicou; nas privadas, atualizam a tela. */
  const preparar = (i) => (i.message?.flags.has(SO_EU) ? i.deferUpdate() : i.deferReply({ flags: SO_EU }));
  const dizer = (i, content) => i.editReply({ content, components: [], files: [], attachments: [] });

  // ---------- comandos ----------
  const comandos = {
    perfil: async (i) => mostrarPerfil(i, await alvo(i, { obrigatorio: false })),
    'Ver perfil': async (i) => {
      const m = i.targetMember;
      if (!m || i.targetUser.bot) throw new ErroUsuario(m ? 'Bots não têm perfil.' : 'Essa pessoa não está no servidor.');
      if (m.id !== i.user.id) await s.garantirMembro(ficha(m));
      await mostrarPerfil(i, m.id);
    },
    editar: async (i) => { await i.deferReply({ flags: SO_EU }); await s.exigirAtivo(i.user.id); await atualizarBanner(i, i.user.id); await editor(i); },
    recado: async (i) => i.showModal(t.formRecado(await alvo(i))),
    depoimento: async (i) => i.showModal(t.formDepoimento(await alvo(i))),
    conquistas: async (i) => { const dono = await alvo(i, { obrigatorio: false }); await i.deferReply({ flags: SO_EU }); await conquistas(i, dono); },
    clubes: async (i) => { await i.deferReply({ flags: SO_EU }); await clubes(i); },
    avisos: async (i) => { await i.deferReply({ flags: SO_EU }); await avisos(i); },
    privacidade: async (i) => { await i.deferReply({ flags: SO_EU }); await privacidade(i); },
    async ranking(i) { await i.deferReply(); await i.editReply(t.telaRanking(await s.ranking(), await s.verNivel(i.user.id), i.user.id)); },
    cores: (i) => cores.abrir(i),
    loja: async (i) => { await i.deferReply({ flags: SO_EU }); await loja(i); },
    jornal: (i) => jornal.comando(i),
    'bau-diario': async (i) => { await i.deferReply({ flags: SO_EU }); await telaDoBau(i); },
    missoes: async (i) => { await i.deferReply({ flags: SO_EU }); await missoes(i); },
    minigames: async (i) => { await i.deferReply({ flags: SO_EU }); await minigames(i); },
    ...musica?.comandos,
    async clubnet(i) {
      await i.deferReply({ flags: SO_EU });
      exigirStaff(i);
      const qual = i.options.getSubcommand();
      if (qual === 'desligar') return dizer(i, (await s.desligarProjectNet(i.user.id)) ? 'ClubNet desligado.' : 'O ClubNet já estava desligado.');
      if (qual === 'agora') {
        const { canal } = await s.lerProjectNet();
        if (!canal) throw new ErroUsuario('O ClubNet está desligado. Use /clubnet ligar.');
        await projectNet.enviar(canal);
        return dizer(i, `Enviado em <#${canal}>.`);
      }
      const canal = i.options.getChannel('canal');
      const falta = projectNet.faltaNoCanal(canal);
      if (falta.length) throw new ErroUsuario(`Preciso destas permissões em <#${canal.id}>: ${falta.join(', ')}. Ajuste no canal e tente de novo.`);
      await s.ligarProjectNet(i.user.id, canal.id);
      const ligado = `ClubNet ligado em <#${canal.id}>. Vou mandar um desenho do Miiverse a cada 30 minutos.`;
      try { await projectNet.enviar(canal.id); } catch (erro) {
        if (!(erro instanceof ErroUsuario)) throw erro;
        return dizer(i, `${ligado}\nO primeiro ainda não saiu: ${erro.message}`);
      }
      return dizer(i, ligado);
    },
    estrelas: (i) => estrelas.comando(i),
    entrada: (i) => entrada.comando(i),
    async suporte(i) { exigirStaff(i); await suporte.comando(i); },
    async mod(i) {
      exigirStaff(i);
      const sub = i.options.getSubcommand();
      if (sub === 'palavras') return i.showModal(t.formPalavras(await s.palavras()));
      await i.deferReply({ flags: SO_EU });
      if (sub === 'painel') return i.editReply(await staff.painel());
      if (sub === 'registro') return i.editReply(t.telaRegistro(await s.lerRegistro()));
      // Vale também para quem já saiu do servidor.
      const id = i.options.getUser('membro').id;
      const motivo = i.options.getString('motivo');
      if (sub === 'suspender') { await s.suspender(i.user.id, id, i.options.getInteger('dias'), motivo); return dizer(i, 'Pronto, a pessoa está suspensa.'); }
      await s.liberar(i.user.id, id, motivo);
      return dizer(i, 'Pronto, a pessoa pode voltar a usar o bot.');
    },
  };

  staff.usarBarras?.(comandos);

  // ---------- editor ----------
  const eu = (i) => i.user.id;
  const mudar = (aba, fn) => async (i, ...args) => {
    await i.deferUpdate();
    const extra = {};
    await s.editar(eu(i), (p) => fn(p, i.values?.[0], extra, ...args));
    await editor(i, { aba, ...extra });
  };
  const texto = (i, id) => i.fields.getTextInputValue(id);

  /** Imagem anexada em um formulário, já conferida e regravada. Devolve null se não veio nenhuma. */
  async function lerEnvio(i, opcoes) {
    const arquivo = i.fields.getUploadedFiles('arquivo', false)?.first();
    if (!arquivo) return null;
    if (arquivo.size > MAX_BYTES) throw new ErroUsuario('A imagem passa de 8 MB. Envie uma menor.');
    return prepararImagem(await baixarDoDiscord(arquivo.url, { buscar }), opcoes);
  }

  const jornal = criarJornal({ s, galeria, lerEnvio, exigirDono: (i) => { if (!ehDono(i)) throw new ErroUsuario('Só o dono do servidor cria e edita o Penguin Times.'); } });

  const ed = {
    abrir: async (i) => { await preparar(i); await s.exigirAtivo(eu(i)); await atualizarBanner(i, eu(i)); await editor(i); },
    aba: async (i) => { await i.deferUpdate(); if (!Object.hasOwn(t.ABAS, i.values[0])) throw new ErroUsuario('Essa opção saiu do editor. Abra /editar de novo.');
      await editor(i, { aba: i.values[0] }); },
    form: async (i, qual) => {
      if (!Object.hasOwn(t.FORMS_EDITOR, qual)) throw new ErroUsuario('Essa opção saiu do editor. Abra /editar de novo.');
      await i.showModal(t.FORMS_EDITOR[qual]((await s.rascunho(eu(i))).perfil));
    },
    tema: mudar('tema', (p, v) => aplicarTema(p, v)),
    bloco: async (i) => { await i.deferUpdate(); await editor(i, { aba: 'blocos', sel: i.values[0] }); },
    mover: mudar('blocos', (p, _v, x, id, d) => { x.sel = id; return moverBloco(p, id, d === '-1' ? -1 : 1); }),
    coluna: mudar('blocos', (p, _v, x, id) => { x.sel = id; return { ...p, blocos: p.blocos.map((b) => (b.id === id ? { ...b, coluna: 3 - b.coluna } : b)) }; }),
    mostrar: mudar('blocos', (p, _v, x, id) => { x.sel = id; return { ...p, blocos: p.blocos.map((b) => (b.id === id ? { ...b, visivel: !b.visivel } : b)) }; }),
    salvarfrases: mudarForm('textos', (p, i) => ({ ...p, ...Object.fromEntries(['nome', 'status', 'humor'].map((k) => [k, texto(i, k)])) })),
    salvarsobre: mudarForm('textos', (p, i) => ({ ...p, sobre: texto(i, 'sobre') })),
    async enviarpiclog(i) {
      await i.deferUpdate();
      await s.exigirAtivo(eu(i));
      const bytes = await lerEnvio(i);
      const id = bytes && (await s.guardarImagem(eu(i), bytes));
      await s.editar(eu(i), (p) => {
        if (!id && !p.piclog) throw new ErroUsuario('Envie uma imagem para o Piclog.');
        // Quem envia quer ver: reaparece mesmo que o bloco estivesse escondido.
        return { ...p, piclog: id ?? p.piclog, legenda: texto(i, 'legenda'), blocos: p.blocos.map((b) => (b.id === 'piclog' ? { ...b, visivel: true } : b)) };
      });
      await editor(i, { aba: 'piclog' });
    },
    tirarpiclog: mudar('piclog', (p) => ({ ...p, piclog: null, legenda: '' })),
    async enviarimagem(i, qual) {
      const tipo = Object.hasOwn(IMAGENS, qual) && IMAGENS[qual];
      if (!tipo) throw new ErroUsuario('Essa opção saiu do editor. Abra /editar de novo.');
      await i.deferUpdate();
      await s.exigirAtivo(eu(i));
      const bytes = await lerEnvio(i, { caber: tipo.caber });
      if (!bytes) throw new ErroUsuario('Envie uma imagem.');
      const id = await s.guardarImagem(eu(i), bytes);
      await s.editar(eu(i), (p) => ({ ...p, [qual]: id }));
      await editor(i, { aba: 'imagens' });
    },
    tirarimagem: mudar('imagens', (p, _v, _x, qual) => {
      if (!Object.hasOwn(IMAGENS, qual)) throw new ErroUsuario('Essa opção saiu do editor. Abra /editar de novo.');
      return { ...p, [qual]: null };
    }),
    async salvar(i) {
      await i.deferUpdate();
      const novas = await s.publicar(eu(i));
      for (const img of novas) await avisarStaff(t.telaImagemStaff(eu(i), img));
      const espera = novas.some((n) => n.status === 'pendente');
      await editor(i, { nota: espera ? 'Publicado! Sua imagem aparece para os outros assim que a staff aprovar.' : 'Publicado! Mostre para todo mundo com /perfil.' });
    },
    descartar: async (i) => { await i.deferUpdate(); await s.descartar(eu(i)); await editor(i, { nota: 'Mudanças descartadas.' }); },
    desfazer: async (i) => { await i.deferUpdate(); await s.desfazer(eu(i)); await editor(i, { nota: 'Voltei para a versão anterior. Clique de novo para trocar de volta.' }); },
  };
  function mudarForm(aba, fn) {
    return async (i) => { await i.deferUpdate(); await s.editar(eu(i), (p) => fn(p, i)); await editor(i, { aba }); };
  }

  // ---------- recados e depoimentos ----------
  const itens = (tipo) => ({
    ver: async (i, dono, pagina) => { await preparar(i); await lista(i, tipo, dono, pagina); },
    novo: async (i, dono) => i.showModal((tipo === 'rec' ? t.formRecado : t.formDepoimento)(dono)),
    async enviar(i, dono) {
      await i.deferReply({ flags: SO_EU });
      if (tipo === 'rec') { await s.enviarRecado(dono, eu(i), texto(i, 'texto')); await contar(i, { recados: 1 }); }
      else await s.enviarDepoimento(dono, eu(i), texto(i, 'texto'));
      await dizer(i, tipo === 'rec' ? 'Recado enviado!' : 'Depoimento enviado! Ele aparece se a pessoa aceitar.');
    },
    async item(i) {
      await i.deferReply({ flags: SO_EU });
      const item = await s.lerItem(tipo === 'rec' ? 'recados' : 'depoimentos', i.values[0].split(':')[0], eu(i));
      await i.editReply(t.telaItem(tipo, item, { ehDono: item.dono === eu(i), ehAutor: item.autor === eu(i) }));
    },
    async apagar(i, id) {
      await i.deferUpdate();
      await (tipo === 'rec' ? s.apagarRecado : s.apagarDepoimento)(eu(i), Number(id));
      await dizer(i, 'Apagado.');
    },
  });

  const rotas = {
    ed,
    rec: itens('rec'),
    dep: {
      ...itens('dep'),
      aceitar: async (i, id) => { await i.deferUpdate(); await s.aceitarDepoimento(eu(i), Number(id)); await avisos(i); },
      recusar: async (i, id) => { await i.deferUpdate(); await s.apagarDepoimento(eu(i), Number(id)); await avisos(i); },
    },
    per: {
      texto: async (i, dono) => { await i.deferReply({ flags: SO_EU }); await i.editReply(t.telaTexto(await s.perfil(dono), await s.dadosDoDesenho(dono))); },
      async mais(i, dono) {
        await i.deferReply({ flags: SO_EU });
        await s.perfil(dono);
        await i.editReply(t.telaMais(dono, { ehDono: dono === eu(i), bloqueado: await s.estaBloqueado(eu(i), dono) }));
      },
    },
    blo: {
      por: async (i, id) => { await i.deferUpdate(); await s.bloquear(eu(i), id); await dizer(i, 'Bloqueado. A pessoa não é avisada, e você pode desfazer em /privacidade.'); },
      tirar: async (i, id) => { await i.deferUpdate(); await s.desbloquear(eu(i), id); await dizer(i, 'Desbloqueado.'); },
    },
    den: {
      perfil: (i, id) => i.showModal(t.formDenuncia('perfil', id)),
      recado: (i, id) => i.showModal(t.formDenuncia('recado', id)),
      depoimento: (i, id) => i.showModal(t.formDenuncia('depoimento', id)),
      async enviar(i, tipo, id) {
        await i.deferReply({ flags: SO_EU });
        const d = await s.denunciar(eu(i), tipo, tipo === 'perfil' ? id : Number(id), texto(i, 'motivo'));
        await avisarStaff(t.telaDenuncia(d));
        await dizer(i, 'Denúncia enviada para a staff. Obrigado por avisar.');
      },
    },
    top: {
      async definir(i) {
        await i.deferUpdate();
        for (const id of i.values) {
          const m = i.members.get(id);
          if (!m || i.users.get(id)?.bot) throw new ErroUsuario('Escolha só pessoas que estão no servidor.');
          if (id !== eu(i)) await s.garantirMembro(ficha(m));
        }
        await s.definirTop8(eu(i), i.values);
        await editor(i, { aba: 'amigos' });
      },
      subir: async (i) => { await i.deferUpdate(); await s.subirNoTop8(eu(i), i.values[0]); await editor(i, { aba: 'amigos' }); },
    },
    clu: {
      todos: async (i, pagina) => { await preparar(i); await clubes(i, pagina); },
      async de(i, dono) {
        await preparar(i);
        const { nome } = await s.perfil(dono);
        const c = await s.clubeDe(dono);
        if (c) await clube(i, c.id);
        else await i.editReply(t.telaSemClube(nome));
      },
      abrir: async (i) => { await i.deferUpdate(); await clube(i, i.values[0]); },
      ver: async (i, id) => { await i.deferUpdate(); await clube(i, id); },
      entrar: async (i, id) => { await i.deferUpdate(); await s.entrarNoClube(id, eu(i)); await clube(i, id, 'Este é o seu clube agora. Ele já aparece no seu perfil.'); },
      sair: async (i, id) => { await i.deferUpdate(); await s.sairDoClube(id, eu(i)); await clube(i, id, 'Você saiu do clube.'); },
      novo: async (i) => { exigirClubes(i); await i.showModal(t.formClube()); },
      async criar(i) {
        exigirClubes(i);
        await i.deferUpdate();
        const foto = await lerEnvio(i, { caber: CABER_CLUBE });
        if (!foto) throw new ErroUsuario('Envie uma imagem para o clube.');
        await clube(i, await s.criarClube(eu(i), texto(i, 'nome'), foto), 'Clube criado! O pessoal entra por /clubes.');
      },
      editar: async (i, id) => { exigirClubes(i); await i.showModal(t.formClube(await s.lerClube(id))); },
      async salvar(i, id) {
        exigirClubes(i);
        await i.deferUpdate();
        await s.editarClube(eu(i), id, texto(i, 'nome'), await lerEnvio(i, { caber: CABER_CLUBE }));
        await clube(i, id, 'Clube atualizado.');
      },
      apagar: async (i, id) => { exigirClubes(i); await i.deferUpdate(); await i.editReply(t.telaApagarClube(await s.lerClube(id))); },
      confirmar: async (i, id) => { exigirClubes(i); await i.deferUpdate(); await s.apagarClube(eu(i), id); await clubes(i); },
    },
    con: {
      ver: async (i, dono) => { await preparar(i); await conquistas(i, dono); },
      destacar: async (i) => { await i.deferUpdate(); await s.destacarConquistas(eu(i), i.values); await conquistas(i, eu(i)); },
    },
    av: { abrir: async (i) => { await preparar(i); await avisos(i); } },
    cor: { escolher: (i) => cores.escolher(i) },
    loj: {
      abrir: async (i) => { await i.deferUpdate(); await loja(i); },
      tema: async (i) => { await i.deferUpdate(); await itemDaLoja(i, i.values[0]); },
      cor: async (i) => { await i.deferUpdate(); await itemDaLoja(i, i.values[0]); },
      bonus: async (i) => { await i.deferUpdate(); await s.pegarBonus(eu(i)); await contar(i, { bonus: 1 }); await loja(i, `Você pegou ${quantia({ moedas: GANHOS.bonusDoDia })}. Volte amanhã!`); },
      async comprar(i, tipo, id) {
        await i.deferUpdate();
        await s.comprar(eu(i), `${tipo}:${id}`);
        await itemDaLoja(i, `${tipo}:${id}`, 'Comprado! É seu para sempre.');
      },
      async usar(i, tipo, id) {
        // A loja é uma mensagem V2; o editor e as cores não são. Por isso abrem em outra resposta.
        await i.deferReply({ flags: SO_EU });
        if (tipo === 'cor') return cores.aplicar(i, id);
        await s.editar(eu(i), (p) => aplicarTema(p, id));
        return editor(i, { aba: 'tema', nota: `${nomeDoItem(`tema:${id}`)} aplicado. Clique em Salvar para todo mundo ver.` });
      },
    },
    bau: {
      abrir: async (i) => { await i.deferUpdate(); await abrirComSuspense(i, await s.abrirBau(eu(i))); },
      mega: async (i, abertos) => { await i.deferUpdate(); const bau = await s.abrirMega(eu(i), abertos); await abrirComSuspense(i, bau && { ...bau, mega: true }); },
      ajuda: async (i) => { await i.deferReply({ flags: SO_EU }); await dizer(i, t.AJUDA_DOS_BAUS); },
    },
    jor: jornal.rotas,
    sta: staff.rotas,
    mis: {
      abrir: async (i) => { await i.deferUpdate(); await missoes(i); },
      ajuda: async (i) => { await i.deferReply({ flags: SO_EU }); await dizer(i, t.AJUDA_DAS_MISSOES); },
    },
    jog: {
      abrir: async (i) => { await i.deferUpdate(); await minigames(i); },
      jogar: async (i, jogo) => { await i.deferUpdate(); await partida(i, await s.jogar(eu(i), jogo)); },
      cavar: async (i, numero, casa) => { await i.deferUpdate(); await partida(i, await s.cavar(eu(i), numero, casa)); },
      letra: async (i, numero, letra) => { await i.deferUpdate(); await partida(i, await s.tentarLetra(eu(i), numero, letra)); },
      virar: async (i, numero, casa, vez) => { await i.deferUpdate(); await partida(i, await s.virarCarta(eu(i), numero, casa, vez)); },
      pedir: async (i, numero, cartas) => { await i.deferUpdate(); await partida(i, await s.pedirCarta(eu(i), numero, cartas)); },
      parar: async (i, numero, cartas) => { await i.deferUpdate(); await partida(i, await s.pararCartas(eu(i), numero, cartas)); },
    },
    tic: {
      novo: (i) => i.showModal(t.formTicket()),
      criar: (i) => suporte.criar(i),
      atender: (i, id) => { exigirStaff(i); return suporte.atender(i, id); },
      fechar: (i, id) => suporte.fechar(i, id, ehStaff(i)),
      reabrir: (i, id) => { exigirStaff(i); return suporte.reabrir(i, id); },
    },
    mus: musica?.rotas ?? {},
    pri: {
      xp: async (i) => { await i.deferUpdate(); if (!await s.alternarXp(eu(i))) await estrelas?.zerar(i.member).catch((erro) => console.error('[estrelas]', erro.message)); await privacidade(i); },
      abrir: async (i) => { await preparar(i); await privacidade(i); },
      alternar: async (i, qual) => { await i.deferUpdate(); await s.alternar(eu(i), qual); await privacidade(i); },
      visitantes: async (i) => { await i.deferUpdate(); await i.editReply(t.telaVisitantes(await s.visitantes(eu(i)))); },
      desbloquear: async (i) => { await i.deferUpdate(); await s.desbloquear(eu(i), i.values[0]); await privacidade(i); },
      async baixar(i) {
        await i.deferReply({ flags: SO_EU });
        const json = Buffer.from(JSON.stringify(await s.baixarDados(eu(i)), null, 2));
        await i.editReply({ content: 'Aqui está tudo o que eu guardo sobre você.', files: [new AttachmentBuilder(json, { name: 'meus-dados.json' })] });
      },
      apagar: async (i) => { await i.deferUpdate(); await i.editReply(t.telaConfirmarApagar()); },
      confirmar: async (i) => { await i.deferUpdate(); await s.apagarDados(eu(i)); await dizer(i, 'Seus dados foram apagados. Se usar o bot de novo, você começa do zero.'); },
    },
    mod: {
      async resolver(i, id, acao) { await i.deferUpdate(); await s.resolverDenuncia(eu(i), Number(id), acao); await fechar(i, `${acao === 'removida' ? 'Removido' : 'Ignorada'} por <@${eu(i)}>.`); },
      async suspender(i, id) {
        if (!i.isModalSubmit()) return i.showModal(t.formSuspender(id));
        await i.deferReply({ flags: SO_EU });
        const d = await s.lerDenuncia(Number(id));
        if (!d) throw new ErroUsuario('Essa denúncia já não existe.');
        const dias = texto(i, 'dias').trim();
        await s.suspender(eu(i), d.acusado, /^\d+$/.test(dias) ? Number(dias) : -1, texto(i, 'motivo'));
        return dizer(i, `<@${d.acusado}> está suspenso. O conteúdo continua lá até você clicar em Remover.`);
      },
      aprovar: async (i, id) => { await i.deferUpdate(); await s.aprovarImagem(eu(i), id); await fechar(i, `Aprovada por <@${eu(i)}>.`); },
      remover: async (i, id) => { await i.deferUpdate(); await s.removerImagem(eu(i), id); await fechar(i, `Removida por <@${eu(i)}>.`, { files: [], attachments: [] }); },
      async palavras(i) { await i.deferReply({ flags: SO_EU }); await dizer(i, `Lista salva com ${(await s.definirPalavras(eu(i), texto(i, 'lista'))).length} palavra(s).`); },
    },
  };
  const fechar = (i, frase, extra = {}) => i.editReply({ content: `${i.message.content}\n\n**${frase}**`.slice(0, 2000), components: [], ...extra });

  /** Depois de cada ação, conta na hora se a pessoa ganhou alguma conquista. */
  async function premiar(i) {
    try {
      const novas = await s.conferirConquistas(i.user.id);
      // Quem abriu um formulário ainda não respondeu: o aviso fica em /avisos.
      if (novas.length && i.deferred) await i.followUp({ content: t.textoConquistaNova(novas), flags: SO_EU });
      const premios = i.deferred ? s.pegarNovidades(i.user.id) : [];
      if (premios.length) await i.followUp({ content: t.textoDasMissoes(premios), flags: SO_EU });
    } catch (erro) {
      console.error('[conquistas]', erro.message); // a ação da pessoa já deu certo
    }
  }

  // ---------- entrada única ----------
  return async function tratar(i) {
    if (i.isAutocomplete?.()) {
      if (i.guildId === config.guildId) await musica?.sugerir(i).catch((erro) => console.error('[sugestões]', erro.message));
      return;
    }
    try {
      if (!i.inCachedGuild() || i.guildId !== config.guildId) {
        if (i.isRepliable()) await i.reply({ content: 'Eu só funciono dentro do Project Club.', flags: SO_EU });
        return;
      }
      await s.garantirMembro(ficha(i.member));
      if (i.isChatInputCommand() || i.isUserContextMenuCommand()) {
        await comandos[i.commandName]?.(i);
      } else if (i.isMessageComponent() || i.isModalSubmit()) {
        const [grupo, acao, ...args] = i.customId.split(':');
        if (grupo === 'mod') exigirStaff(i);
        const fn = Object.hasOwn(rotas, grupo) && Object.hasOwn(rotas[grupo], acao) ? rotas[grupo][acao] : null;
        if (!fn) throw new ErroUsuario('Esse botão é de uma versão antiga. Abra a tela de novo.');
        await fn(i, ...args);
      }
      await premiar(i);
    } catch (erro) {
      const conhecido = erro instanceof ErroUsuario;
      if (!conhecido) console.error('[interação]', i.customId ?? i.commandName, erro);
      const content = conhecido ? erro.message : 'Algo deu errado do meu lado. Tente de novo em alguns minutos.';
      await responderErro(i, content).catch((e) => console.error('[interação] sem resposta:', e.message));
    }
  };
}

async function responderErro(i, content) {
  if (!i.isRepliable()) return;
  if (!i.deferred && !i.replied) return void (await i.reply({ content, flags: SO_EU }));
  // Em telas já abertas, o erro vem à parte para não apagar o que a pessoa estava fazendo.
  if (i.isMessageComponent() || i.isModalSubmit()) return void (await i.followUp({ content, flags: SO_EU }));
  await i.editReply({ content, components: [], files: [] });
}
