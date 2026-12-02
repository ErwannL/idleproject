// v10.31 E2 : cache LRU borné (Map conserve l'ordre d'insertion : la plus ancienne clé est en tête).
export const SPRITE_CACHE_MAX = 600;

export class LruCache {
  constructor(max = SPRITE_CACHE_MAX) {
    this.max = max;
    this.map = new Map();
  }
  get(key) {
    if (!this.map.has(key)) return undefined;
    const value = this.map.get(key);
    this.map.delete(key); // ré-insère en fin : « le plus récemment utilisé »
    this.map.set(key, value);
    return value;
  }
  set(key, value) {
    if (this.map.has(key)) this.map.delete(key);
    this.map.set(key, value);
    while (this.map.size > this.max) this.map.delete(this.map.keys().next().value);
    return this;
  }
  has(key) { return this.map.has(key); }
  get size() { return this.map.size; }
  clear() { this.map.clear(); }
}
