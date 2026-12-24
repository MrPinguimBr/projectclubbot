import { MessageFlags } from 'discord.js';
import { ErroUsuario } from '../erros.js';
import { FAIXAS, lerForma } from '../estrelas.js';
import { exigirCargo, exigirGerenteDeCargos, pessoas, problemaDoCargo } from './cargos.js';

/** Dá o cargo de estrelas do nível. Cada pessoa fica com um: ao subir, o anterior sai. */
export function criarEstrelas({ s }) {
  let conferindo = false;

  /** As faixas guardadas cujo cargo existe e pode ser dado, da menor para a maior. */
  async function faixasDe(servidor) {
    const faixas = [];
    for (const { nivel, cargo: id } of await s.lerEstrelas()) {
      const cargo = servidor.roles.cache.get(id);
      const motivo = cargo ? problemaDoCargo(cargo, servidor) : `O cargo do nível ${nivel} foi apagado. Use /estrelas nivel.`;
      if (motivo) console.error('[estrelas]', motivo);
      else faixas.push({ nivel, cargo });
    }
    return faixas;
  }

  /**
   * Deixa a pessoa com o cargo do nível dela. Quem já tem um cargo mais alto, dado à mão, fica com ele.
   * Devolve { novo, manteve }.
   */
  async function acertar(m, nivel, faixas) {
    const tem = faixas.map((f) => m.roles.cache.has(f.cargo.id));
    const doNivel = faixas.findLastIndex((f) => f.nivel <= nivel);
    const maior = tem.lastIndexOf(true);
    if (doNivel < 0) return { novo: null, manteve: false };
    const fica = Math.max(doNivel, maior);
    const deEntrada = await s.lerEntrada(); // um cargo que é de todo mundo não sai
    // Primeiro entra o novo: se algo falhar no meio, a pessoa não fica sem nenhum.
    if (!tem[fica]) await m.roles.add(faixas[fica].cargo.id, `Nível ${nivel}`);
    for (const [n, f] of faixas.entries()) if (tem[n] && n !== fica && !deEntrada.includes(f.cargo.id)) await m.roles.remove(f.cargo.id, `Nível ${nivel}`);
    return { novo: tem[fica] ? null : faixas[fica].cargo, manteve: maior > doNivel };
  }

  /** Ao subir de nível. Devolve o cargo novo, ou null. */
  async function subir(servidor, id, nivel) {
    const faixas = await faixasDe(servidor);
    if (!faixas.length) return null;
    return (await acertar(await servidor.members.fetch(id), nivel, faixas)).novo;
  }

  /** Quem voltou para o servidor recupera o cargo do nível que tinha. */
  async function voltar(m) {
    if (m.user.bot || m.pending) return;
    const nivel = (await s.niveisDeTodos()).get(m.id);
    if (nivel) await acertar(m, nivel, await faixasDe(m.guild));
  }

  /** Quem apaga o próprio XP volta ao começo, também nos cargos. */
  async function zerar(m) {
    const deEntrada = await s.lerEntrada();
    for (const { cargo } of await faixasDe(m.guild)) if (m.roles.cache.has(cargo.id) && !deEntrada.includes(cargo.id)) await m.roles.remove(cargo.id, 'Desligou o XP');
  }

  async function conferir(servidor) {
    if (conferindo) throw new ErroUsuario('Já estou acertando os cargos. Espere terminar.');
    conferindo = true;
    try {
      const r = { deu: 0, manteve: 0, falhou: 0 };
      const faixas = await faixasDe(servidor);
      if (!faixas.length) return r;
      const niveis = await s.niveisDeTodos();
      for (const m of (await servidor.members.fetch()).values()) {
        if (m.user.bot || m.pending || !niveis.get(m.id)) continue;
        try {
          const { novo, manteve } = await acertar(m, niveis.get(m.id), faixas);
          if (novo) r.deu++;
          if (manteve) r.manteve++;
        } catch (erro) {
          if (erro.code === 10007) continue; // saiu do servidor no meio
          r.falhou++;
          console.error('[estrelas]', m.id, erro.message);
        }
      }
      return r;
    } finally {
      conferindo = false;
    }
  }

  const tabela = (faixas) => faixas.map((f, n) => `<@&${f.cargo}> nível ${f.nivel}${n < faixas.length - 1 ? (faixas[n + 1].nivel - 1 > f.nivel ? ` a ${faixas[n + 1].nivel - 1}` : '') : ' ou mais'}`).reverse().join('\n');

  /** Acha os 11 cargos pelo desenho do nome. Mantém o nível de quem já estava ligado. */
  async function achar(i) {
    const antes = await s.lerEstrelas();
    const cargos = [...i.guild.roles.cache.values()].map((c) => ({ c, forma: lerForma(c.name) }));
    const falta = [];
    const faixas = [];
    for (const { nivel, forma, exemplo } of FAIXAS) {
      const iguais = cargos.filter((x) => x.forma === forma).map((x) => x.c);
      if (iguais.length > 1) throw new ErroUsuario(`Encontrei mais de um cargo com o desenho ${exemplo}: ${iguais.map((c) => `<@&${c.id}>`).join(', ')}. Renomeie ou apague o que sobra e tente de novo.`);
      if (!iguais.length) { falta.push(`${exemplo}, do nível ${nivel}`); continue; }
      exigirCargo(i, iguais[0]);
      faixas.push({ nivel: antes.find((f) => f.cargo === iguais[0].id)?.nivel ?? nivel, cargo: iguais[0].id });
    }
    if (!faixas.length) throw new ErroUsuario('Não encontrei nenhum cargo com nome de estrelas, como (★★). Ligue um por um em /estrelas nivel.');
    const outros = antes.filter((f) => !faixas.some((x) => x.cargo === f.cargo || x.nivel === f.nivel));
    return { faixas: [...faixas, ...outros].sort((a, b) => a.nivel - b.nivel), falta };
  }

  async function comando(i) {
    await i.deferReply({ flags: MessageFlags.Ephemeral });
    exigirGerenteDeCargos(i);
    const dizer = (content) => i.editReply({ content: content.slice(0, 2000), allowedMentions: { parse: [] } });
    const qual = i.options.getSubcommand();
    if (qual === 'lista') {
      const faixas = await s.lerEstrelas();
      return dizer(faixas.length ? tabela(faixas) : 'Os cargos de estrelas estão desligados. Use /estrelas ligar.');
    }
    if (qual === 'desligar') {
      const tinha = (await s.lerEstrelas()).length;
      await s.definirEstrelas(i.user.id, []);
      return dizer(tinha ? 'Pronto, subir de nível não muda mais os cargos. Quem já tem continua com eles.' : 'Os cargos de estrelas já estavam desligados.');
    }
    if (conferindo) throw new ErroUsuario('Já estou acertando os cargos. Espere terminar.');
    let falta = [];
    if (qual === 'ligar') {
      const achado = await achar(i);
      falta = achado.falta;
      await s.definirEstrelas(i.user.id, achado.faixas);
    } else {
      const [cargo, nivel] = [i.options.getRole('cargo'), i.options.getInteger('nivel')];
      exigirCargo(i, cargo);
      const outras = (await s.lerEstrelas()).filter((f) => f.cargo !== cargo.id);
      const igual = outras.find((f) => f.nivel === nivel);
      if (igual) throw new ErroUsuario(`O nível ${nivel} já é de <@&${igual.cargo}>. Mude o dele antes.`);
      if (outras.length >= 25) throw new ErroUsuario('Cabem 25 cargos de nível.');
      await s.definirEstrelas(i.user.id, [...outras, { nivel, cargo: cargo.id }].sort((a, b) => a.nivel - b.nivel));
    }
    const inicio = `**Cargos por nível**\n${tabela(await s.lerEstrelas())}${falta.length ? `\n\nNão encontrei: ${falta.join('; ')}. Crie o cargo e use /estrelas ligar de novo.` : ''}`;
    await dizer(`${inicio}\n\nAcertando os cargos de quem já tem nível…`);
    const { deu, manteve, falhou } = await conferir(i.guild);
    const fim = [
      deu ? `Pronto! ${pessoas(deu)} ${deu === 1 ? 'recebeu' : 'receberam'} o cargo do nível.` : !falhou && 'Todo mundo já está com o cargo certo.',
      manteve && `${pessoas(manteve)} ${manteve === 1 ? 'tem' : 'têm'} um cargo acima do próprio nível, e eu não tirei.`,
      falhou && `Não consegui com ${pessoas(falhou)}. O bot tenta de novo quando reiniciar.`,
    ].filter(Boolean).join('\n');
    // A resposta do comando vale 15 minutos. Em servidor grande, os cargos continuam mesmo sem ela.
    return dizer(`${inicio}\n\n${fim}`).catch((erro) => console.log(`[estrelas] ${fim.replaceAll('\n', ' ')} (${erro.message})`));
  }
  return { subir, voltar, zerar, conferir, comando };
}
