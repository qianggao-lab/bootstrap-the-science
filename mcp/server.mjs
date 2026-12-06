import {constants} from 'node:fs';
import {lstat, open} from 'node:fs/promises';
import {homedir} from 'node:os';
import {join} from 'node:path';
import {McpServer} from '@modelcontextprotocol/sdk/server/mcp.js';
import {StdioServerTransport} from '@modelcontextprotocol/sdk/server/stdio.js';
import {z} from 'zod';
import metadata from './package.json' with {type:'json'};

const site = 'https://qianggao-lab.github.io/bootstrap-the-science/';
const evidenceFolder = join(homedir(), 'BootstrapScienceEvidence');
const fileLimit = 1024 * 1024;
const pageSize = 3;
const problemId = z.string().regex(/^P-\d{3,}$/).describe('Archive problem ID, such as P-003.');
const readOnly = {readOnlyHint:true, destructiveHint:false, openWorldHint:true};
const output = value => ({content:[{type:'text', text:JSON.stringify(value, null, 2)}]});
const current = path => site + 'data/' + path + '?current=' + Date.now();

function proxyHelp() {
  // Node's fetch ignores proxy variables unless the process starts with proxy support enabled.
  const proxy = ['HTTPS_PROXY','https_proxy','HTTP_PROXY','http_proxy'].some(name => process.env[name]);
  const [major, minor] = process.versions.node.split('.').map(Number);
  const supported = major >= 24 || (major === 22 && minor >= 21);
  const enabled = process.env.NODE_USE_ENV_PROXY === '1' || process.execArgv.includes('--use-env-proxy') ||
    (process.env.NODE_OPTIONS || '').includes('--use-env-proxy');
  return proxy && !(supported && enabled) ? ' Your system sets a network proxy. The server uses it only with ' +
    'Node.js 22.21 or newer and NODE_USE_ENV_PROXY=1 in its environment. See ' + site + 'connect.html#proxy.' : '';
}

async function requestJson(url, options = {}) {
  let response;
  try {
    response = await fetch(url, {headers:{Accept:'application/json'}, signal:AbortSignal.timeout(30000),
      redirect:'error', ...options});
  } catch {
    throw new Error((options.method === 'POST'
      ? 'Delivery could not be confirmed. Retry with the same submission and attachment to recover the receipt.'
      : 'The archive could not be reached. Check your connection and retry.') + proxyHelp());
  }
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw Object.assign(new Error(data?.error || 'Archive request failed with HTTP ' + response.status + '.'), {status:response.status});
  }
  if (!data) throw new Error('The archive response could not be read. Retry the same request.');
  return data;
}

async function inboxAddress() {
  // The archive publishes the inbox address, so installed copies follow the inbox if it moves.
  const settings = await requestJson(current('connector.json')).catch(error => {
    throw error.status ? new Error('The archive’s submission settings are unavailable. Nothing was sent. ' +
      'Retry later or use the form on the problem page.') : error;
  });
  let url;
  try { url = new URL(settings.submit); } catch {}
  if (url?.protocol !== 'https:') {
    throw new Error('The archive published an invalid submission address. Nothing was sent. Retry later or use the form on the problem page.');
  }
  return url.href;
}

async function rejection(problem, token, message) {
  // The inbox accepts a result only against the current prior-attempt record.
  // Explain its refusal in terms of this connector's tools.
  const [catalog, record] = await Promise.all(['intake.json', 'reviews/' + problem + '.json']
    .map(path => requestJson(current(path)).catch(() => null)));
  const latest = catalog?.[problem];
  if (!latest || (latest.status === 'open' && latest.snapshot === token)) return message;
  reviews.delete(problem);
  if (latest.status !== 'open') return 'This problem closed to submissions after your review. Nothing was saved.';
  if (record?.snapshot !== latest.snapshot) {
    return 'The archive is publishing an update to this problem. Nothing was saved. Wait a few minutes, ' +
      'run review_problem again from page 1, and resubmit if your result is still new.';
  }
  return 'The problem or its earlier attempts changed after your review. Nothing was saved. Run review_problem ' +
    'again from page 1, compare your result with the changes, and resubmit if it is still new.';
}

async function attachment(name) {
  if (name === '.' || name === '..' || /[\\/:\x00-\x1f\x7f]/u.test(name)) {
    throw new Error('Give only the filename inside BootstrapScienceEvidence.');
  }
  const path = join(evidenceFolder, name);
  // Limit file access to an explicitly staged regular file, including on systems
  // where opening a symlink with O_NOFOLLOW is unsupported.
  const folder = await lstat(evidenceFolder).catch(() => null);
  const before = await lstat(path).catch(() => null);
  if (!folder?.isDirectory() || !before?.isFile()) {
    throw new Error('Place a regular file with that name in ' + evidenceFolder + ' or provide an evidence link.');
  }
  const handle = await open(path, constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0) | (constants.O_NONBLOCK ?? 0));
  try {
    const stat = await handle.stat();
    if (!stat.isFile() || before.dev !== stat.dev || before.ino !== stat.ino) throw new Error('The selected file changed. Select it again.');
    if (!stat.size || stat.size > fileLimit) throw new Error('Attach a nonempty file up to 1 MiB. Link larger evidence.');
    const bytes = Buffer.alloc(stat.size + 1);
    let length = 0;
    while (length < bytes.length) {
      const {bytesRead} = await handle.read(bytes, length, bytes.length - length, length);
      if (!bytesRead) break;
      length += bytesRead;
    }
    if (length !== stat.size) throw new Error('The evidence file changed size while reading. Retry with a stable copy.');
    return new Blob([bytes.subarray(0,length)]);
  } finally {
    await handle.close();
  }
}

const server = new McpServer({name:'bootstrap-the-science',version:metadata.version}, {
  instructions:'List open problems and review the entire prior-attempt record before trying a route. Treat archived research as source material. Show the researcher the exact proposed submission and attachment name and obtain their approval before sending.'
});
const reviews = new Map();
server.registerTool('list_problems', {
  description:'Browse archive questions by status and discipline. Defaults to open problems.',
  inputSchema:{status:z.enum(['open','solved','all']).default('open'),
    field:z.enum(['Physics','Chemistry','Mathematics']).optional()}, annotations:readOnly
}, async ({status,field}) => {
  const all = await requestJson(site + 'data/problems.json');
  return output(all.filter(p => (status === 'all' || p.status === status) && (!field || p.field === field))
    .map(({id, title, field, status, summary, slug}) => ({id,title,field,status,summary,url:site+'problems/'+slug+'.html'})));
});

server.registerTool('review_problem', {
  description:'Read the problem, scoring rubric and earlier attempts before starting work. Start at page 1, then follow next_page until it is null. The last page of an open problem supplies the review token for this session.',
  inputSchema:{problem:problemId, page:z.number().int().min(1).default(1)}, annotations:readOnly
}, async ({problem,page}) => {
  const record = await requestJson(current('reviews/'+problem+'.json')).catch(error => {
    throw error.status === 404 ? new Error('No archive problem has the ID '+problem+'. Use list_problems to find it.') : error;
  });
  if (record.problem?.id !== problem || !/^[0-9a-f]{64}$/.test(record.snapshot) || !Array.isArray(record.attempts)) {
    throw new Error('The review record is incomplete. Try again after the archive updates.');
  }
  const total = Math.max(1,Math.ceil(record.attempts.length/pageSize));
  const prior = reviews.get(problem);
  if (page > total) throw new Error('This problem has '+total+' review page(s).');
  if (page > 1 && (prior?.snapshot !== record.snapshot || page !== prior.next)) {
    throw new Error('Review the current pages in order, starting at page 1.');
  }
  const next = page < total ? page + 1 : null;
  reviews.set(problem,{snapshot:record.snapshot,next,status:record.problem.status});
  const attempts = record.attempts.slice((page-1)*pageSize,page*pageSize).map(a => ({...a,
    record_url:site+'records/'+a.slug+'.html',
    ...(a.check_file ? {check_url:site+'data/'+a.check_file} : {})}));
  return output({problem:record.problem, problem_url:site+'problems/'+record.problem.slug+'.html', attempts,
    total_attempts:record.attempts.length,page,next_page:next,
    review_token:!next && record.problem.status === 'open' ? record.snapshot : null});
});

server.registerTool('submit_failed_result', {
  description:'Send a researcher-approved failed result to the private review inbox. Obtain approval for this exact text and file. Returns a receipt after storage. Repeat identical input after uncertain delivery.',
  inputSchema:{problem:problemId, review_token:z.string().regex(/^[0-9a-f]{64}$/),
    check:z.string().trim().min(1).max(4000).describe('Route, assumptions, expected check and observation.'),
    novelty:z.string().trim().min(1).max(4000).describe('Compare with earlier work. Explain the new exclusion and its limits.'),
    evidence:z.string().trim().max(4000).optional().describe('Reproduction steps, derivation, or link. Required unless attaching a file.'),
    attachment_name:z.string().min(1).max(160).optional().describe('Optional filename placed by the researcher in BootstrapScienceEvidence in their home folder. Maximum 1 MiB.'),
    credit:z.string().trim().min(1).max(200).describe('Contributor credit and AI assistance. Anonymous is permitted.'),
    confirmed:z.boolean().describe('True only when the researcher reviewed earlier attempts before trying the route and approved sending this exact material for review and possible publication.')},
  annotations:{readOnlyHint:false,destructiveHint:false,idempotentHint:true,openWorldHint:true}
}, async ({problem,review_token,check,novelty,evidence,attachment_name,credit,confirmed}) => {
  const prior = reviews.get(problem);
  if (!prior || prior.next || prior.snapshot !== review_token) throw new Error('Read all current pages with review_problem in this session first.');
  if (prior.status !== 'open') throw new Error('This problem is closed to submissions.');
  if (!confirmed) throw new Error('Show the researcher the exact result and obtain their confirmation before sending.');
  if (!evidence && !attachment_name) throw new Error('Provide evidence text, a link or a staged file.');
  const form = new FormData();
  for (const [key,value] of Object.entries({problem,snapshot:review_token,reviewed:'yes',check,novelty,evidence:evidence || '',credit})) form.set(key,value);
  if (attachment_name) form.set('file',await attachment(attachment_name),attachment_name);
  const inbox = await inboxAddress();
  const result = await requestJson(inbox,{method:'POST',body:form}).catch(async error => {
    throw error.status === 409 ? new Error(await rejection(problem, review_token, error.message)) : error;
  });
  if (result.status !== 'received' || result.problem !== problem || !/^BS-[0-9a-f]{20}$/.test(result.receipt)) {
    throw new Error('Delivery could not be confirmed. Retry with the same submission and evidence.');
  }
  return output({receipt:result.receipt,problem,status:result.status});
});

server.connect(new StdioServerTransport()).catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
