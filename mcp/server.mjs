import {constants} from 'node:fs';
import {lstat, open} from 'node:fs/promises';
import {homedir} from 'node:os';
import {join} from 'node:path';
import {McpServer} from '@modelcontextprotocol/sdk/server/mcp.js';
import {StdioServerTransport} from '@modelcontextprotocol/sdk/server/stdio.js';
import {z} from 'zod';
import metadata from './package.json' with {type:'json'};

const site = 'https://qianggao-lab.github.io/bootstrap-the-science/';
const inbox = 'https://bootstrap-science-submissions.grassyheart8.chatgpt.site/';
const evidenceFolder = join(homedir(), 'BootstrapScienceEvidence');
const fileLimit = 1024 * 1024;
const pageSize = 3;
const problemId = z.string().regex(/^P-\d{3,}$/).describe('Archive problem ID, such as P-003.');
const readOnly = {readOnlyHint:true, destructiveHint:false, openWorldHint:true};
const output = value => ({content:[{type:'text', text:JSON.stringify(value, null, 2)}]});

async function requestJson(url, options = {}) {
  let response;
  try {
    response = await fetch(url, {headers:{Accept:'application/json'}, signal:AbortSignal.timeout(30000),
      redirect:'error', ...options});
  } catch {
    throw new Error(options.method === 'POST'
      ? 'Delivery could not be confirmed. Retry with the same submission and attachment to recover the receipt.'
      : 'The archive could not be reached. Check your connection and retry.');
  }
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new Error(data?.error || 'Archive request failed with HTTP ' + response.status + '.');
  if (!data) throw new Error('The archive response could not be read. Retry the same request.');
  return data;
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
  const record = await requestJson(site+'data/reviews/'+problem+'.json?current='+Date.now());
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

const submissionFields = {
  problem:problemId,
  review_token:z.string().regex(/^[0-9a-f]{64}$/).describe('Token from the last page of review_problem for this problem.'),
  evidence:z.string().trim().max(4000).optional().describe('Reproduction steps, derivation, or link. Required unless attaching a file.'),
  attachment_name:z.string().min(1).max(160).optional().describe('Optional filename placed by the researcher in BootstrapScienceEvidence in their home folder. Maximum 1 MiB.')
};
const writeAnnotations = {readOnlyHint:false,destructiveHint:false,idempotentHint:true,openWorldHint:true};
const unconfirmedDelivery = 'Delivery could not be confirmed. Retry with the same submission and evidence.';

async function sendReviewed(endpoint, {problem,review_token,evidence,attachment_name,confirmed}, fields) {
  const prior = reviews.get(problem);
  if (!prior || prior.next || prior.snapshot !== review_token) throw new Error('Read all current pages with review_problem in this session first.');
  if (prior.status !== 'open') throw new Error('This problem is closed to submissions.');
  if (!confirmed) throw new Error('Show the researcher the exact result and obtain their confirmation before sending.');
  if (!evidence && !attachment_name) throw new Error('Provide evidence text, a link or a staged file.');
  const form = new FormData();
  for (const [key,value] of Object.entries({problem,snapshot:review_token,evidence:evidence || '',...fields})) form.set(key,value);
  if (attachment_name) form.set('file',await attachment(attachment_name),attachment_name);
  const result = await requestJson(inbox+endpoint,{method:'POST',body:form});
  if (result.problem !== problem || !/^BS-[0-9a-f]{20}$/.test(result.receipt)) throw new Error(unconfirmedDelivery);
  return result;
}

server.registerTool('submit_failed_result', {
  description:'Send a researcher-approved failed result to the private review inbox. Obtain approval for this exact text and file. Returns a receipt after storage. Repeat identical input after uncertain delivery.',
  inputSchema:{...submissionFields,
    check:z.string().trim().min(1).max(4000).describe('Route, assumptions, expected check and observation.'),
    novelty:z.string().trim().min(1).max(4000).describe('Compare with earlier work. Explain the new exclusion and its limits.'),
    credit:z.string().trim().min(1).max(200).describe('Contributor credit and AI assistance. Anonymous is permitted.'),
    confirmed:z.boolean().describe('True only when the researcher reviewed earlier attempts before trying the route and approved sending this exact material for review and possible publication.')},
  annotations:writeAnnotations
}, async args => {
  const {check,novelty,credit} = args;
  const {receipt,problem,status} = await sendReviewed('submit',args,{reviewed:'yes',check,novelty,credit});
  if (status !== 'received') throw new Error(unconfirmedDelivery);
  return output({receipt,problem,status});
});

server.registerTool('file_solution_claim', {
  description:'File a researcher-approved solution claim for an open problem. Review all earlier attempts first. Returns the website receipt, filing time, under-review status and one citation covering every attempt archived at filing. Show the citation text and permanent link to the researcher. Repeat identical input after uncertain delivery.',
  inputSchema:{...submissionFields,
    credit:z.string().trim().min(1).max(1000).describe('Solvers’ names as they wish to be credited. Affiliation is optional.'),
    solution:z.string().trim().min(1).max(4000).describe('State the solution and how it meets the full resolution criterion.'),
    influences:z.string().trim().min(1).max(4000).describe('Identify any prior attempts that informed specific steps. State if none directly informed the solution.'),
    confirmed:z.boolean().describe('True only after the researcher approves filing this exact claim, solver credit, evidence and any named attachment. The filing time and bibliography are public during review.')},
  annotations:writeAnnotations
}, async args => {
  const {credit,solution,influences} = args;
  const {receipt,problem,status,filedAt,citation} = await sendReviewed('claim',args,{credit,solution,influences});
  const prefix = site+'bibliographies/'+problem+'-';
  if (status !== 'under_review' || typeof filedAt !== 'string' || !Number.isFinite(Date.parse(filedAt)) ||
      typeof citation?.text !== 'string' || !citation.text.trim() || typeof citation.url !== 'string' ||
      !citation.url.startsWith(prefix) || !/^[0-9a-f]{64}\.html$/.test(citation.url.slice(prefix.length)) ||
      !Number.isSafeInteger(citation.count) || citation.count < 0) throw new Error(unconfirmedDelivery);
  return output({receipt,problem,status,filedAt,citation});
});

server.connect(new StdioServerTransport()).catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
