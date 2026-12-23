import { Transform } from 'node:stream';
import { MPEGDecoder } from 'mpg123-decoder';

const TAXA = 48_000;

/** Converte MP3 no formato que o Discord espera: 16 bits, estéreo, 48 kHz. Tudo em WebAssembly, sem instalar programas. */
export class Mp3ParaPcm extends Transform {
  #dec = new MPEGDecoder();
  #pronto = this.#dec.ready;
  #pos = 0; // posição na próxima amostra de entrada, com fração
  #resto = null; // última amostra do pedaço anterior
  #total = 0;

  async _transform(pedaco, _cod, fim) {
    try {
      await this.#pronto;
      if (this.destroyed) return;
      // Pedaços pequenos: não travam o resto do bot enquanto convertem.
      for (let i = 0; i < pedaco.length; i += 8192) {
        const r = this.#dec.decode(pedaco.subarray(i, i + 8192));
        if (r.samplesDecoded) this.push(this.#converter(r));
      }
      fim();
    } catch (erro) { fim(erro); }
  }

  #converter({ channelData, samplesDecoded: n, sampleRate }) {
    this.#total += n;
    const e = channelData[0];
    const d = channelData[1] ?? e;
    const passo = sampleRate / TAXA;
    // O índice -1 é a última amostra do pedaço anterior.
    const [ae, ad] = this.#resto ?? [e[0], d[0]];
    const saida = Buffer.allocUnsafe(Math.max(0, Math.ceil((n - 1 - this.#pos) / passo)) * 4 + 8);
    let o = 0;
    let p = this.#pos;
    for (; p < n - 1; p += passo) {
      const i = Math.floor(p);
      const f = p - i;
      const [x0, y0] = i < 0 ? [ae, ad] : [e[i], d[i]];
      saida.writeInt16LE(limitar(x0 + (e[i + 1] - x0) * f), o);
      saida.writeInt16LE(limitar(y0 + (d[i + 1] - y0) * f), o + 2);
      o += 4;
    }
    this.#pos = p - n;
    this.#resto = [e[n - 1], d[n - 1]];
    return saida.subarray(0, o);
  }

  _flush(fim) { fim(this.#total ? null : new Error('o arquivo não é um MP3 que eu consiga tocar')); }

  _destroy(erro, fim) {
    this.#pronto.then(() => this.#dec.free()).catch(() => {});
    fim(erro);
  }
}
const limitar = (v) => Math.round(Math.max(-1, Math.min(1, v)) * 32767);
