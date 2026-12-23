const $ = (id) => document.getElementById(id);
const tela = $('tela');
const janela = $('janela');

/** Cria um elemento. Texto entra sempre como texto, nunca como HTML. */
function el(nome, props = {}, ...filhos) {
  const e = document.createElement(nome);
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k in e && k !== 'list') e[k] = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...filhos.flat().filter((f) => f !== null && f !== undefined && f !== false));
  return e;
}

async function pedir(metodo, caminho, corpo) {
  const cru = corpo instanceof Blob;
  let r;
  try {
    r = await fetch(`/api/${caminho}`, {
      method: metodo,
      headers: metodo === 'GET' ? {} : { 'x-painel': '1', 'content-type': cru ? 'application/octet-stream' : 'application/json' },
      body: metodo === 'GET' ? undefined : cru ? corpo : JSON.stringify(corpo ?? {}),
    });
  } catch {
    throw new Error('Sem resposta do bot. Ele pode estar reiniciando.');
  }
  if (r.status === 401) { location.reload(); throw new Error('Sua entrada venceu.'); }
  const v = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(v.erro ?? (r.status === 429 ? 'Muitos acessos. Espere um minuto.' : 'Algo deu errado.'));
  return v;
}

/** Reduz imagens grandes no próprio navegador: envia menos e poupa a memória do bot. */
async function reduzir(arquivo) {
  let img;
  try { img = await createImageBitmap(arquivo); } catch { return arquivo; } // o servidor explica o problema
  const e = 1200 / Math.max(img.width, img.height);
  if (e >= 1) return arquivo;
  const c = el('canvas', { width: Math.round(img.width * e), height: Math.round(img.height * e) });
  const x = c.getContext('2d');
  x.imageSmoothingQuality = 'high';
  x.drawImage(img, 0, 0, c.width, c.height);
  img.close();
  return new Promise((ok) => { c.toBlob((b) => ok(b ?? arquivo), 'image/png'); });
}

let some;
function avisar(texto, ruim = false) {
  $('recado').textContent = texto;
  $('recado').className = ruim ? 'ruim' : '';
  clearTimeout(some);
  some = setTimeout(() => { $('recado').textContent = ''; }, ruim ? 7000 : 3500);
}

/** Botão que trava enquanto trabalha e mostra o erro se falhar. */
function botao(texto, fazer, classe = '', extra = {}) {
  const b = el('button', {
    type: 'button', className: `botao ${classe}`, textContent: texto, ...extra,
    onclick: async () => {
      b.disabled = true;
      try { await fazer(); } catch (erro) { avisar(erro.message, true); } finally { b.disabled = false; }
    },
  });
  return b;
}
const campo = (rotulo, entrada, ajuda) => el('label', {}, rotulo, entrada, ajuda && el('span', { className: 'ajuda', textContent: ajuda }));
const opcoes = (lista, atual) => lista.map(([v, t]) => el('option', { value: v, textContent: t, selected: v === atual }));
const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
const quando = (d) => new Date(d).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
const vazio = (texto) => el('p', { className: 'fraco', textContent: texto });

/** Janela com formulário. salvar() que falha mantém a janela aberta, com o erro nela. */
function abrirJanela(titulo, conteudo, { texto = 'Salvar', classe = 'forte', salvar }) {
  const erro = el('p', { className: 'erro', role: 'alert' });
  const ok = el('button', { className: `botao ${classe}`, textContent: texto });
  const rodar = async (fn) => {
    erro.textContent = '';
    ok.disabled = true;
    try { await fn(); janela.close(); } catch (e) { erro.textContent = e.message; } finally { ok.disabled = false; }
  };
  janela.replaceChildren(el('form', { onsubmit: (e) => { e.preventDefault(); rodar(salvar); } },
    el('h2', { textContent: titulo }), conteudo, erro,
    el('div', { className: 'barra' }, ok, el('button', { type: 'button', className: 'botao', textContent: 'Cancelar', onclick: () => janela.close() }))));
  if (!janela.open) janela.showModal();
}
const confirmar = (titulo, texto, acao, fazer) => abrirJanela(titulo, el('p', { textContent: texto }), { texto: acao, classe: 'perigo', salvar: fazer });
// ---------- clubes ----------
async function verClubes() {
  const [{ resumo }, clubes] = await Promise.all([pedir('GET', 'inicio'), pedir('GET', 'clubes')]);
  contar(resumo);
  const v = Date.now(); // a foto pode ter mudado
  return [
    el('p', { className: 'numeros' }, [['membros', 'membros'], ['perfis', 'perfis publicados'], ['recados', 'recados']].map(([k, t]) => el('span', {}, el('b', { textContent: resumo[k] }), ` ${t}`))),
    el('section', { className: 'folha' },
    el('div', { className: 'barra' }, el('h2', { className: 'largo', textContent: 'Clubes' }), botao('+ Novo clube', () => editarClube(null), 'forte')),
    clubes.length ? el('ul', { className: 'lista' }, clubes.map((c) => el('li', {},
      el('img', { src: `/api/clubes/${c.id}/foto?t=${v}`, alt: '', width: 56, height: 56 }),
      el('div', { className: 'largo' }, el('strong', { textContent: c.nome }), el('p', { className: 'fraco', textContent: plural(c.total, 'participante', 'participantes') })),
      botao('Editar', () => editarClube(c)),
      botao('Apagar', () => confirmar('Apagar clube', `Apagar "${c.nome}"? ${plural(c.total, 'participante fica', 'participantes ficam')} sem clube. Não dá para desfazer.`, 'Apagar', async () => { await pedir('DELETE', `clubes/${c.id}`); avisar('Clube apagado.'); await mostrar(); }), 'perigo'))))
      : vazio('Nenhum clube ainda. Crie o primeiro.')),
  ];
}
function editarClube(c) {
  const nome = el('input', { value: c?.nome ?? '', maxLength: 32, required: true });
  const arquivos = { foto: null, etiqueta: null };
  for (const k of Object.keys(arquivos)) arquivos[k] = el('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp', required: k === 'foto' && !c });
  abrirJanela(c ? 'Editar clube' : 'Novo clube', el('div', { className: 'campo' }, campo('Nome', nome),
    campo(c ? 'Trocar a foto' : 'Foto', arquivos.foto, 'Aparece inteira, no formato original. PNG sem fundo fica melhor.'), campo(c ? 'Trocar a etiqueta' : 'Etiqueta (opcional)', arquivos.etiqueta, 'Aparece ao lado do nome de quem participa.')), {
    salvar: async () => {
      const d = { nome: nome.value };
      for (const [k, e] of Object.entries(arquivos)) if (e.files[0]) d[k] = (await pedir('POST', `arte/${k}`, await reduzir(e.files[0]))).arte;
      await pedir(c ? 'PATCH' : 'POST', c ? `clubes/${c.id}` : 'clubes', d);
      avisar(c ? 'Clube salvo.' : 'Clube criado.');
      await mostrar();
    },
  });
}

// ---------- moderação ----------
async function verModeracao() {
  const m = await pedir('GET', 'moderacao');
  contar({ imagens: m.imagens.length, denuncias: m.denuncias.length });
  const fazer = (caminho, corpo, texto) => async () => { await pedir('POST', caminho, corpo); avisar(texto); await mostrar(); };
  const palavras = el('textarea', { value: m.palavras.join('\n'), ariaLabel: 'Palavras proibidas' });
  return [
    el('section', { className: 'folha' }, el('h2', { textContent: 'Imagens para aprovar' }),
      m.imagens.length ? el('ul', { className: 'lista' }, m.imagens.map((i) => el('li', {},
        el('img', { src: `/api/imagens/${i.id}`, alt: `Imagem enviada por ${i.nome}`, width: 150, height: 110, loading: 'lazy' }),
        el('div', { className: 'largo' }, el('strong', { textContent: i.nome }), el('p', { className: 'fraco', textContent: quando(i.criado_em) })),
        botao('Aprovar', fazer(`imagens/${i.id}/aprovar`, {}, 'Imagem aprovada.'), 'forte'),
        botao('Remover', () => confirmar('Remover imagem', `Remover a imagem de ${i.nome}? A pessoa recebe um aviso.`, 'Remover', fazer(`imagens/${i.id}/remover`, {}, 'Imagem removida.')), 'perigo'))))
        : vazio('Nenhuma imagem esperando.')),
    el('section', { className: 'folha' }, el('h2', { textContent: 'Denúncias abertas' }),
      m.denuncias.length ? el('ul', { className: 'lista' }, m.denuncias.map((d) => el('li', {},
        el('div', { className: 'largo' }, el('strong', { textContent: `${d.tipo[0].toUpperCase()}${d.tipo.slice(1)} de ${d.acusado_nome ?? d.acusado}` }),
          d.conteudo && el('blockquote', { textContent: d.conteudo }),
          el('p', { textContent: `Motivo: ${d.motivo}` }),
          el('p', { className: 'fraco', textContent: `Denunciado por ${d.denunciante_nome ?? d.denunciante} em ${quando(d.criado_em)}` })),
        botao('Ignorar', fazer(`denuncias/${d.id}/ignorada`, {}, 'Denúncia ignorada.')),
        botao(d.tipo === 'perfil' ? 'Limpar perfil' : 'Remover', () => confirmar('Resolver denúncia', d.tipo === 'perfil' ? 'O perfil volta ao início e a pessoa recebe um aviso.' : `O ${d.tipo} some e a pessoa recebe um aviso.`, 'Confirmar', fazer(`denuncias/${d.id}/removida`, {}, 'Denúncia resolvida.')), 'perigo'))))
        : vazio('Nenhuma denúncia aberta.')),
    el('section', { className: 'folha' }, el('h2', { textContent: 'Suspensos' }),
      m.suspensos.length ? el('ul', { className: 'lista' }, m.suspensos.map((x) => el('li', {},
        el('div', { className: 'largo' }, el('strong', { textContent: x.nome ?? x.membro }), el('p', { className: 'fraco', textContent: `${x.ate ? `Até ${quando(x.ate)}` : 'Sem prazo'}: ${x.motivo}` })),
        botao('Liberar', () => liberar({ id: x.membro, nome: x.nome ?? x.membro })))))
        : vazio('Ninguém suspenso.')),
    el('section', { className: 'folha' }, el('h2', { textContent: 'Palavras proibidas' }),
      el('p', { className: 'fraco', textContent: 'Uma por linha. O bot recusa textos com elas, sem diferenciar maiúsculas e acentos.' }), palavras,
      el('div', {}, botao('Salvar palavras', async () => { await pedir('PUT', 'palavras', { texto: palavras.value }); avisar('Palavras salvas.'); await mostrar(); }, 'forte'))),
  ];
}
function liberar(m) {
  const motivo = el('input', { required: true, maxLength: 200 });
  abrirJanela(`Liberar ${m.nome}`, campo('Motivo', motivo), { texto: 'Liberar', salvar: async () => { await pedir('POST', `membros/${m.id}/liberar`, { motivo: motivo.value }); avisar('Suspensão retirada.'); await mostrar(); } });
}

// ---------- membros ----------
let busca = '';
async function verMembros() {
  const lista = await pedir('GET', `membros?busca=${encodeURIComponent(busca)}`);
  const texto = el('input', { type: 'search', value: busca, placeholder: 'Nome ou ID', ariaLabel: 'Buscar membro' });
  const feito = async (t) => { avisar(t); await mostrar(); };
  const suspender = (m) => {
    const dias = el('select', {}, opcoes([['1', '1 dia'], ['7', '7 dias'], ['30', '30 dias'], ['0', 'Sem prazo']], '7'));
    const motivo = el('input', { required: true, maxLength: 200 });
    abrirJanela(`Suspender ${m.nome}`, el('div', { className: 'campo' }, el('p', { className: 'ajuda', textContent: 'A pessoa para de usar o bot. Isso não a tira do servidor.' }), campo('Por quanto tempo', dias), campo('Motivo', motivo)), {
      texto: 'Suspender', classe: 'perigo', salvar: async () => { await pedir('POST', `membros/${m.id}/suspender`, { dias: Number(dias.value), motivo: motivo.value }); await feito('Pessoa suspensa.'); },
    });
  };
  const carteira = (m) => {
    const [moedas, gemas] = ['moedas', 'gemas'].map(() => el('input', { type: 'number', min: -100000, max: 100000, step: 1, value: 0, required: true }));
    abrirJanela(`Carteira de ${m.nome}`, el('div', { className: 'campo' }, el('p', { className: 'ajuda', textContent: `Tem ${plural(m.moedas, 'moeda', 'moedas')} e ${plural(m.gemas, 'gema', 'gemas')}. Para tirar, use um número negativo.` }), campo('Somar moedas', moedas), campo('Somar gemas', gemas)), {
      salvar: async () => { await pedir('POST', `membros/${m.id}/carteira`, { moedas: Number(moedas.value), gemas: Number(gemas.value) }); await feito('Carteira atualizada.'); },
    });
  };
  return el('section', { className: 'folha' }, el('h2', { textContent: 'Membros' }),
    el('form', { className: 'barra', onsubmit: (e) => { e.preventDefault(); busca = texto.value; mostrar(); } }, el('div', { className: 'largo' }, texto), el('button', { className: 'botao forte', textContent: 'Buscar' })),
    lista.length ? el('ul', { className: 'lista' }, lista.map((m) => el('li', {},
      el('div', { className: 'largo' }, el('strong', { textContent: m.nome }), m.suspenso && el('span', { className: 'erro', textContent: ' suspenso' }),
        el('p', { className: 'fraco', textContent: [m.clube, plural(m.moedas, 'moeda', 'moedas'), plural(m.gemas, 'gema', 'gemas'), plural(m.conquistas, 'conquista', 'conquistas'), plural(m.visitas, 'visita', 'visitas')].filter(Boolean).join(', ') })),
      botao('Moedas e gemas', () => carteira(m)),
      m.suspenso ? botao('Liberar', () => liberar(m)) : botao('Suspender', () => suspender(m)),
      botao('Limpar perfil', () => confirmar('Limpar perfil', `O perfil de ${m.nome} volta ao início e a pessoa recebe um aviso. Não dá para desfazer.`, 'Limpar', async () => { await pedir('POST', `membros/${m.id}/limpar`); await feito('Perfil limpo.'); }), 'perigo'))))
      : vazio(busca ? 'Ninguém com esse nome.' : 'Só aparece aqui quem já usou o bot ou ganhou XP.'),
    lista.length === 40 && vazio('Mostrando os 40 primeiros. Use a busca para achar o resto.'));
}

// ---------- registro ----------
async function verRegistro() {
  const linhas = await pedir('GET', 'registro');
  return el('section', { className: 'folha' }, el('h2', { textContent: 'Registro' }),
    linhas.length ? el('ul', { className: 'lista' }, linhas.map((l) => el('li', {},
      el('div', { className: 'largo' }, el('strong', { textContent: l.staff }), ` ${l.acao}${l.alvo ? `: ${l.alvo}` : ''}`, l.motivo && el('p', { className: 'fraco', textContent: l.motivo })),
      el('span', { className: 'fraco', textContent: quando(l.criado_em) })))) : vazio('Nada registrado ainda.'));
}

// ---------- navegação ----------
const ABAS = { clubes: ['Clubes', verClubes], moderacao: ['Moderação', verModeracao], membros: ['Membros', verMembros], registro: ['Registro', verRegistro] };
const pendentes = el('b', { hidden: true });
function contar({ imagens, denuncias }) {
  const n = imagens + denuncias;
  pendentes.textContent = n;
  pendentes.hidden = !n;
}
const atual = () => (Object.hasOwn(ABAS, location.hash.slice(1)) ? location.hash.slice(1) : 'clubes');
let rodada = 0;
async function mostrar() {
  const minha = ++rodada;
  const aba = atual();
  for (const b of $('abas').children) if (b.dataset.aba === aba) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  let novo;
  try {
    novo = [await ABAS[aba][1]()].flat();
  } catch (erro) {
    novo = [el('section', { className: 'folha' }, el('p', { className: 'erro', textContent: erro.message }), el('div', {}, botao('Tentar de novo', mostrar)))];
  }
  if (minha === rodada) tela.replaceChildren(...novo.flat().filter(Boolean));
}
$('abas').append(...Object.entries(ABAS).map(([id, [nome]]) => {
  const b = el('button', { type: 'button', onclick: () => { location.hash = id; } }, nome, id === 'moderacao' && pendentes);
  b.dataset.aba = id;
  return b;
}));
$('sair').addEventListener('click', async () => { await pedir('POST', 'sair').catch(() => {}); location.reload(); });
addEventListener('hashchange', () => { mostrar(); scrollTo(0, 0); });
mostrar();
