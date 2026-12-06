import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import handler, {FILE_LIMIT, TOTAL_LIMIT} from '../receiver/worker.mjs';

import {MemoryBucket} from './memory-bucket.mjs';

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

test('filing from the published form freezes the complete problem bibliography and keeps evidence private', async t => {
  const {catalog,request,inbox,remove}=fixture(t);
  const read=path=>readFileSync(new URL('../docs/'+path,import.meta.url),'utf8');
  const published=Object.entries(JSON.parse(read('data/intake.json')));
  const open=published.filter(([,p])=>p.status==='open').sort(([,a],[,b])=>b.attemptCount-a.attemptCount);
  if (!open.length) return t.skip('The published archive has no open claim forms.');
  const [problem,current]=open[0];
  catalog[problem]={...current};
  const page=read('problems/'+current.slug+'.html');
  const form=page.match(/<form id="solution-claim"[^>]*>([\s\S]*?)<\/form>/)[0];
  assert.match(form, /enctype="multipart\/form-data"/);
  const path=new URL(form.match(/action="([^"]+)"/)[1]).pathname;
  const fields=Object.fromEntries([...form.matchAll(/<input type="hidden" name="([^"]+)" value="([^"]+)"/g)].map(m=>[m[1],m[2]]));
  const answers={credit:'Test solver',solution:'Private argument',influences:'See the cited prior-attempt record.',evidence:''};
  const file=new Blob(['private proof']);
  function fileClaim(overrides={},headers={},attachment=file) {
    const f=new FormData();
    for (const [key,value] of Object.entries({...fields,...answers,...overrides})) {
      assert.ok(form.includes('name="'+key+'"'));
      f.set(key,value);
    }
    if (attachment) f.set('file',attachment,'proof.txt');
    return request(path,{method:'POST',headers,body:f});
  }
  assert.equal((await fileClaim({}, {}, null)).status,400);
  assert.equal((await fileClaim({credit:''})).status,400);
  assert.equal((await fileClaim({snapshot:'0'.repeat(64)})).status,409);
  const receipts=await Promise.all([fileClaim(),fileClaim()]);
  assert.ok(receipts.every(r=>r.status===201));
  const claim=await receipts[0].json();
  assert.deepEqual(await receipts[1].json(),claim);
  assert.equal(claim.status,'under_review');
  assert.equal(claim.citation.text.startsWith('Contributors to '+problem+'. '),current.attemptCount>0);
  assert.ok(claim.citation.text.includes(current.title));
  const edition=read('bibliographies/'+claim.citation.url.split('/').pop());
  assert.equal(createHash('sha256').update(edition).digest('hex'),current.bibliography);
  const records=JSON.parse(read('data/reviews/'+problem+'.json')).attempts;
  assert.deepEqual([...edition.matchAll(/<li id="([^"]+)"/g)].map(m=>m[1]),records.map(a=>a.id));
  assert.equal(claim.citation.count,records.length);
  const escaped=text=>text.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
    .replaceAll('"','&quot;').replaceAll("'",'&#x27;');
  for (const a of records) assert.ok(edition.includes(escaped(a.credit)) && edition.includes(escaped(a.title)));
  assert.match(await (await fileClaim({}, {Accept:'text/html'})).text(),/Open the permanent bibliography/);
  const pub=await (await request('/claims/'+problem)).json();
  assert.deepEqual(pub.claims,[{filedAt:claim.filedAt,status:'under_review',citation:claim.citation}]);
  const id=(await inbox()).items[0].id;
  const privateRecord=await (await request('/review/'+id,{headers:owner})).json();
  assert.equal(privateRecord.solution,answers.solution);
  assert.deepEqual(privateRecord.citation,claim.citation);
  assert.equal(await (await request('/review/'+id+'/file',{headers:owner})).text(),'private proof');
  catalog[problem]={...current,snapshot:'a'.repeat(64),bibliography:'b'.repeat(64),attemptCount:records.length+1};
  assert.equal((await fileClaim({solution:'Another argument'})).status,409);
  assert.deepEqual(await (await fileClaim()).json(),claim);
  const next=await (await fileClaim({snapshot:catalog[problem].snapshot})).json();
  assert.notEqual(next.citation.url,claim.citation.url);
  assert.equal(next.citation.count,records.length+1);
  catalog[problem].status='solved';
  assert.equal((await fileClaim({snapshot:catalog[problem].snapshot,credit:'Another solver'})).status,409);
  assert.deepEqual(await (await fileClaim()).json(),claim);
  await remove(id);
  assert.equal((await (await request('/claims/'+problem)).json()).claims.length,1);
  assert.equal(read('bibliographies/'+claim.citation.url.split('/').pop()),edition);
});
