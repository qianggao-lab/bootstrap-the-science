"""Check that catalog updates preserve permanent records, scopes and rubric history."""
import json
import subprocess
import sys
from pathlib import Path

DATA = 'docs/data/'


def catalogs(ref, name):
    path = DATA + name + '.json'
    current = json.loads(Path(path).read_text())
    old = json.loads(subprocess.check_output(['git', 'show', f'{ref}:{path}']))
    return ({x['id']:x for x in old}, {x['id']:x for x in current})


def check(ref):
    changed = subprocess.check_output(['git','diff','--name-only','--no-renames','--diff-filter=MDT',ref,'--','docs/bibliographies/'],text=True)
    if changed.strip():
        raise ValueError(f'Preserve published bibliographies at their original URLs:\n{changed}')
    previous, current = catalogs(ref, 'problems')
    before, after = catalogs(ref, 'attempts')
    for old, new in [(previous,current),(before,after)]:
        for key, item in old.items():
            if key not in new or new[key]['slug'] != item['slug']:
                raise ValueError(f'Preserve the permanent record and URL for {key}')
    for key, p in previous.items():
        new=current[key]
        rubrics={r['version']:r for r in [*new.get('rubric_history',[]),new['rubric']]}
        for r in [*p.get('rubric_history',[]),p['rubric']]:
            if rubrics.get(r['version'])!=r:
                raise ValueError(f'Preserve rubric version {r["version"]} on {key}')
    for key, a in after.items():
        pid=a['problem']
        if key in before:
            if pid!=before[key]['problem']:
                raise ValueError(f'Preserve the original problem for {key}')
        elif current[pid]['status']=='solved' or previous.get(pid,{}).get('status')=='solved':
            raise ValueError(f'{pid} is closed to new attempts')


if __name__=='__main__':
    check(sys.argv[1])
