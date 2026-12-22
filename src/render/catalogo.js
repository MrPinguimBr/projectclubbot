// Tudo o que uma pessoa pode escolher. O editor e o desenho leem daqui.

export const FONTES = {
  inter: { nome: 'Limpa', pacote: 'inter', peso: 700, escala: 0.94 },
  lora: { nome: 'Livro', pacote: 'lora', peso: 700, escala: 0.98 },
  comic: { nome: 'Gibi', pacote: 'comic-neue', peso: 700, escala: 1.02 },
  pixel: { nome: 'Terminal', pacote: 'vt323', escala: 1.25 },
  arcade: { nome: 'Fliperama', pacote: 'press-start-2p', escala: 0.62 },
  pincel: { nome: 'Pincel', pacote: 'pacifico', escala: 0.98 },
  caderno: { nome: 'Caderno', pacote: 'caveat', peso: 700, escala: 1.25 },
  futuro: { nome: 'Futuro', pacote: 'orbitron', peso: 700, escala: 0.88 },
  maquina: { nome: 'Máquina de escrever', pacote: 'special-elite', escala: 0.98 },
  cartaz: { nome: 'Cartaz', pacote: 'bangers', escala: 1.12 },
};

export const PADROES = {
  estrelas: 'Estrelas', coracoes: 'Corações', pontos: 'Bolinhas',
  xadrez: 'Xadrez', listras: 'Listras', grade: 'Grade',
};

export const MOLDURAS = {
  simples: 'Simples', redonda: 'Redonda', polaroid: 'Foto instantânea', neon: 'Neon',
  pixel: 'Pixel', fita: 'Colada com fita', selo: 'Selo', dupla: 'Dupla',
};

export const BORDAS = {
  nenhuma: 'Sem borda', solida: 'Lisa', dupla: 'Dupla', tracejada: 'Tracejada',
  relevo: 'Relevo de janela', sombra: 'Sombra dura',
};

export const TITULOS = { barra: 'Barra', etiqueta: 'Etiqueta', linha: 'Linha' };

export const ADESIVOS = {
  estrela: 'Estrela', coracao: 'Coração', raio: 'Raio', disquete: 'Disquete', cd: 'CD',
  cassete: 'Fita cassete', controle: 'Controle', caveira: 'Caveira', flor: 'Flor', cursor: 'Cursor',
};

/** Raridades: `peso` é a chance em 100 de cada figurinha sorteada. */
export const RARIDADES = {
  comum: { nome: 'Comum', peso: 70, cor: '#8fa3b5' },
  rara: { nome: 'Rara', peso: 25, cor: '#2f8fd8' },
  lendaria: { nome: 'Lendária', peso: 5, cor: '#e0a100' },
};

const f = (id, nome, raridade = 'comum') => ({ id, nome, raridade });
export const SERIES = {
  quarto: { nome: 'Quarto dos anos 2000', itens: [f('disquete', 'Disquete'), f('cassete', 'Fita cassete'), f('cursor', 'Cursor'), f('celular', 'Celular tijolão'), f('tv', 'TV de tubo'), f('cd', 'CD', 'rara'), f('controle', 'Controle', 'rara'), f('modem', 'Modem', 'lendaria')] },
  underground: { nome: 'Underground', itens: [f('raio', 'Raio'), f('boton', 'Bóton'), f('fone', 'Fone'), f('spray', 'Spray'), f('skate', 'Skate'), f('caveira', 'Caveira', 'rara'), f('vinil', 'Vinil', 'rara'), f('guitarra', 'Guitarra', 'lendaria')] },
  achados: { nome: 'Achados da madrugada', itens: [f('estrela', 'Estrela'), f('coracao', 'Coração'), f('flor', 'Flor'), f('dado', 'Dado'), f('cogumelo', 'Cogumelo'), f('lua', 'Lua', 'rara'), f('gato', 'Gato', 'rara'), f('fantasma', 'Fantasma', 'lendaria')] },
  criaturas: { nome: 'Criaturas de Fita', itens: [f('disquetuga', 'Disquetuga'), f('cabolesma', 'Cabolesma'), f('fitossauro', 'Fitossauro'), f('pilhoca', 'Pilhoca'), f('botonho', 'Botonho'), f('modemorcego', 'Modemorcego', 'rara'), f('vinilula', 'Vinilula', 'rara'), f('auroraia', 'Auroraia', 'lendaria')] },
};
export const FIGURINHAS = Object.fromEntries(Object.entries(SERIES).flatMap(([serie, s]) => s.itens.map((i) => [i.id, { ...i, serie }])));

/**
 * `ganhou` recebe os números da pessoa (ver numerosDe em src/servicos/colecao.js).
 * Uma conquista ganha nunca é perdida. Não mude os códigos: eles ficam no banco.
 */
export const CONQUISTAS = {
  caranova: { nome: 'Cara nova', como: 'Publique o seu perfil', metal: 'bronze', arte: 'estrela', ganhou: (n) => n.publicou },
  retratista: { nome: 'Retratista', como: 'Coloque uma imagem no Piclog', metal: 'bronze', arte: 'camera', ganhou: (n) => n.piclog },
  clubista: { nome: 'Clubista', como: 'Entre em um clube', metal: 'bronze', arte: 'boton', ganhou: (n) => n.clube },
  falante: { nome: 'Falante', como: 'Deixe 10 recados', metal: 'bronze', arte: 'celular', ganhou: (n) => n.recadosFeitos >= 10 },
  tagarela: { nome: 'Tagarela', como: 'Deixe 100 recados', metal: 'ouro', arte: 'modem', ganhou: (n) => n.recadosFeitos >= 100 },
  popular: { nome: 'Popular', como: 'Receba 25 recados', metal: 'prata', arte: 'fone', ganhou: (n) => n.recadosRecebidos >= 25 },
  turma: { nome: 'Turma completa', como: 'Tenha 8 amigos no perfil', metal: 'prata', arte: 'controle', ganhou: (n) => n.amigos >= 8 },
  querido: { nome: 'Querido', como: 'Esteja nos amigos de 5 pessoas', metal: 'ouro', arte: 'coracao', ganhou: (n) => n.amigoDe >= 5 },
  poeta: { nome: 'Poeta', como: 'Tenha 3 depoimentos seus aceitos', metal: 'prata', arte: 'cassete', ganhou: (n) => n.depoimentosFeitos >= 3 },
  bemfalado: { nome: 'Bem falado', como: 'Aceite 5 depoimentos', metal: 'ouro', arte: 'flor', ganhou: (n) => n.depoimentosRecebidos >= 5 },
  vitrine: { nome: 'Na vitrine', como: 'Chegue a 50 visitas', metal: 'prata', arte: 'tv', ganhou: (n) => n.visitas >= 50 },
  famoso: { nome: 'Famoso', como: 'Chegue a 500 visitas', metal: 'ouro', arte: 'raio', ganhou: (n) => n.visitas >= 500 },
  veterano: { nome: 'Veterano', como: 'Esteja há 1 ano no servidor', metal: 'ouro', arte: 'lua', ganhou: (n) => n.diasNoServidor >= 365 },
  colecionador: { nome: 'Colecionador', como: 'Junte 8 figurinhas diferentes', metal: 'prata', arte: 'disquete', ganhou: (n) => n.figurinhas >= 8 },
  sortudo: { nome: 'Sortudo', como: 'Tire uma figurinha lendária', metal: 'prata', arte: 'dado', ganhou: (n) => n.lendarias >= 1 },
  albumcheio: { nome: 'Álbum cheio', como: `Complete as ${Object.keys(FIGURINHAS).length} figurinhas`, metal: 'ouro', arte: 'trofeu', ganhou: (n) => n.figurinhas >= Object.keys(FIGURINHAS).length },
};
export const MAX_DESTAQUES = 4;

export const POSICOES = {
  'topo-esq': 'Topo, esquerda', topo: 'Topo, centro', 'topo-dir': 'Topo, direita',
  'meio-esq': 'Meio, esquerda', meio: 'Meio, centro', 'meio-dir': 'Meio, direita',
  'base-esq': 'Base, esquerda', base: 'Base, centro', 'base-dir': 'Base, direita',
};
export const MAX_ADESIVOS = 6;

export const BLOCOS = {
  sobre: 'Sobre mim', piclog: 'Piclog', conquistas: 'Conquistas', top8: 'Amigos', ouvindo: 'Ouvindo', jogando: 'Jogando',
  depoimento: 'Depoimento', clubes: 'Clube', links: 'Links',
};

export const FORMATOS = { classico: 'Clássico', ficha: 'Ficha' };

/** Só aparência: trocar de tema nunca mexe nos textos, nos blocos nem na foto enviada. */
export const TEMAS = {
  janela: {
    nome: 'Janela 2002',
    fundo: { tipo: 'degrade', cor: '#3f8fc4', cor2: '#9ed8c6' },
    cores: { texto: '#1c2733', titulo: '#0f3f66', caixa: '#eef3f4', borda: '#7f97a6', destaque: '#1f6fb2' },
    caixa: { opacidade: 1, raio: 4, borda: 'relevo', titulo: 'barra' },
    fonteTitulo: 'inter', fonteTexto: 'inter', moldura: 'simples',
    adesivos: [{ id: 'cursor', pos: 'topo-dir' }],
  },
  comunidade: {
    nome: 'Vizinhança',
    fundo: { tipo: 'padrao', padrao: 'pontos', cor: '#d9e2f5', cor2: '#c5d2ee' },
    cores: { texto: '#33394d', titulo: '#a02f6f', caixa: '#ffffff', borda: '#b5c3e3', destaque: '#d4578f' },
    caixa: { opacidade: 1, raio: 14, borda: 'solida', titulo: 'linha' },
    fonteTitulo: 'comic', fonteTexto: 'comic', moldura: 'redonda',
    adesivos: [{ id: 'coracao', pos: 'topo-dir' }],
  },
  terminal: {
    nome: 'Terminal',
    fundo: { tipo: 'padrao', padrao: 'grade', cor: '#06110a', cor2: '#0d2616' },
    cores: { texto: '#8dfcae', titulo: '#d6ffe1', caixa: '#030a06', borda: '#2f8f50', destaque: '#46e07c' },
    caixa: { opacidade: 0.92, raio: 0, borda: 'tracejada', titulo: 'linha' },
    fonteTitulo: 'pixel', fonteTexto: 'pixel', moldura: 'pixel',
    adesivos: [{ id: 'disquete', pos: 'topo-dir' }],
  },
  zine: {
    nome: 'Zine de porão',
    fundo: { tipo: 'padrao', padrao: 'xadrez', cor: '#d8d4c9', cor2: '#c9c4b6' },
    cores: { texto: '#161616', titulo: '#161616', caixa: '#fffdf5', borda: '#161616', destaque: '#d8261c' },
    caixa: { opacidade: 1, raio: 0, borda: 'sombra', titulo: 'etiqueta' },
    fonteTitulo: 'cartaz', fonteTexto: 'maquina', moldura: 'fita',
    adesivos: [{ id: 'caveira', pos: 'topo-dir' }, { id: 'raio', pos: 'base-esq' }],
  },
  madrugada: {
    nome: 'Madrugada online',
    fundo: { tipo: 'padrao', padrao: 'estrelas', cor: '#170f2e', cor2: '#4b3a8c' },
    cores: { texto: '#f0e8ff', titulo: '#ff9be3', caixa: '#0d0820', borda: '#8f5bff', destaque: '#ff4fc8' },
    caixa: { opacidade: 0.82, raio: 18, borda: 'dupla', titulo: 'linha' },
    fonteTitulo: 'futuro', fonteTexto: 'inter', moldura: 'neon',
    adesivos: [{ id: 'cd', pos: 'topo-dir' }],
  },
  diario: {
    nome: 'Diário secreto',
    fundo: { tipo: 'padrao', padrao: 'coracoes', cor: '#ffd9e4', cor2: '#ffc2d4' },
    cores: { texto: '#5a2340', titulo: '#c2256b', caixa: '#fff8ec', borda: '#e58aae', destaque: '#c2256b' },
    caixa: { opacidade: 0.96, raio: 10, borda: 'tracejada', titulo: 'etiqueta' },
    fonteTitulo: 'pincel', fonteTexto: 'caderno', moldura: 'polaroid',
    adesivos: [{ id: 'flor', pos: 'topo-dir' }, { id: 'coracao', pos: 'base-dir' }],
  },
  rede2005: {
    nome: 'Rede 2005',
    formato: 'ficha',
    fundo: { tipo: 'degrade', cor: '#c9d9f2', cor2: '#e3d6f1' },
    cores: { texto: '#2f3550', titulo: '#34549c', caixa: '#ffffff', borda: '#aebfe0', destaque: '#a83f8c' },
    caixa: { opacidade: 1, raio: 8, borda: 'solida', titulo: 'linha' },
    fonteTitulo: 'inter', fonteTexto: 'inter', moldura: 'simples',
    adesivos: [{ id: 'flor', pos: 'topo-dir' }],
  },
};

export const PALETAS = {
  oceano: { nome: 'Oceano', cores: { texto: '#12303f', titulo: '#075a77', caixa: '#effafc', borda: '#69b7c9', destaque: '#0b7a94' } },
  uva: { nome: 'Uva', cores: { texto: '#f3eaff', titulo: '#d6b3ff', caixa: '#2a1546', borda: '#8a5cc7', destaque: '#a45cff' } },
  tangerina: { nome: 'Tangerina', cores: { texto: '#40210c', titulo: '#b13f00', caixa: '#fff4e6', borda: '#ef9a4d', destaque: '#d95a00' } },
  musgo: { nome: 'Musgo', cores: { texto: '#e7f0d8', titulo: '#c3dc8a', caixa: '#1f2b18', borda: '#66804a', destaque: '#8fb04c' } },
  chiclete: { nome: 'Chiclete', cores: { texto: '#4a1238', titulo: '#c0127c', caixa: '#fff0f8', borda: '#f08cc6', destaque: '#d81b8c' } },
  carvao: { nome: 'Carvão', cores: { texto: '#f2f2f2', titulo: '#ffffff', caixa: '#1b1b1d', borda: '#5b5b60', destaque: '#e0453a' } },
};
