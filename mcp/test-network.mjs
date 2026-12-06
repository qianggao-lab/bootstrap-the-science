// Run only as a test-process preload. Serve the real catalog and intake handler
// in memory so receipt and attachment tests never create a production record.
// A test stages archive changes in network.json in the server's working folder:
// each key names a data file, and its value is merged into that file's JSON,
// null to answer 404, or "offline" to fail the request. Inbox deliveries are
// appended to deliveries.log.
import os from 'node:os';
import {appendFile, readFile} from 'node:fs/promises';
import worker from '../receiver/worker.mjs';
import {MemoryBucket} from '../tests/memory-bucket.mjs';

os.homedir = () => process.cwd();
const bucket = new MemoryBucket();
const archive = 'https://qianggao-lab.github.io/bootstrap-the-science/data/';
const inboxes = ['https://bootstrap-science-submissions.grassyheart8.chatgpt.site/submit', 'https://moved-inbox.example/submit'];
const missing = () => new Response('<h1>Not found</h1>', {status:404, headers:{'Content-Type':'text/html'}});
globalThis.fetch = async (url, options = {}) => {
  if (inboxes.includes(url)) {
    await appendFile('deliveries.log', url + '\n');
    return worker.fetch(new Request(url,options),{BUCKET:bucket});
  }
  if (!url.startsWith(archive)) throw new Error('Unexpected network destination.');
  const name = url.slice(archive.length).split('?')[0];
  const change = JSON.parse(await readFile('network.json','utf8').catch(() => '{}'))[name];
  if (change === 'offline') throw new TypeError('fetch failed');
  if (change === null) return missing();
  const text = await readFile(new URL('../docs/data/'+name,import.meta.url),'utf8').catch(() => null);
  if (text === null) return missing();
  const data = JSON.parse(text);
  if (name === 'reviews/P-001.json') data.snapshot = '0'.repeat(64); // Outdated catalog page.
  if (name === 'reviews/P-003.json') data.attempts = Array(4).fill(data.attempts[0]);
  return Response.json(change ? {...data, ...change} : data);
};
