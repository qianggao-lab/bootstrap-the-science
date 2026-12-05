// Match R2's conditional-write result: a failed condition returns null.
export class MemoryBucket {
  objects = new Map();
  revision = 0;
  async get(key) { return this.objects.get(key) ?? null; }
  async head(key) { return this.objects.get(key) ?? null; }
  async put(key, body, options = {}) {
    const existing = this.objects.get(key);
    const condition = options.onlyIf;
    if (condition instanceof Headers && condition.get('If-None-Match') === '*' && existing) return null;
    if (condition?.etagMatches && existing?.etag !== condition.etagMatches) return null;
    const bytes = typeof body === 'string' ? new TextEncoder().encode(body) : body.slice();
    const object = {etag: String(++this.revision), size: bytes.length,
      json: async () => JSON.parse(new TextDecoder().decode(bytes)),
      arrayBuffer: async () => bytes.slice().buffer};
    this.objects.set(key, object);
    return object;
  }
}
