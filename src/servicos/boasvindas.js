import { MAX_TEXTO } from '../boasvindas.js';

export function criarServicosDasBoasVindas(bd, { um, registrar }) {
  const lerBoasVindas = async () => ({ canal: null, texto: null, ...(await um(bd.q, "select valor from configuracao where chave = 'boasvindas'"))?.valor });
  /** Junta na própria linha: ligar o canal e mudar o texto ao mesmo tempo não apagam um ao outro. */
  const guardar = (parte) => bd.q(`insert into configuracao (chave, valor) values ('boasvindas', $1::jsonb)
    on conflict (chave) do update set valor = configuracao.valor || $1::jsonb`, [JSON.stringify(parte)]);

  async function definirCanalDasBoasVindas(staff, canal) {
    await guardar({ canal });
    await registrar(staff, canal ? 'ligou as boas-vindas' : 'desligou as boas-vindas', 'servidor', canal ? `Canal ${canal}` : 'Pelo painel da staff');
  }
  async function definirTextoDasBoasVindas(staff, texto) {
    const t = String(texto ?? '').trim().slice(0, MAX_TEXTO) || null;
    await guardar({ texto: t });
    await registrar(staff, 'mudou o texto das boas-vindas', 'servidor', t ?? 'Voltou ao texto padrão');
  }
  async function lerArquivo(nome) {
    const l = await um(bd.q, 'select dados from arquivos where nome = $1', [nome]);
    return l ? Buffer.from(l.dados) : null;
  }
  const guardarArquivo = (nome, dados) => bd.q('insert into arquivos (nome, dados) values ($1, $2) on conflict (nome) do update set dados = $2', [nome, dados]);
  return { lerBoasVindas, definirCanalDasBoasVindas, definirTextoDasBoasVindas, lerArquivo, guardarArquivo };
}
