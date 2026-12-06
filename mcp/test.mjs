import assert from 'node:assert/strict';
import {test} from 'node:test';
import {execFileSync} from 'node:child_process';
import {mkdir, mkdtemp, rm, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {Client} from '@modelcontextprotocol/sdk/client/index.js';
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js';

test('downloadable server reviews, submits and returns a durable receipt', async t => {
  const dir = await mkdtemp(join(tmpdir(),'science-mcp-test-'));
  t.after(() => rm(dir,{force:true,recursive:true}));
  const zip = fileURLToPath(new URL('../docs/downloads/bootstrap-science-mcp.zip',import.meta.url));
  execFileSync('python3',['-m','zipfile','-e',zip,dir]);
  const client = new Client({name:'archive-integration-test',version:'1.0'});
  const preload = new URL('./test-network.mjs',import.meta.url).href;
  const transport = new StdioClientTransport({command:process.execPath,args:['--import',preload,join(dir,'server.cjs')],cwd:dir});
  await client.connect(transport);
  t.after(() => client.close());
  const call = (name,args) => client.callTool({name,arguments:args});
  async function ok(name,args) {
    const result = await call(name,args);
    assert.ok(!result.isError, result.content[0].text);
    return JSON.parse(result.content[0].text);
  }
  async function error(name,args,pattern) {
    const result = await call(name,args);
    assert.equal(result.isError,true);
    assert.match(result.content[0].text,pattern);
  }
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
  const stale = await ok(review,{problem:'P-001'});
  await error(submit,{...args,problem:'P-001',review_token:stale.review_token},/changed/);
});
