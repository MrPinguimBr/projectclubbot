/** Guarda os últimos N itens usados e esquece o mais antigo. */
export class Recentes {
  #mapa = new Map();
  constructor(limite) { this.limite = limite; }
  get(k) {
    const v = this.#mapa.get(k);
    if (v !== undefined) { this.#mapa.delete(k); this.#mapa.set(k, v); }
    return v;
  }
  set(k, v) {
    this.#mapa.delete(k);
    this.#mapa.set(k, v);
    if (this.#mapa.size > this.limite) this.#mapa.delete(this.#mapa.keys().next().value);
    return v;
  }
  apagar(k) { this.#mapa.delete(k); }
  get size() { return this.#mapa.size; }
  valores() { return [...this.#mapa.values()]; }
}
