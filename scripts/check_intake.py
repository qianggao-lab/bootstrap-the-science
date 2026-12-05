"""Close stale new-attempt forms for a solved problem. Leave its archive intact."""
import json
import os
import re
from pathlib import Path
from urllib.request import Request, urlopen


def target_problem(issue):
    title = re.match(r'^\[Attempt (P-\d+)\]', issue['title'])
    body = issue.get('body') or ''
    form = re.search(r'^### Problem ID\s*\n\s*(P-\d+)\s*$', body, flags=re.MULTILINE)
    if form and re.search(r'^### Prior-attempt review\s*$', body, flags=re.MULTILINE):
        return form.group(1)
    return title.group(1) if title else None


def main():
    event = json.loads(Path(os.environ['GITHUB_EVENT_PATH']).read_text())
    issue = event['issue']
    pid = target_problem(issue)
    problems = json.loads(Path('docs/data/problems.json').read_text())
    closed = any(p['id']==pid and p['status']=='solved' for p in problems)
    if not closed:
        return
    # Read the default-branch catalog, never code or links from a contributor.
    endpoint = f"https://api.github.com/repos/{os.environ['GITHUB_REPOSITORY']}/issues/{int(issue['number'])}"
    req = Request(endpoint, method='PATCH', data=b'{"state":"closed","state_reason":"not_planned"}',
                  headers={'Authorization':'Bearer '+os.environ['GITHUB_TOKEN'], 'Content-Type':'application/json',
                           'Accept':'application/vnd.github+json','User-Agent':'bootstrap-the-science'})
    with urlopen(req, timeout=20) as response:
        if json.load(response)['state'] != 'closed':
            raise RuntimeError('GitHub did not confirm closure')
    print(f"Closed intake for solved problem {pid}.")


if __name__ == '__main__':
    main()
