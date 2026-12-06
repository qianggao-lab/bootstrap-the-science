// One private evidence package per result. R2's conditional writes serialize quota
// reservations across workers; a receipt is returned only after the package exists.
export const FILE_LIMIT = 1024 * 1024;
export const TOTAL_LIMIT = 25 * FILE_LIMIT;
const REQUEST_LIMIT = FILE_LIMIT + 64 * 1024;
const LEDGER = 'intake/v1/index.json';
const SITE = 'https://qianggao-lab.github.io/bootstrap-the-science/';
const ARCHIVE_ORIGIN = new URL(SITE).origin;
const utf8 = new TextEncoder();
const decode = new TextDecoder();
const headers = {'Cache-Control':'no-store', 'X-Content-Type-Options':'nosniff',
  'Referrer-Policy':'no-referrer', 'X-Frame-Options':'DENY',
  'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'"};

class Failure extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
const fail = (status, message) => { throw new Failure(status, message); };
const esc = value => String(value).replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const json = (data, status=200) => new Response(JSON.stringify(data), {status,headers:{...headers,'Content-Type':'application/json'}});
function page(title, content, status=200) {
  return new Response(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)} · Bootstrap the Science</title>
  <style>body{max-width:48rem;margin:3rem auto;padding:0 1rem;color:#17281e;background:#fafbf7;font:1rem/1.55 system-ui}h1,h2{font-family:Georgia,serif;line-height:1.2}a{color:#216546}li{margin:.65rem 0}dt{font-weight:650;margin-top:1.1rem}dd{margin:0;white-space:pre-wrap;overflow-wrap:anywhere}button{font:inherit;padding:.45rem .8rem}code{overflow-wrap:anywhere}</style>
  <header><a href="${SITE}">Bootstrap the Science</a></header><main><h1>${esc(title)}</h1>${content}</main></html>`,
  {status,headers:{...headers,'Content-Type':'text/html; charset=utf-8'}});
}
function approvedOrigin(request) {
  const origin = request.headers.get('Origin');
  return origin === ARCHIVE_ORIGIN || origin === new URL(request.url).origin;
}
function wantsJSON(request) { return (request.headers.get('Accept') || '').includes('application/json'); }
function allowBrowser(response, request) {
  if (approvedOrigin(request)) {
    response.headers.set('Access-Control-Allow-Origin',request.headers.get('Origin'));
    response.headers.set('Vary','Origin');
  }
  return response;
}
async function boundedForm(request) {
  const type = request.headers.get('Content-Type') || '';
  if (!type.toLowerCase().startsWith('multipart/form-data;')) fail(415,'Use the upload form on the problem page.');
  if (!request.body) fail(400,'The submission is empty.');
  if (Number(request.headers.get('Content-Length')) > REQUEST_LIMIT) fail(413,'The upload is too large. Attach a file up to 1 MiB or link to it.');
  const reader = request.body.getReader();
  const chunks = [];
  let length = 0;
  for (;;) {
    const {done,value} = await reader.read();
    if (done) break;
    length += value.byteLength;
    if (length > REQUEST_LIMIT) { await reader.cancel(); fail(413,'The upload is too large. Attach a file up to 1 MiB or link to it.'); }
    chunks.push(value);
  }
  try { return await new Response(new Blob(chunks),{headers:{'Content-Type':type}}).formData(); }
  catch { fail(400,'The form could not be read. Select your file again and retry.'); }
}
function textField(form, name, max, required=true) {
  const vals=form.getAll(name);
  if (vals.length>1 || (vals.length && typeof vals[0]!=='string')) fail(400,'Unexpected form fields.');
  const value=(vals[0] || '').trim();
  if ((required && !value) || value.length>max) fail(400,'Check the required fields and their length limits.');
  return value;
}
async function readSubmission(request, isClaim) {
  const form = await boundedForm(request);
  if (!isClaim && form.get('reviewed') !== 'yes') fail(400,'Review the earlier attempts and confirm that step before submitting.');
  const problem=textField(form,'problem',20), snapshot=textField(form,'snapshot',64);
  if (!/^P-\d{3,}$/.test(problem) || !/^[0-9a-f]{64}$/.test(snapshot)) fail(400,'Reopen the problem page to start a current submission.');
  const fields=isClaim ? {kind:'claim',problem,snapshot,credit:textField(form,'credit',1000),
    solution:textField(form,'solution',4000),influences:textField(form,'influences',4000),evidence:textField(form,'evidence',4000,false)} :
    {problem,snapshot,credit:textField(form,'credit',200),check:textField(form,'check',4000),
    novelty:textField(form,'novelty',4000),evidence:textField(form,'evidence',4000,false),reviewed:true};
  const files=form.getAll('file');
  // Some multipart parsers return an empty string for an unselected file input.
  if (files.length>1 || (typeof files[0]==='string' && files[0]!=='')) fail(400,'Attach one evidence file or provide a link.');
  const file=files[0] || null;
  if (file && file.size>FILE_LIMIT) fail(413,'Files are limited to 1 MiB. Link to larger evidence in the evidence field.');
  if (file?.name && !file.size) fail(400,'The selected file is empty.');
  if (!fields.evidence && !file?.size) fail(400,'Add evidence text, a link, or a file so a reviewer can check the result.');
  fields.filename=file?.size ? file.name.split(/[\\/]/).pop().replace(/[\x00-\x1f\x7f]/g,'').slice(0,160) || 'evidence' : '';
  fields.fileBytes=file?.size || 0;
  const meta=utf8.encode(JSON.stringify(fields));
  const bytes=new Uint8Array(4+meta.length+fields.fileBytes);
  new DataView(bytes.buffer).setUint32(0,meta.length);
  bytes.set(meta,4);
  if (fields.fileBytes) bytes.set(new Uint8Array(await file.arrayBuffer()),4+meta.length);
  return {fields,bytes};
}
async function checkCatalog(fields) {
  let response;
  try { response=await fetch(SITE+'data/intake.json?current='+Date.now(), {headers:{'Accept':'application/json'},cache:'no-store'}); }
  catch { fail(503,'The current problem list is unavailable. Please retry shortly.'); }
  if (!response.ok) fail(503,'The current problem list is unavailable. Please retry shortly.');
  const catalog=await response.json();
  const current=catalog[fields.problem];
  if (!current || current.status!=='open') fail(409,'This problem is closed to new results.');
  if (current.snapshot!==fields.snapshot) fail(409,'The problem or earlier attempts changed. Refresh the problem page and review the updates.');
  if (fields.kind==='claim' && (typeof current.title!=='string' || !current.title || !/^[0-9a-f]{64}$/.test(current.bibliography) ||
      !Number.isSafeInteger(current.attemptCount) || current.attemptCount<0))
    fail(503,'The permanent bibliography is being prepared. Please retry shortly.');
  return current;
}
async function loadIndex(bucket) {
  const object=await bucket.get(LEDGER);
  return {entries:object ? await object.json() : {}, etag:object?.etag};
}
async function editIndex(bucket, edit) {
  for (let attempt=0; attempt<8; attempt++) {
    const {entries,etag}=await loadIndex(bucket);
    const {changed,value}=edit(entries);
    if (!changed) return value;
    const written=await bucket.put(LEDGER,JSON.stringify(entries),{
      onlyIf:etag ? {etagMatches:etag} : new Headers({'If-None-Match':'*'})
    });
    if (written) return value;
    await new Promise(resolve=>setTimeout(resolve,20*(attempt+1)+Math.random()*35));
  }
  fail(503,'The submission queue is busy. Please retry with the same result.');
}
const usage = entries => Object.values(entries).reduce((sum,row)=>sum+row.charge,0);
const key = row => 'intake/v1/packages/'+row.key;
const receipt = id => 'BS-'+id.slice(0,20);
function claimCitation(row) {
  const url=SITE+'bibliographies/'+row.problem+'-'+row.bibliography+'.html';
  const authors=row.count ? 'Contributors to '+row.problem+'. ' : '';
  const text=authors+row.title+' — prior attempts as of '+row.at.replace('T',' ').replace('Z',' UTC')+'. Bootstrap the Science, '+row.problem+'. '+url;
  return {text,url,count:row.count};
}
async function accept(request,env,isClaim) {
  if (request.headers.get('Origin') && !approvedOrigin(request)) fail(403,'Use the form on the research archive.');
  const {fields,bytes}=await readSubmission(request,isClaim);
  const digest=await crypto.subtle.digest('SHA-256',bytes);
  const id=Array.from(new Uint8Array(digest), b=>b.toString(16).padStart(2,'0')).join('');
  const bucket=env.BUCKET;
  // A lost response can be retried even if the problem subsequently closes.
  let row=(await loadIndex(bucket)).entries[id];
  if (!row || row.removing || !(await bucket.head(key(row)))?.size) {
    const current=await checkCatalog(fields);
    row=await editIndex(bucket,entries=>{
      if (entries[id]?.removing) fail(409,'This result is being removed from the queue.');
      if (entries[id]) return {changed:false,value:entries[id]};
      const charge=bytes.length+512+(isClaim ? utf8.encode(JSON.stringify(current.title)).length : 0);
      if (usage(entries)+charge>TOTAL_LIMIT) fail(507,'The 25 MiB submission inbox is full. A maintainer must free space before this result can be saved.');
      const entry={key:crypto.randomUUID(),charge,problem:fields.problem,at:new Date().toISOString()};
      if (isClaim) Object.assign(entry,{kind:'claim',title:current.title,bibliography:current.bibliography,count:current.attemptCount});
      entries[id]=entry;
      return {changed:true,value:entry};
    });
    const wrote=await bucket.put(key(row),bytes,{onlyIf:new Headers({'If-None-Match':'*'})});
    if (!wrote && (await bucket.head(key(row)))?.size!==bytes.length) fail(409,'This result changed while you were submitting. Please retry.');
  }
  if (isClaim) {
    if (!row.ready) row=await editIndex(bucket,entries=>{
      const entry=entries[id];
      if (!entry || entry.removing || entry.key!==row.key) fail(409,'This claim was removed during filing.');
      if (entry.ready) return {changed:false,value:entry};
      entry.ready=true;
      return {changed:true,value:entry};
    });
    const citation=claimCitation(row);
    const data={receipt:receipt(id),status:'under_review',problem:row.problem,filedAt:row.at,citation};
    if (wantsJSON(request)) return json(data,201);
    return page('Solution claim filed',`<p>The claim for ${esc(row.problem)} is under review. Filed <time>${esc(row.at)}</time>. Keep your receipt <strong>${data.receipt}</strong>.</p>
      <h2>Your citation</h2><p>Copy this reference into your report or paper. It covers ${row.count} archived ${row.count===1?'attempt':'attempts'}.</p>
      <p style="overflow-wrap:anywhere;user-select:all">${esc(citation.text)}</p><p><a href="${esc(citation.url)}">Open the permanent bibliography</a></p>
      <p><a href="/claims/${esc(row.problem)}">View claims under review</a> · <a href="${SITE}authorship.html">Authorship policy</a></p>`,201);
  }
  const data={receipt:receipt(id),status:'received',problem:fields.problem};
  if (wantsJSON(request)) return json(data,201);
  return page('Result received',`<p>Saved for review under ${esc(fields.problem)}. Keep this receipt: <strong>${data.receipt}</strong>.</p><p><a href="${SITE}#problems">Return to the archive</a></p>`,201);
}
async function remove(bucket,id) {
  const row=await editIndex(bucket,entries=>{
    const entry=entries[id];
    if (!entry) fail(404,'Receipt not found.');
    if (entry.removing) return {changed:false,value:entry};
    entry.removing=true;
    return {changed:true,value:entry};
  });
  // A zero-byte marker prevents an already-in-flight conditional upload from
  // restoring deleted content. Future reservations use a fresh object key.
  await bucket.put(key(row),new Uint8Array(0));
  await editIndex(bucket,entries=>{
    if (entries[id]?.key!==row.key) return {changed:false};
    delete entries[id];
    return {changed:true};
  });
}
function operator(request,env) {
  return Boolean(env.REVIEWER_EMAIL && request.headers.get('oai-authenticated-user-id') &&
    request.headers.get('oai-authenticated-user-email')?.toLowerCase()===env.REVIEWER_EMAIL.toLowerCase());
}
async function review(request,env,path) {
  if (!operator(request,env)) {
    if (request.headers.get('oai-authenticated-user-id')) fail(403,'Only the project maintainer can open this inbox.');
    if (path==='/review' && request.method==='GET' && !wantsJSON(request))
      return page('Maintainer inbox','<p><a href="/signin-with-chatgpt?return_to=%2Freview">Sign in to review submissions</a></p>',401);
    fail(401,'Maintainer sign-in required.');
  }
  const bucket=env.BUCKET;
  const {entries}=await loadIndex(bucket);
  if (path==='/review' && request.method==='GET') {
    const list=Object.entries(entries).sort((a,b)=>b[1].at.localeCompare(a[1].at));
    if (wantsJSON(request)) return json({chargedBytes:usage(entries),limitBytes:TOTAL_LIMIT,items:list.map(([id,row])=>({id,problem:row.problem,at:row.at,kind:row.kind || 'attempt'}))});
    const items=list.map(([id,row])=>`<li><a href="/review/${id}">${receipt(id)}</a> · ${row.kind==='claim'?'Solution claim':'Failed attempt'} · ${esc(row.problem)} · ${esc(row.at)}</li>`).join('');
    return page('Submission inbox',`<p>${list.length} submission(s). ${(usage(entries)/1048576).toFixed(2)} of 25 MiB reserved.</p>${items?'<ul>'+items+'</ul>':'<p>No pending results.</p>'}`);
  }
  const match=/^\/review\/([a-f0-9]{64})(?:\/(file|remove))?$/.exec(path);
  if (!match || !entries[match[1]]) fail(404,'Receipt not found.');
  const [,id,action]=match;
  if (action==='remove' && request.method==='POST') {
    if (request.headers.get('Origin')!==new URL(request.url).origin) fail(403,'Open the maintainer inbox to remove a record.');
    if ((await request.formData()).get('confirm')!=='yes') fail(400,'Confirm removal before freeing the storage.');
    await remove(bucket,id);
    return wantsJSON(request)?json({removed:true}):Response.redirect(new URL('/review',request.url).href,303);
  }
  if (request.method!=='GET' || action==='remove') fail(405,'Method unavailable.');
  const object=await bucket.get(key(entries[id]));
  const confirm=`<form method="post" action="/review/${id}/remove"><label><input name="confirm" value="yes" type="checkbox" required> Permanently remove this submission and its file from the inbox</label> <button>Remove</button></form>`;
  if (!object?.size) return page(receipt(id),'<p>The file transfer is incomplete. The reservation counts toward the storage limit.</p>'+confirm);
  const bytes=await object.arrayBuffer();
  const end=4+new DataView(bytes).getUint32(0);
  const f=JSON.parse(decode.decode(bytes.slice(4,end)));
  if (action==='file') {
    if (!f.fileBytes) fail(404,'No file was attached.');
    return new Response(bytes.slice(end),{headers:{...headers,'Content-Type':'application/octet-stream',
      'Content-Disposition':"attachment; filename=\"evidence\"; filename*=UTF-8''"+encodeURIComponent(f.filename).replace(/['()*]/g,c=>'%'+c.charCodeAt(0).toString(16))}});
  }
  const claim=f.kind==='claim';
  const citation=claim ? claimCitation(entries[id]) : null;
  if (wantsJSON(request)) return json(claim ? {id,...f,filedAt:entries[id].at,citation} : {id,...f});
  const result=claim ? [['Solution',f.solution],['Attempts that informed the solution',f.influences],['Collective citation',citation.text]] :
    [['Route and failed check',f.check],['Prior work and new exclusion',f.novelty]];
  const details=[['Problem',f.problem],['Credit',f.credit],...result,['Evidence',f.evidence]].map(([label,value])=>`<dt>${label}</dt><dd>${esc(value)}</dd>`).join('');
  return page(receipt(id),`<p><a href="/review">All submissions</a></p><dl>${details}</dl>${f.fileBytes?`<p><a href="/review/${id}/file">Download ${esc(f.filename)}</a> (${f.fileBytes} bytes)</p>`:''}${confirm}`);
}
export default {
  async fetch(request,env) {
    const path=new URL(request.url).pathname;
    try {
      const submit=path==='/submit' || path==='/claim';
      if (submit && request.method==='OPTIONS') {
        if (!approvedOrigin(request)) fail(403,'Unknown form origin.');
        return allowBrowser(new Response(null,{status:204,headers:{'Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'Accept, Content-Type'}}),request);
      }
      if (submit && request.method==='POST') return allowBrowser(await accept(request,env,path==='/claim'),request);
      const claims=/^\/claims\/(P-\d{3,})$/.exec(path);
      if (claims && request.method==='GET') {
        const pid=claims[1];
        const {entries}=await loadIndex(env.BUCKET);
        const items=Object.values(entries).filter(row=>row.problem===pid && row.kind==='claim' && row.ready && !row.removing)
          .sort((a,b)=>b.at.localeCompare(a.at)).map(row=>({status:'under_review',filedAt:row.at,citation:claimCitation(row)}));
        if (wantsJSON(request)) return allowBrowser(json({problem:pid,claims:items}),request);
        const records=items.map(item=>`<li>Under review · <time>${esc(item.filedAt)}</time> · <a href="${esc(item.citation.url)}">Prior-attempt bibliography</a></li>`).join('');
        return page('Solution claims for '+pid,(items.length?'<ul>'+records+'</ul>':'<p>No solution claims are currently under review.</p>')+`<p><a href="${SITE}#problems">Return to the archive</a></p>`);
      }
      if (path==='/health' && request.method==='GET') {
        await env.BUCKET.head(LEDGER);
        return json({ok:true,maxFileBytes:FILE_LIMIT,maxTotalBytes:TOTAL_LIMIT});
      }
      if (path==='/review' || path.startsWith('/review/')) return await review(request,env,path);
      if (path==='/' && request.method==='GET') return page('Submit a failed result',`<p><a href="${SITE}contribute.html">Choose an open problem and review its earlier attempts</a> to upload your result.</p>`);
      fail(404,'Page not found.');
    } catch(error) {
      const status=error instanceof Failure ? error.status : 503;
      const message=error instanceof Failure ? error.message : 'Storage is temporarily unavailable. Please retry with the same text and file.';
      const response=wantsJSON(request)?json({error:message},status):page('Submission service',`<p>${esc(message)}</p><p>Use your browser’s Back button to return to the form.</p>`,status);
      return allowBrowser(response,request);
    }
  }
};
