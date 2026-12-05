import assert from 'node:assert/strict';
import {test} from 'node:test';
import handler, {FILE_LIMIT, TOTAL_LIMIT} from '../receiver/worker.mjs';

// Match R2's conditional-write result: a failed condition returns null.
class MemoryBucket {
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
const snapshot = 'f'.repeat(64);
const base = 'https://receiver.example';
const owner = {'oai-authenticated-user-id':'owner', 'oai-authenticated-user-email':'editor@example.org'};

function fixture(t) {
  const catalog = {'P-001':{status:'open',snapshot}};
  t.mock.method(globalThis, 'fetch', async () => Response.json(catalog));
  const env = {BUCKET:new MemoryBucket(), REVIEWER_EMAIL:owner['oai-authenticated-user-email']};
  function request(path, options = {}) {
    return handler.fetch(new Request(base + path, {...options,
      headers: {Accept:'application/json', ...options.headers}}), env);
  }
  function submit(updates = {}, size = 0) {
    const f = new FormData();
    const fields = {reviewed:'yes', problem:'P-001', snapshot, credit:'Example', check:'Comparison',
      novelty:'A new bounded exclusion', evidence:'https://example.org/data', ...updates};
    for (const [name, value] of Object.entries(fields)) f.set(name, value);
    if (size) f.set('file',new Blob([new Uint8Array(size).fill(42)]), 'result.dat');
    return request('/submit',{method:'POST', body:f, headers:{Origin:'https://qianggao-lab.github.io'}});
  }
  const inbox = async () => (await request('/review',{headers:owner})).json();
  const remove = id => request('/review/'+id+'/remove',{method:'POST',headers:{...owner,Origin:base},body:new URLSearchParams({confirm:'yes'})});
  return {catalog, request, submit, inbox, remove};
}

test('reviewed evidence reaches only the owner, retry is idempotent, and removal frees space', async t => {
  const {catalog,request,submit,inbox,remove} = fixture(t);
  assert.equal((await submit({reviewed:''})).status,400);
  assert.equal((await submit({snapshot:'0'.repeat(64)})).status,409);
  assert.equal((await submit({evidence:''})).status,400);
  assert.equal((await submit({},FILE_LIMIT+1)).status,413);
  const uploads = await Promise.all([submit({evidence:''},FILE_LIMIT), submit({evidence:''},FILE_LIMIT)]);
  for (const result of uploads) {
    assert.equal(result.status,201);
    assert.equal(result.headers.get('access-control-allow-origin'),'https://qianggao-lab.github.io');
  }
  const receipt = await uploads[0].json();
  assert.deepEqual(await uploads[1].json(),receipt);
  const before = await inbox();
  assert.equal(before.items.length,1);
  assert.ok(before.chargedBytes>FILE_LIMIT);
  const id=before.items[0].id;
  const detail='/review/'+id;
  assert.equal((await request('/review')).status,401);
  assert.equal((await request('/review',{headers:{Authorization:'Bearer example'}})).status,401);
  assert.equal((await request(detail+'/file')).status,401);
  assert.equal((await request(detail,{headers:{...owner,'oai-authenticated-user-email':'visitor@example.org'}})).status,403);
  const file=await request(detail+'/file',{headers:owner});
  assert.match(file.headers.get('Content-Disposition'),/^attachment/);
  assert.deepEqual(new Uint8Array(await file.arrayBuffer()),new Uint8Array(FILE_LIMIT).fill(42));
  catalog['P-001'].status='solved';
  assert.equal((await submit()).status,409);
  assert.deepEqual(await (await submit({evidence:''},FILE_LIMIT)).json(),receipt);
  assert.deepEqual(await inbox(),before);
  assert.equal((await remove(id)).status,200);
  assert.equal((await request(detail,{headers:owner})).status,404);
  assert.equal((await inbox()).chargedBytes,0);
});

test('parallel submissions compete for the same final space and preserve all earlier records', async t => {
  const {submit,inbox,remove} = fixture(t);
  const linked=await submit({file:''});
  assert.equal(linked.status,201);
  for (let i=0;i<23;i++) assert.equal((await submit({credit:'Author '+i}, FILE_LIMIT)).status,201);
  const competition=await Promise.all([submit({credit:'A'},FILE_LIMIT),submit({credit:'B'},FILE_LIMIT)]);
  assert.deepEqual(competition.map(r=>r.status).sort(),[201,507]);
  const full=await inbox();
  assert.equal(full.items.length,25);
  assert.ok(full.chargedBytes<=TOTAL_LIMIT);
  assert.ok(TOTAL_LIMIT-full.chargedBytes<FILE_LIMIT);
  assert.equal((await submit({credit:'C'},FILE_LIMIT)).status,507);
  assert.deepEqual(await inbox(),full);
  const linkID=(await linked.json()).receipt.slice(3);
  const fileItem=full.items.find(row=>!row.id.startsWith(linkID));
  assert.equal((await remove(fileItem.id)).status,200);
  assert.equal((await submit({credit:'C'},FILE_LIMIT)).status,201);
  assert.ok((await inbox()).chargedBytes<=TOTAL_LIMIT);
});
