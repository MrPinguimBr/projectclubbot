import { readFile } from 'node:fs/promises';

export const INTERVALO = 30 * 60_000;
const LISTA = new URL('../projectnet/posts.tsv', import.meta.url);

/** Project Net: onde postar, quando foi o último e qual é o próximo desenho do Miiverse. */
export function criarServicosDoProjectNet(bd, { um, agora, registrar }) {
  const padrao = { canal: null, ultimo: null, posicao: null };
  const ler = async (q = bd.q) => ({ ...padrao, ...(await um(q, "select valor from configuracao where chave = 'projectnet'"))?.valor });
  const mudar = (novo) => bd.tx(async (q) => {
    await q("insert into configuracao (chave, valor) values ('projectnet', $1::jsonb) on conflict (chave) do update set valor = configuracao.valor || $1::jsonb", [JSON.stringify(novo)]);
    return ler(q);
  });

  async function ligarProjectNet(staff, canal) {
    await mudar({ canal });
    await registrar(staff, 'ligou o Project Net', 'servidor', `Canal ${canal}`);
  }
  async function desligarProjectNet(staff) {
    const { canal } = await ler();
    if (!canal) return false;
    await mudar({ canal: null });
    await registrar(staff, 'desligou o Project Net', 'servidor', `Canal ${canal}`);
    return true;
  }

  /** Canal que está na hora de receber um desenho, ou null. Sobrevive a reinícios: a hora fica no banco. */
  async function canalDaVez() {
    const { canal, ultimo } = await ler();
    return canal && (!ultimo || agora() - new Date(ultimo) >= INTERVALO) ? canal : null;
  }

  /** Pega o próximo da lista, que já vem embaralhada. Só repete depois de passar por todos. */
  async function proximoDesenho() {
    const linhas = (await readFile(LISTA, 'utf8')).trimEnd().split('\n');
    const { posicao } = await ler();
    const i = Number.isInteger(posicao) ? posicao % linhas.length : Math.floor(Math.random() * linhas.length);
    await mudar({ posicao: (i + 1) % linhas.length });
    const [id, arte, autor, data, comunidade] = linhas[i].split('\t');
    return {
      id, autor, comunidade, data: new Date(Number(data) * 1000),
      imagem: arte ? `https://d3esbfg30x759i.cloudfront.net/pap/${arte}` : `https://image.miiverse.nintendo.net/a/posts/${id}/painting`,
    };
  }

  const desenhoEnviado = () => mudar({ ultimo: agora() });
  return { lerProjectNet: ler, ligarProjectNet, desligarProjectNet, canalDaVez, proximoDesenho, desenhoEnviado };
}
