import { AttachmentBuilder, MessageFlags, PermissionFlagsBits } from 'discord.js';
import { ErroUsuario } from '../erros.js';
import { MAX_BYTES, baixarDoDiscord, prepararImagem } from '../imagens/index.js';
import { aplicarTema, lerCor, lerLinks, moverBloco } from '../perfil.js';
import { ADESIVOS, FIGURINHAS, PADROES, PALETAS, SERIES } from '../render/catalogo.js';
import * as t from './telas.js';

const SO_EU = MessageFlags.Ephemeral;

/**
 * Liga os cliques e comandos às regras.
 * Todo clique é tratado como pedido de quem clicou: o texto do botão nunca prova permissão.
 */
export function criarInteracoes({ s, galeria, config, avisarStaff, buscar = fetch }) {
  const ficha = (membro) => ({
    id: membro.id, nome: membro.displayName, avatar: membro.displayAvatarURL({ extension: 'png', size: 256, forceStatic: true }), entrouEm: membro.joinedAt,
  });
  const ehStaff = (i) => i.member.roles.cache.has(config.staffRoleId) || i.memberPermissions.has(PermissionFlagsBits.ManageGuild);
  const exigirStaff = (i) => { if (!ehStaff(i)) throw new ErroUsuario('Só a staff pode fazer isso.'); };

  /** Por enquanto, só o dono do servidor (ou DONO_ID) cuida dos clubes. */
  const cuidaDosClubes = (i) => i.user.id === (config.donoId ?? i.guild.ownerId);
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

  // ---------- telas que se repetem ----------
  async function mostrarPerfil(i, dono) {
    await i.deferReply();
    await s.visitar(dono, i.user.id);
    if (dono !== i.user.id) await s.conferirConquistas(dono); // o próprio dono é avisado no fim
    const perfil = await s.perfil(dono);
    if (perfil.banner.tipo === 'discord') await atualizarBanner(i, dono);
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
    if (opcoes?.aba === 'adesivos') {
      const { quantidades } = await s.lerAlbum(i.user.id);
      opcoes = { ...opcoes, figurinhas: Object.keys(FIGURINHAS).filter((f) => quantidades[f] && !ADESIVOS[f]) };
    }
    const estado = await s.rascunho(i.user.id);
    const png = await galeria.desenhar(i.user.id, { editando: true });
    await i.editReply(t.telaEditor(estado, png, opcoes));
  }

  async function lista(i, tipo, dono, pagina) {
    const dados = await (tipo === 'rec' ? s.listarRecados : s.listarDepoimentos)(dono, pagina);
    await i.editReply(t.telaLista(tipo, dono, (await s.perfil(dono)).nome, dados));
  }

  const clubes = async (i, pagina = 0) => i.editReply(t.telaClubes(await s.listarClubes(i.user.id, pagina), { podeCriar: cuidaDosClubes(i) }));
  const clube = async (i, id, nota) => i.editReply(t.telaClube(await s.lerClube(id, i.user.id), { podeEditar: cuidaDosClubes(i), nota }));
  async function conquistas(i, dono) {
    const minhas = dono === i.user.id;
    const novas = minhas ? await s.conferirConquistas(dono) : [];
    const lista = await s.listarConquistas(dono);
    await i.editReply(t.telaConquistas(lista, await galeria.conquistas(dono, lista.ganhas), { nome: (await s.perfil(dono)).nome, ehDono: minhas }));
    // Só depois da tela: o Discord usaria um aviso anterior no lugar dela.
    if (novas.length) await i.followUp({ content: t.textoConquistaNova(novas), flags: SO_EU });
  }
  async function album(i, dono, serie = 'quarto') {
    if (!Object.hasOwn(SERIES, serie)) throw new ErroUsuario('Essa série não existe.');
    const a = await s.lerAlbum(dono);
    await i.editReply(t.telaAlbum(dono, serie, a, await galeria.album(dono, serie, a.quantidades), { nome: (await s.perfil(dono)).nome, ehDono: dono === i.user.id }));
  }
  const avisos = async (i) => i.editReply(t.telaAvisos(await s.listarAvisos(i.user.id), await s.proximoPendente(i.user.id)));
  const top8 = async (i) => i.editReply(t.telaTop8(await s.listarTop8(i.user.id)));
  const privacidade = async (i) => i.editReply(t.telaPrivacidade(await s.preferencias(i.user.id), await s.listarBloqueados(i.user.id)));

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
    amigos: async (i) => { await i.deferReply({ flags: SO_EU }); await top8(i); },
    conquistas: async (i) => { const dono = await alvo(i, { obrigatorio: false }); await i.deferReply({ flags: SO_EU }); await conquistas(i, dono); },
    album: async (i) => { const dono = await alvo(i, { obrigatorio: false }); await i.deferReply({ flags: SO_EU }); await album(i, dono); },
    clubes: async (i) => { await i.deferReply({ flags: SO_EU }); await clubes(i); },
    avisos: async (i) => { await i.deferReply({ flags: SO_EU }); await avisos(i); },
    privacidade: async (i) => { await i.deferReply({ flags: SO_EU }); await privacidade(i); },
    async mod(i) {
      exigirStaff(i);
      const sub = i.options.getSubcommand();
      if (sub === 'palavras') return i.showModal(t.formPalavras(await s.palavras()));
      await i.deferReply({ flags: SO_EU });
      if (sub === 'registro') return i.editReply(t.telaRegistro(await s.lerRegistro()));
      // Vale também para quem já saiu do servidor.
      const id = i.options.getUser('membro').id;
      const motivo = i.options.getString('motivo');
      if (sub === 'suspender') { await s.suspender(i.user.id, id, i.options.getInteger('dias'), motivo); return dizer(i, 'Pronto, a pessoa está suspensa.'); }
      await s.liberar(i.user.id, id, motivo);
      return dizer(i, 'Pronto, a pessoa pode voltar a usar o bot.');
    },
  };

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
  async function lerEnvio(i, opcoes, campo = 'arquivo') {
    const arquivo = i.fields.getUploadedFiles(campo, false)?.first();
    if (!arquivo) return null;
    if (arquivo.size > MAX_BYTES) throw new ErroUsuario('A imagem passa de 8 MB. Envie uma menor.');
    return prepararImagem(await baixarDoDiscord(arquivo.url, { buscar }), opcoes);
  }

  const lerEtiqueta = (i) => lerEnvio(i, { caber: [480, 120] }, 'etiqueta');

  async function receberImagem(i, aba, aplicar) {
    await i.deferUpdate();
    await s.exigirAtivo(eu(i));
    const id = await s.guardarImagem(eu(i), await lerEnvio(i));
    await s.editar(eu(i), (p) => aplicar(p, id));
    await editor(i, { aba });
  }

  const ed = {
    abrir: async (i) => { await preparar(i); await s.exigirAtivo(eu(i)); await atualizarBanner(i, eu(i)); await editor(i); },
    aba: async (i) => { await i.deferUpdate(); await editor(i, { aba: i.values[0] }); },
    form: async (i, qual) => i.showModal(t.FORMS_EDITOR[qual]((await s.rascunho(eu(i))).perfil)),
    tema: mudar('tema', (p, v) => aplicarTema(p, v)),
    formato: mudar('tema', (p, v) => ({ ...p, formato: v })),
    fundo: mudar('fundo', (p, v) => ({ ...p, fundo: v.startsWith('p-') && Object.hasOwn(PADROES, v.slice(2)) ? { ...p.fundo, tipo: 'padrao', padrao: v.slice(2) } : { ...p.fundo, tipo: v } })),
    paleta: mudar('cores', (p, v) => ({ ...p, cores: PALETAS[v].cores })),
    opacidade: mudar('caixas', (p, v) => ({ ...p, caixa: { ...p.caixa, opacidade: Number(v) } })),
    borda: mudar('caixas', (p, v) => { const [borda, raio] = v.split('-'); return { ...p, caixa: { ...p.caixa, borda, raio: Number(raio) } }; }),
    titulo: mudar('caixas', (p, v) => ({ ...p, caixa: { ...p.caixa, titulo: v } })),
    fontetitulo: mudar('fontes', (p, v) => ({ ...p, fonteTitulo: v })),
    fontetexto: mudar('fontes', (p, v) => ({ ...p, fonteTexto: v })),
    moldura: mudar('foto', (p, v) => ({ ...p, moldura: v })),
    banner: mudar('banner', (p, _v, _x, tipo) => ({ ...p, banner: { tipo } })),
    enviarbanner: (i) => receberImagem(i, 'banner', (p, id) => ({ ...p, banner: { tipo: 'imagem', imagem: id } })),
    fotodiscord: mudar('foto', (p) => ({ ...p, foto: null })),
    bloco: async (i) => { await i.deferUpdate(); await editor(i, { aba: 'blocos', sel: i.values[0] }); },
    mover: mudar('blocos', (p, _v, x, id, d) => { x.sel = id; return moverBloco(p, id, d === '-1' ? -1 : 1); }),
    coluna: mudar('blocos', (p, _v, x, id) => { x.sel = id; return { ...p, blocos: p.blocos.map((b) => (b.id === id ? { ...b, coluna: 3 - b.coluna } : b)) }; }),
    mostrar: mudar('blocos', (p, _v, x, id) => { x.sel = id; return { ...p, blocos: p.blocos.map((b) => (b.id === id ? { ...b, visivel: !b.visivel } : b)) }; }),
    posicao: async (i) => { await i.deferUpdate(); await editor(i, { aba: 'adesivos', sel: i.values[0] }); },
    async adesivo(i, pos) {
      const v = i.values[0];
      // Os dez básicos são de todo mundo; os outros precisam estar no álbum.
      if (v !== 'nenhum' && !Object.hasOwn(ADESIVOS, v) && !(await s.lerAlbum(eu(i))).quantidades[v]) throw new ErroUsuario('Você ainda não tem essa figurinha.');
      await i.deferUpdate();
      await s.editar(eu(i), (p) => {
        const outros = p.adesivos.filter((a) => a.pos !== pos);
        if (v !== 'nenhum' && outros.length >= 6) throw new ErroUsuario('Cabem 6 adesivos. Tire um antes de colocar outro.');
        return { ...p, adesivos: v === 'nenhum' ? outros : [...outros, { id: v, pos }] };
      });
      await editor(i, { aba: 'adesivos', sel: pos });
    },
    salvarfrases: mudarForm('textos', (p, i) => ({ ...p, ...Object.fromEntries(['nome', 'status', 'humor', 'ouvindo', 'jogando'].map((k) => [k, texto(i, k)])) })),
    salvarsobre: mudarForm('textos', (p, i) => ({ ...p, sobre: texto(i, 'sobre'), links: lerLinks(texto(i, 'links')) })),
    salvarcores: mudarForm('cores', (p, i) => ({ ...p, cores: Object.fromEntries(Object.keys(p.cores).map((k) => [k, lerCor(texto(i, k))])) })),
    salvarcorfundo: mudarForm('fundo', (p, i) => ({ ...p, fundo: { ...p.fundo, tipo: p.fundo.tipo === 'imagem' ? 'degrade' : p.fundo.tipo, cor: lerCor(texto(i, 'cor')), cor2: lerCor(texto(i, 'cor2')) } })),
    enviarfoto: (i) => receberImagem(i, 'foto', (p, id) => ({ ...p, foto: id })),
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
    enviarfundo: (i) => receberImagem(i, 'fundo', (p, id) => ({ ...p, fundo: { ...p.fundo, tipo: 'imagem', imagem: id } })),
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
  ed.figurinha = ed.adesivo; // mesmo pedido, vindo do menu do álbum
  function mudarForm(aba, fn) {
    return async (i) => { await i.deferUpdate(); await s.editar(eu(i), (p) => fn(p, i)); await editor(i, { aba }); };
  }

  // ---------- recados e depoimentos ----------
  const itens = (tipo) => ({
    ver: async (i, dono, pagina) => { await preparar(i); await lista(i, tipo, dono, pagina); },
    novo: async (i, dono) => i.showModal((tipo === 'rec' ? t.formRecado : t.formDepoimento)(dono)),
    async enviar(i, dono) {
      await i.deferReply({ flags: SO_EU });
      if (tipo === 'rec') await s.enviarRecado(dono, eu(i), texto(i, 'texto'));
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
      destacar: async (i, id) => { await i.deferUpdate(); await s.destacarDepoimento(eu(i), Number(id)); await dizer(i, 'Em destaque no seu perfil.'); },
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
      abrir: async (i) => { await preparar(i); await top8(i); },
      async definir(i) {
        await i.deferUpdate();
        for (const id of i.values) {
          const m = i.members.get(id);
          if (!m || i.users.get(id)?.bot) throw new ErroUsuario('Escolha só pessoas que estão no servidor.');
          if (id !== eu(i)) await s.garantirMembro(ficha(m));
        }
        await s.definirTop8(eu(i), i.values);
        await top8(i);
      },
      subir: async (i) => { await i.deferUpdate(); await s.subirNoTop8(eu(i), i.values[0]); await top8(i); },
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
        const foto = await lerEnvio(i, { quadrado: 256 });
        if (!foto) throw new ErroUsuario('Envie uma foto para o clube.');
        await clube(i, await s.criarClube(eu(i), texto(i, 'nome'), foto, await lerEtiqueta(i)), 'Clube criado! O pessoal entra por /clubes.');
      },
      editar: async (i, id) => { exigirClubes(i); await i.showModal(t.formClube(await s.lerClube(id))); },
      async salvar(i, id) {
        exigirClubes(i);
        await i.deferUpdate();
        await s.editarClube(eu(i), id, texto(i, 'nome'), await lerEnvio(i, { quadrado: 256 }), await lerEtiqueta(i));
        await clube(i, id, 'Clube atualizado.');
      },
      apagar: async (i, id) => { exigirClubes(i); await i.deferUpdate(); await i.editReply({ ...t.telaApagarClube(await s.lerClube(id)), files: [], attachments: [] }); },
      confirmar: async (i, id) => { exigirClubes(i); await i.deferUpdate(); await s.apagarClube(eu(i), id); await clubes(i); },
    },
    con: {
      ver: async (i, dono) => { await preparar(i); await conquistas(i, dono); },
      destacar: async (i) => { await i.deferUpdate(); await s.destacarConquistas(eu(i), i.values); await conquistas(i, eu(i)); },
    },
    alb: {
      ver: async (i, dono, serie) => { await preparar(i); await album(i, dono, serie); },
      async abrir(i) {
        await i.deferUpdate();
        const saiu = await s.abrirPacote(eu(i));
        await i.editReply(t.telaPacote(eu(i), saiu, await s.lerAlbum(eu(i)), await galeria.pacote(eu(i), saiu)));
      },
      trocar: async (i) => { await i.deferUpdate(); await s.trocarRepetidas(eu(i)); await album(i, eu(i)); },
    },
    av: { abrir: async (i) => { await preparar(i); await avisos(i); } },
    pri: {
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
    } catch (erro) {
      console.error('[conquistas]', erro.message); // a ação da pessoa já deu certo
    }
  }

  // ---------- entrada única ----------
  return async function tratar(i) {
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
