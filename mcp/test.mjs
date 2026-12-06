import assert from 'node:assert/strict';
import {test} from 'node:test';
import {execFileSync} from 'node:child_process';
import {mkdir, mkdtemp, readFile, rm, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {Client} from '@modelcontextprotocol/sdk/client/index.js';
import {StdioClientTransport, getDefaultEnvironment} from '@modelcontextprotocol/sdk/client/stdio.js';

const zip = fileURLToPath(new URL('../docs/downloads/bootstrap-science-mcp.zip',import.meta.url));
const preload = new URL('./test-network.mjs',import.meta.url).href;
const inbox = 'https://bootstrap-science-submissions.grassyheart8.chatgpt.site/submit';

// Start the downloadable server in its own folder, which also serves as its home folder.
async function start(t, env = {}) {
  const dir = await mkdtemp(join(tmpdir(),'science-mcp-test-'));
  t.after(() => rm(dir,{force:true,recursive:true}));
  execFileSync('python3',['-m','zipfile','-e',zip,dir]);
  const client = new Client({name:'archive-integration-test',version:'1.0'});
  const transport = new StdioClientTransport({command:process.execPath,args:['--import',preload,join(dir,'server.cjs')],cwd:dir,
    env:{...getDefaultEnvironment(),...env}});
  await client.connect(transport);
  t.after(() => client.close());
  const call = (name,args) => client.callTool({name,arguments:args});
  return {
    dir, client,
    stage: changes => writeFile(join(dir,'network.json'),JSON.stringify(changes)),
    deliveries: async () => (await readFile(join(dir,'deliveries.log'),'utf8').catch(() => '')).split('\n').filter(Boolean),
    async ok(name,args) {
      const result = await call(name,args);
      assert.ok(!result.isError, result.content[0].text);
      return JSON.parse(result.content[0].text);
    },
    async error(name,args,pattern) {
      const result = await call(name,args);
      assert.equal(result.isError,true);
      assert.match(result.content[0].text,pattern);
      return result.content[0].text;
    },
  };
}

test('downloadable server reviews, submits and returns a durable receipt', async t => {
  const {dir, client, stage, deliveries, ok, error} = await start(t);
  const manifest = JSON.parse(await readFile(join(dir,'manifest.json'),'utf8'));
  assert.equal(manifest.server.mcp_config.env.NODE_USE_ENV_PROXY,'1');
  const tools = (await client.listTools()).tools;
  assert.deepEqual(tools.map(t=>t.name).sort(),['list_problems','review_problem','submit_failed_result']);
  assert.equal(tools.find(t=>t.name==='submit_failed_result').annotations.readOnlyHint,false);
  const problems = await ok('list_problems',{field:'Mathematics'});
  assert.ok(problems.some(p => p.id === 'P-003'));
  assert.ok(problems.every(p => p.status === 'open' && p.field === 'Mathematics'));
  const args = {problem:'P-003',review_token:'a'.repeat(64),check:'Test route',novelty:'Test exclusion',
    evidence:'A repeatable check',credit:'QA',confirmed:true};
  const submit = 'submit_failed_result';
  const review = 'review_problem';
  const halo = await ok(review,{problem:'P-006'});
  for (const [slug,value] of [['macho-lmc-23','9.1 parts per billion'],['macho-lmc-7','10.7 parts per billion']]) {
    const attempt = halo.attempts.find(a => a.slug === slug);
    assert.equal(attempt.primary_score.label,'Closure value');
    assert.equal(attempt.primary_score.value,value);
    assert.equal(attempt.solution_progress.points_out_of_100,0);
  }
  await error(review,{problem:'P-999'},/No archive problem has the ID P-999\. Use list_problems/);
  await error(submit,args,/review_problem/);
  await error(review,{problem:args.problem,page:2},/in order/);
  const first = await ok(review,{problem:args.problem});
  assert.equal(first.next_page,2);
  assert.equal(first.review_token,null);
  await error(submit,args,/review_problem/);
  args.review_token = (await ok(review,{problem:args.problem,page:2})).review_token;
  await error(submit,{...args,confirmed:false},/confirmation/);
  await error(submit,{...args,evidence:''},/Provide evidence/);
  await error(submit,{...args,attachment_name:'../elsewhere'},/only the filename/);
  const received = await ok(submit,args);
  assert.match(received.receipt,/^BS-[0-9a-f]{20}$/);
  assert.deepEqual(await ok(submit,args),received);
  // The address published by the site builder is the live inbox.
  assert.deepEqual(await deliveries(),[inbox,inbox]);
  const folder = join(dir,'BootstrapScienceEvidence');
  await mkdir(folder);
  await writeFile(join(folder,'too-large.dat'),Buffer.alloc(1048577));
  await error(submit,{...args,attachment_name:'too-large.dat'},/1 MiB/);
  await writeFile(join(folder,'plot.csv'),'x,value\n1,3\n');
  const withFile = {...args,evidence:'',attachment_name:'plot.csv'};
  const uploaded = await ok(submit,withFile);
  assert.notEqual(uploaded.receipt,received.receipt);
  assert.deepEqual(await ok(submit,withFile),uploaded);
  const closed = await ok(review,{problem:'P-004'});
  assert.equal(closed.review_token,null);
  assert.ok(closed.attempts.length);

  // The inbox refuses results reviewed against an outdated record. The connector
  // names the step to take next and requires a fresh review.
  const intake = JSON.parse(await readFile(new URL('../docs/data/intake.json',import.meta.url),'utf8'));
  const stale = await ok(review,{problem:'P-001'});
  await error(submit,{...args,problem:'P-001',review_token:stale.review_token},/publishing an update to this problem\. Nothing was saved/);
  const before = await ok(review,{problem:'P-007'});
  const update = 'b'.repeat(64);
  await stage({'intake.json':{'P-007':{...intake['P-007'],snapshot:update}},'reviews/P-007.json':{snapshot:update}});
  await error(submit,{...args,problem:'P-007',review_token:before.review_token},/changed after your review\. Nothing was saved\. Run review_problem/);
  await error(submit,{...args,problem:'P-007',review_token:before.review_token},/Read all current pages/);
  const solved = await ok(review,{problem:'P-002'});
  await stage({'intake.json':{'P-002':{...intake['P-002'],status:'solved'}}});
  await error(submit,{...args,problem:'P-002',review_token:solved.review_token},/closed to submissions after your review/);

  // Installed copies follow the address the archive publishes.
  await stage({'connector.json':{submit:'https://moved-inbox.example/submit'}});
  const moved = await ok(submit,{...args,check:'Routed to a moved inbox'});
  assert.match(moved.receipt,/^BS-[0-9a-f]{20}$/);
  assert.equal((await deliveries()).at(-1),'https://moved-inbox.example/submit');
  const sent = (await deliveries()).length;
  await stage({'connector.json':{submit:'http://moved-inbox.example/submit'}});
  await error(submit,{...args,check:'Unencrypted address'},/invalid submission address\. Nothing was sent/);
  await stage({'connector.json':null});
  await error(submit,{...args,check:'Missing settings'},/submission settings are unavailable\. Nothing was sent/);
  assert.equal((await deliveries()).length,sent);
  await stage({'problems.json':'offline'});
  assert.doesNotMatch(await error('list_problems',{},/could not be reached/),/proxy/);
});

test('names the proxy setting when a configured proxy is not in use', async t => {
  const {stage, error} = await start(t,{HTTPS_PROXY:'http://proxy.example:8080'});
  await stage({'problems.json':'offline'});
  await error('list_problems',{},/could not be reached.*network proxy.*NODE_USE_ENV_PROXY=1.*connect\.html#proxy/);
});
