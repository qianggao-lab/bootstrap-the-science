// Run only as a test-process preload. Serve the real catalog and intake handler
// in memory so receipt and attachment tests never create a production record.
import os from 'node:os';
import {readFile} from 'node:fs/promises';
import worker from '../receiver/worker.mjs';
import {MemoryBucket} from '../tests/memory-bucket.mjs';

os.homedir = () => process.cwd();
const bucket = new MemoryBucket();
const archive = 'https://qianggao-lab.github.io/bootstrap-the-science/data/';
const inbox = 'https://bootstrap-science-submissions.grassyheart8.chatgpt.site/';
globalThis.fetch = async (url, options = {}) => {
  if (url === inbox+'submit' || url === inbox+'claim') return worker.fetch(new Request(url,options),{BUCKET:bucket});
  if (!url.startsWith(archive)) throw new Error('Unexpected network destination.');
  const name = url.slice(archive.length).split('?')[0];
  const data = JSON.parse(await readFile(new URL('../docs/data/'+name,import.meta.url),'utf8'));
  if (name === 'reviews/P-001.json') data.snapshot = '0'.repeat(64); // Outdated catalog page.
  if (name === 'reviews/P-003.json') data.attempts = Array(4).fill(data.attempts[0]);
  return Response.json(data);
};
