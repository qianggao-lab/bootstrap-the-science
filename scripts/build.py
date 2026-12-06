"""Render the catalog, permanent record pages, and current GitHub intake forms."""
import hashlib
import json
import re
import runpy
from html import escape
from pathlib import Path
from string import Template
from urllib.parse import quote, urlencode, urlsplit

BASE = Path(__file__).resolve().parents[1]
SITE = BASE / 'docs'
FORMS = BASE / '.github/ISSUE_TEMPLATE'
REPO = 'https://github.com/qianggao-lab/bootstrap-the-science'
LIVE = 'https://qianggao-lab.github.io/bootstrap-the-science/'
INBOX = 'https://bootstrap-science-submissions.grassyheart8.chatgpt.site'
PROPOSE = REPO + '/issues/new?template=problem.yml'
CONTACT = 'qianggao@mit.edu'
FIELDS = ['Physics', 'Chemistry', 'Mathematics']


def email_draft(subject, body):
    # Mail clients use percent-encoded spaces and CRLF line breaks in mailto bodies.
    query = urlencode({'subject': subject, 'body': body.replace('\n', '\r\n')}, quote_via=quote)
    return escape(f'mailto:{CONTACT}?{query}', quote=True)


def catalog(name):
    return json.loads((SITE / 'data' / f'{name}.json').read_text())


def safe_url(url):
    if urlsplit(url).scheme != 'https' or not urlsplit(url).hostname:
        raise ValueError(f'Expected https URL: {url!r}')
    return escape(url, quote=True)


def validate(problems, records):
    for items, prefix in [(problems, 'P'), (records, 'A')]:
        for key in ['id', 'slug']:
            if len({x[key] for x in items}) != len(items):
                raise ValueError(f'Duplicate {key} in {prefix} catalog')
        for x in items:
            if not re.fullmatch(prefix + r'-\d{3,}', x['id']) or not re.fullmatch(r'[a-z0-9]+(?:-[a-z0-9]+)*', x['slug']):
                raise ValueError(f'Invalid identifier or slug: {x["id"]}')
    by_id = {p['id']:p for p in problems}
    for p in problems:
        if p['field'] not in FIELDS or p['status'] not in ['open', 'solved']:
            raise ValueError(f'Invalid field/state: {p["id"]}')
        if p['status'] == 'solved':
            solution = p['solution']
            if not solution['text'] or not solution['title'] or not solution['credit']:
                raise ValueError(f'Missing resolution: {p["id"]}')
            if not p.get('teaching'):
                for key in ('source_url','review_url'):
                    safe_url(solution[key])
            if 'bibliography' in solution:
                edition = solution['bibliography']
                if not re.fullmatch(r'[0-9a-f]{64}', edition) or not (SITE/'bibliographies'/f'{p["id"]}-{edition}.html').is_file():
                    raise ValueError(f'Missing prior-attempt bibliography for {p["id"]}')
        rubrics = [*p.get('rubric_history', []), p['rubric']]
        if sorted({r['version'] for r in rubrics}) != list(range(1,len(rubrics)+1)) or p['rubric']['version'] != len(rubrics):
            raise ValueError(f'Invalid rubric version history: {p["id"]}')
        for rubric in rubrics:
            points = [score for score,_ in rubric['levels']]
            if points != sorted(set(points)) or points[0] != 0 or points[-1] != 100:
                raise ValueError(f'Invalid milestones: {p["id"]}')
    for a in records:
        p = by_id[a['problem']]
        if 'impact' in a or 'impact_basis' in a:
            if not all(isinstance(a.get(key), str) and a[key].strip() for key in ('impact', 'impact_basis')):
                raise ValueError(f'Provide both the closure value and its basis on {a["id"]}')
        if a['review'] in ('Literature baseline', 'Worked example'):
            if a['review'] == 'Literature baseline' and not a.get('sources'):
                safe_url(a['source_url'])
                safe_url(a['coordinates_url'])
            for label, url in a.get('sources', []):
                safe_url(url)
                if not label.strip():
                    raise ValueError(f'Missing source label on {a["id"]}')
            check = a.get('check_file', 'check_examples.py' if a['review'] == 'Worked example' else '')
            if not re.fullmatch(r'[a-z_]+\.py', check) or not (SITE/'data'/check).is_file():
                raise ValueError(f'Missing reproducibility check on {a["id"]}')
            if 'demo' in a and not re.fullmatch(r'(route-map|scoring|math-demos)\.html#[a-z0-9-]+', a['demo']):
                raise ValueError(f'Invalid demo link on {a["id"]}')
            if 'comparison' in a:
                label, anchor = a['comparison']
                if not label.strip() or not re.fullmatch(r'[a-z0-9-]+', anchor):
                    raise ValueError(f'Invalid scoring comparison on {a["id"]}')
        else:
            if a['review'] != 'Independently checked':
                raise ValueError('Community records must be independently checked')
            for key in ('discussion_url','review_url','evidence_url'):
                safe_url(a[key])
            for key in ('reviewer','prior','significance','credit'):
                if not a[key].strip():
                    raise ValueError(f'Missing {key} on {a["id"]}')
        if a['score'] is not None:
            rubric = next(r for r in [*p.get('rubric_history', []), p['rubric']] if r['version']==a['rubric_version'])
            if a['score'] == 100 or a['score'] not in dict(rubric['levels']) or not a['score_reason'].strip():
                raise ValueError(f'Invalid attempt score: {a["id"]}')


def fragment(name, **fields):
    return Template((BASE / 'templates' / f'{name}.html').read_text()).substitute(fields)


def page(path, title, description, content, current='', submit_href=None):
    root = '../' * (len(Path(path).parts)-1)
    submit_href = submit_href or root + 'contribute.html'
    brand = f'<a class="brand" href="{root}index.html"><img src="{root}assets/mark.png" alt="" width="36" height="36">Bootstrap the Science</a>'
    nav = ''.join(f'<a href="{root}{url}"' + (' aria-current="page"' if current==name else '') + f'>{name}</a>' for name,url in [('Problems','index.html#problems'),('Mission','mission.html'),('Scoring','scoring.html')])
    html = f'''<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>{escape(title)} · Bootstrap the Science</title><meta name="description" content="{escape(description)}">
<meta name="theme-color" content="#f8f9f5"><meta property="og:title" content="{escape(title)} · Bootstrap the Science"><meta property="og:description" content="{escape(description)}"><meta property="og:type" content="website"><meta property="og:image" content="{LIVE}assets/terrain-0.png">
<link rel="icon" href="{root}assets/mark.png"><link rel="stylesheet" href="{root}assets/site.css"><script defer src="{root}assets/site.js"></script></head>
<body><a class="skip" href="#main">Skip to content</a><header><div class="wrap topbar">{brand}<nav aria-label="Main navigation">{nav}<a class="nav-cta" href="{submit_href}" aria-label="Submit a result">Submit<span class="nav-qualifier">&nbsp;a result</span></a></nav></div></header>
<main id="main">{content}</main>
<footer><div class="wrap foot"><div class="foot-identity">{brand}<a href="{root}mission.html#people" class="initiator">Initiated by Qiang Gao</a></div><div><a href="{root}mission.html#people">Contributors</a><a href="{root}data/problems.json">Problems JSON</a><a href="{root}data/attempts.json">Attempts JSON</a><a href="{REPO}">GitHub</a></div></div></footer></body></html>
'''
    target=SITE/path
    target.parent.mkdir(exist_ok=True,parents=True)
    target.write_text(html)


def badge(status):
    title = 'Open' if status=='open' else 'Solved'
    return f'<span class="badge {status}"><i aria-hidden="true"></i>{title}</span>'


def row(p, attempts):
    field=p['field']
    number=len(attempts)
    label=f'{number} attempt' + ('' if number==1 else 's')
    return f'''<a class="problem-row" href="problems/{p['slug']}.html" data-field="{field}" data-status="{p['status']}">
        <img class="field-art" src="assets/{field.lower()}.png" width="58" height="58" alt="">
        <div class="row-copy"><div class="meta">{field} <span>/</span> {escape(p['topic'])}</div>
        <h3>{escape(p['title'])}</h3></div><span class="row-count">{label}</span>{badge(p['status'])}</a>'''


def evidence_links(a, root):
    if a['review'] in ('Literature baseline', 'Worked example'):
        sources = a.get('sources', [])
        check_label = 'Download the Python check'
        if a['review'] == 'Literature baseline' and not sources:
            sources = [('Published analysis', a['source_url']), ('Source coordinates', a['coordinates_url'])]
            check_label = 'Download the interval check'
        links = [f'<a href="{safe_url(url)}">{escape(label)}</a>' for label, url in sources]
        check = a.get('check_file', 'check_examples.py')
        links.append(f'<a href="{root}data/{check}" download>{check_label}</a>')
        if 'demo' in a:
            links.append(f'<a href="{root}{escape(a["demo"])}">See the scored comparison</a>')
        if 'comparison' in a:
            label, anchor = a['comparison']
            links.append(f'<a href="{root}scoring.html#{anchor}">{escape(label)}</a>')
        return ' · '.join(links)
    return ' · '.join(f'<a href="{safe_url(a[key])}">{label}</a>' for key,label in [('evidence_url','Evidence'),('review_url','Independent review'),('discussion_url','Public discussion')])


def rubric_view(rubric):
    steps=''.join(f'<li><strong>{score}</strong><span>{escape(target)}</span></li>' for score,target in rubric['levels'])
    return f'<p class="micro">{escape(rubric["route"])} · version {rubric["version"]}</p><ol class="milestones">{steps}</ol>'


def form_name(p):
    return 'attempt-' + p['id'].lower() + '.yml'


def scored_record(a):
    # Keep the original score field for clients that use the milestone rubric.
    return {
        'id': a['id'], 'title': a['title'],
        'primary_score': {'label': 'Closure value', 'value': a.get('impact'), 'basis': a.get('impact_basis')},
        'solution_progress': {'points_out_of_100': a['score'], 'rubric_version': a.get('rubric_version')},
        **a,
    }


def closure_value(a):
    score = a['primary_score']
    value = escape(score['value'] or 'Not yet quantified')
    basis = f'<dd class="closure-basis">{escape(score["basis"])}</dd>' if score['basis'] else ''
    return (f'<dl class="closure-value"><dt>{escape(score["label"])}</dt>'
            f'<dd class="closure-result">{value}</dd>{basis}</dl>')


def freeze_bibliography(p, attempts):
    """Publish immutable, self-contained bibliographic records shared by all claims on this version."""
    entries = []
    for a in attempts:
        sources = list(a.get('sources', []))
        for key, label in [('source_url', 'Published analysis'), ('coordinates_url', 'Source coordinates'),
                           ('evidence_url', 'Evidence'), ('review_url', 'Independent review')]:
            if a.get(key):
                sources.append((label, a[key]))
        refs = ' · '.join(f'<a href="{safe_url(url)}">{escape(label)}</a>' for label, url in sources)
        entries.append(f'<li id="{a["id"]}"><strong>{escape(a["credit"])}</strong><br>'
                       f'<a href="../records/{a["slug"]}.html">{a["id"]} · {escape(a["title"])}</a>'
                       f'<p>{escape(a["excluded"])}</p>{refs}</li>')
    listing = '<ol>' + ''.join(entries) + '</ol>' if entries else '<p>No attempts were archived in this version.</p>'
    title = f'{p["id"]} · {escape(p["title"])}'
    html = f'''<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Prior-attempt bibliography · {title}</title><link rel="stylesheet" href="../assets/site.css"></head>
<body><main class="wrap reading"><a class="back" href="../problems/{p["slug"]}.html">Problem record</a>
<h1>Prior-attempt bibliography</h1><p class="intro">{title}</p>
<p>This permanent edition covers {len(entries)} archived {'attempt' if len(entries) == 1 else 'attempts'}. Its credits and exclusions are preserved as recorded.</p>{listing}
<p><a href="../authorship.html">Bootstrap the Science authorship and attribution policy</a></p></main></body></html>
'''
    content = html.encode('utf-8')
    version = hashlib.sha256(content).hexdigest()
    destination = SITE / 'bibliographies' / f'{p["id"]}-{version}.html'
    destination.parent.mkdir(exist_ok=True)
    destination.write_bytes(content)
    return version


def problem_page(p, attempts, snapshot, bibliography):
    pid,slug=p['id'],p['slug']
    listing=''.join(f'''<article class="prior-card"><div class="meta">{a['id']} · {escape(a['kind'])} · {escape(a['review'])}</div><h3><a href="../records/{a['slug']}.html">{escape(a['title'])}</a></h3>{closure_value(a)}<p>{escape(a['excluded'])}</p></article>''' for a in attempts)
    if not listing:
        listing='<p class="empty-note">No attempts are archived for this question yet. Start with the cited work and look for overlapping routes in the literature.</p>'
    ref=''
    if 'source' in p:
        label,url=p['source']
        ref=f'<p><a href="{safe_url(url)}">{escape(label)}</a></p>'
    queue=REPO+'/issues?'+urlencode({'q':f'is:issue is:open "{pid}" in:title,body'})
    start=f'''<section id="attempts"><h2>Prior attempts <small>{len(attempts)}</small></h2><p class="micro">{pid} · {escape(p["title"])}</p>{listing}</section>'''
    if p['status']=='open':
        email = email_draft(
            f'Failed result for {pid} — {p["title"]}',
            f'{p["title"]} ({pid})\n{LIVE}problems/{slug}.html\n\n'
            'I reviewed the earlier attempts and pending submissions before starting this route.\n\n'
            'What I tried, my assumptions, and the expected and observed result\n\n'
            'Prior attempts or papers I reviewed, what this newly rules out, and what stays open:\n\n'
            'Evidence and how to repeat the check (attach a file, paste a derivation, or add a link):\n\n'
            'Contributor credit, any AI assistance, and what may be shared publicly:\n'
        )
        start += f'''<section id="start"><h2>Submit a failed result</h2>
        <p>Read the earlier attempts before you start a route. You can also browse <a href="{escape(queue)}">public review discussions</a>. If your check rules out something new, submit it here.</p>
        <div class="review-gate">
          <input id="reviewed" type="checkbox" form="direct-upload" name="reviewed" value="yes" required aria-controls="delivery"><label for="reviewed">I reviewed the earlier attempts for this problem before starting my route.</label>
          <div id="delivery">{fragment('upload',inbox=INBOX,pid=pid,snapshot=snapshot)}
            <details><summary>Other ways to submit</summary><div class="delivery-options"><a href="../connect.html">Connect Codex or Claude</a><a href="{REPO}/issues/new?template={form_name(p)}">Open the public GitHub form</a><a href="{email}">Draft an email to Qiang Gao</a></div></details>
          </div></div><p id="upload-receipt" role="status" tabindex="-1" hidden></p>
        </section>'''
        start += fragment('claim', inbox=INBOX, pid=pid, snapshot=snapshot, count=len(attempts),
                          attempt_word='attempt' if len(attempts)==1 else 'attempts',
                          bibliography=f'../bibliographies/{pid}-{bibliography}.html')
    else:
        s=p['solution']
        paras=''.join('<p>'+escape(t)+'</p>' for t in s['text'])
        links=''.join(f'<p><a href="{safe_url(s[k])}">{label}</a></p>' for k,label in [('source_url','Solution source'),('review_url','Independent verification')] if k in s)
        if 'bibliography' in s:
            links+=f'<p><a href="../bibliographies/{pid}-{s["bibliography"]}.html">Prior attempts cited when the claim was filed</a></p>'
        start=f'''<section id="solution"><div class="eyebrow">Resolution</div><h2>{escape(s['title'])}</h2>{paras}<p class="micro">{escape(s['credit'])}</p>{links}<p>This problem is closed to new attempts. Its research history remains available below.</p></section>'''+start
    historic=''.join('<details><summary>Earlier rubric · version '+str(r['version'])+'</summary>'+rubric_view(r)+'</details>' for r in p.get('rubric_history',[]))
    context=' · Teaching problem' if p.get('teaching') else ''
    claim_link='<p><a href="#claim">Report a solution</a></p>' if p['status']=='open' else ''
    c=f'''<div class="wrap inner"><a class="back" href="../index.html#problems">Problem archive</a><div class="detail-grid"><div class="reading detail"><div class="eyebrow"><span class="rule"></span>{p['field']} / {pid}{context}</div><h1>{escape(p['title'])}</h1><p class="intro">{escape(p['summary'])}</p>{claim_link}<section><h2>The question</h2><p>{escape(p['statement'])}</p>{ref}</section>{start}</div>
    <aside><div class="sidebox" id="milestones"><div class="sidehead">{badge(p['status'])}<span class="mono">{pid}</span></div><h2>Milestones toward a solution</h2>{rubric_view(p['rubric'])}{historic}<a class="textlink small" href="../scoring.html">How scoring works</a></div></aside></div></div>'''
    page('problems/'+slug+'.html',p['title'],p['summary'],c,submit_href='#attempts' if p['status']=='open' else None)


def attempt_page(a,p):
    score='Unscored' if a['score'] is None else f'{a["score"]}/100'
    sections=''.join(f'<section><h2>{label}</h2><p>{escape(a[key])}</p></section>' for key,label in [('route','Route'),('assumptions','Assumptions'),('check','Expected check'),('observation','Observed result'),('excluded','What this rules out'),('remaining','What stays open'),('prior','Prior work and novelty')])
    if 'significance' in a:
        sections+='<section><h2>Why this changes the next step</h2><p>'+escape(a['significance'])+'</p></section>'
    problem_url='../problems/'+p['slug']+'.html'
    version=' · rubric v'+str(a['rubric_version']) if a['score'] is not None else ''
    attribution=escape(a['credit']) + (' · Checked by '+escape(a['reviewer']) if 'reviewer' in a else '')
    c=f'''<article class="wrap reading record"><a class="back" href="{problem_url}">{escape(p['title'])}</a>
    <div class="eyebrow"><span class="rule"></span>{a['id']} / {escape(a['review'])} / {escape(a['kind'])}</div>
    <h1>{escape(a['title'])}</h1>{closure_value(a)}{sections}
    <section><h2>Evidence and attribution</h2><p>{attribution}</p><p>{evidence_links(a,'../')}</p></section>
    <details class="solution-progress"><summary>Progress toward solving the full problem</summary><p><strong>{score}</strong>{version}. {escape(a['score_reason'])}</p><a href="{problem_url}#milestones">Read the solution milestones</a></details></article>'''
    page('records/'+a['slug']+'.html',a['title'],a['excluded'],c,submit_href=problem_url+'#attempts' if p['status']=='open' else None)


def write_form(p,attempts):
    fields = [
        ('check', 'What did you try, and where did it fail?',
         'State the route and assumptions. Give the expected result and what you observed, including a tolerance or search limit if relevant.'),
        ('novelty', 'What does your check newly rule out?',
         'Name the closest archived attempt, pending submission, or paper. Explain what your check adds, why it matters, and what stays open.'),
        ('evidence', 'How can someone verify it?',
         'Paste a derivation, attach a note, plot, or data file, or link to code. Include the steps needed to reproduce the result.'),
    ]
    prior=', '.join(a['id'] for a in attempts) or 'no archived records'
    intro = (f'Add a short title after the problem ID. Read the [prior attempts]({LIVE}problems/{p["slug"]}.html#attempts) '
             f'before starting (current catalog: {prior}). Answer the three questions below, then select **Create** to send your result for public review.')
    obj={'name':f'Attempt on {p["id"]}', 'description':p['title'],'title':f'[Attempt {p["id"]}] ','body':[
        {'type':'markdown','attributes':{'value':intro}},
        {'type':'dropdown','id':'problem','attributes':{'label':'Problem ID','options':[p['id']],'default':0},'validations':{'required':True}},
        {'type':'checkboxes','id':'reviewed','attributes':{'label':'Prior-attempt review','options':[{'label':'I reviewed the archived attempts and pending submissions before starting this route.','required':True}]}}]}
    for key,label,helptext in fields:
        obj['body'].append({'type':'textarea','id':key,'attributes':{'label':label,'description':helptext},'validations':{'required':True}})
    obj['body'].append({'type':'textarea','id':'credit','attributes':{
        'label':'Credit and other notes',
        'description':'Your GitHub handle identifies you. Add any co-contributors, preferred names, AI assistance, or a suggested rubric milestone here.'}})
    # JSON flow syntax is valid YAML and keeps the generator dependency-free.
    (FORMS/form_name(p)).write_text(json.dumps(obj,indent=2,ensure_ascii=False)+'\n')


def physics_route_map(scoring, attempts):
    routes = scoring['route_scores']()
    number, points = scoring['number'], scoring['points']
    cards = []
    for route in routes:
        rows = ''.join(f'<tr><th scope="row">{escape(s.label)}</th>'
                       f'<td>{number(s.before - s.after)} / {number(route.domain)}</td>'
                       f'<td>{points(s.points(route.domain))}</td></tr>' for s in route.steps)
        sources = ' · '.join(f'<a href="{escape(url, quote=True)}">{escape(label)}</a>'
                             for label, url in route.sources)
        for a in attempts:
            if a.get('demo') == f'route-map.html#{route.slug}':
                sources += f' · <a href="records/{a["slug"]}.html">Archive record {a["id"]}</a>'
        cards.append(f'''<section class="route-case" id="{route.slug}" aria-labelledby="{route.slug}-title">
          <h2 id="{route.slug}-title">{escape(route.title)}</h2>
          <p>{escape(route.scope)}</p>
          <div class="route-tree"><div class="route-trunk"><div><h3>Prior evidence</h3><p>{escape(route.prior)}</p></div>
          <div><h3>Required check</h3><p>{escape(route.check)}</p></div></div>
          <div class="route-branches"><div class="route-closed"><h3><span aria-hidden="true">×</span> Closed under this check</h3><p>{escape(route.closed)}</p></div>
          <div class="route-survives"><h3><span aria-hidden="true">→</span> {escape(route.survivor_label)}</h3><p>{escape(route.survives)}</p></div></div></div>
          <table class="route-scores"><caption>Exclusion points · {escape(route.unit)}</caption>
          <thead><tr><th scope="col">Archive step</th><th scope="col">New / original</th><th scope="col">Score / 100</th></tr></thead><tbody>{rows}</tbody></table>
          <p>{escape(route.note)}</p><p class="route-sources">{sources}</p></section>''')
    links = ''.join(f'<a href="#{route.slug}">{escape(route.title)}</a>' for route in routes)
    page('route-map.html', 'Which research routes are closed?',
         'Inspect the check, newly excluded routes, surviving alternatives, and numerical scores for five physics examples.',
         fragment('route-map', links=links, routes=''.join(cards)))


def main():
    problems,attempts=catalog('problems'),catalog('attempts')
    validate(problems,attempts)
    attempts = [scored_record(a) for a in attempts]
    by_id={p['id']:p for p in problems}
    current_forms=set()
    intake={}
    review_dir=SITE/'data'/'reviews'
    review_dir.mkdir(exist_ok=True)
    rows=[]
    for p in problems:
        related=[a for a in attempts if a['problem']==p['id']]
        review={'problem':p,'attempts':related}
        reviewed=json.dumps(review,sort_keys=True,ensure_ascii=False,separators=(',',':'))
        snapshot=hashlib.sha256(reviewed.encode()).hexdigest()
        (review_dir/f'{p["id"]}.json').write_text(json.dumps({**review,'snapshot':snapshot},ensure_ascii=False,indent=2)+'\n')
        bibliography=freeze_bibliography(p,related)
        intake[p['id']]={'status':p['status'],'snapshot':snapshot,'slug':p['slug'],
                         'title':p['title'],'bibliography':bibliography,'attemptCount':len(related)}
        rows.append(row(p,related))
        problem_page(p,related,snapshot,bibliography)
        if p['status']=='open':
            write_form(p,related)
            current_forms.add(form_name(p))
    (SITE/'data/intake.json').write_text(json.dumps(intake,indent=2)+'\n')
    # Installed MCP connectors read the inbox address here before each submission.
    (SITE/'data/connector.json').write_text(json.dumps({'submit':INBOX+'/submit'},indent=2)+'\n')
    for file in FORMS.glob('attempt-p-*.yml'):
        if file.name not in current_forms:
            file.unlink()
    for a in attempts:
        attempt_page(a,by_id[a['problem']])
    buttons=''
    for state,label in [('open','Open'),('solved','Solved'),('all','All')]:
        n=sum(1 for p in problems if state=='all' or p['status']==state)
        pressed=str(state=='open').lower()
        buttons+=f'<button type="button" data-filter="{state}" aria-pressed="{pressed}">{label} <span>{n}</span></button>'
    page('index.html','The open research archive','An open archive of failed research attempts in physics, chemistry, and mathematics.',fragment('home',status_buttons=buttons,rows=''.join(rows)),'Problems')
    open_links=''.join(f'<a href="problems/{p["slug"]}.html#attempts"><span class="meta">{p["field"]}</span>{escape(p["title"])}</a>' for p in problems if p['status']=='open')
    page('authorship.html','Authorship and attribution','Who receives credit for a solution and how to cite earlier attempts.',
         fragment('authorship', claim_links=open_links.replace('#attempts"', '#claim"') or '<p>All current problems are solved.</p>'))
    proposal_email = email_draft('New problem proposal for Bootstrap the Science',
        'Question and discipline:\n\nClosest archived problem or paper:\n\nWhat would count as a solution:\n\n'
        'Optional failed result, new exclusion, and evidence:\n\nCredit and what may be shared publicly:\n')
    page('contribute.html','Submit a failed result','Choose an open problem, review earlier attempts, and upload a reproducible failed result.',
         fragment('contribute',open_links=open_links or '<p>All current problems are solved. You can propose a new question below.</p>',
                  proposal=escape(PROPOSE),proposal_email=proposal_email),submit_href='#choose')
    credits = [
        f'<li><a href="records/{a["slug"]}.html">{escape(a["title"])}</a> · '
        f'{escape(a["credit"])} · Independent review by {escape(a["reviewer"])}.</li>'
        for a in attempts if a['review'] == 'Independently checked'
    ]
    community_credits = '<ul>'+''.join(credits)+'</ul>' if credits else ''
    page('connect.html','Connect Codex or Claude','Download the MCP server to review earlier attempts and submit a failed result from your assistant.',fragment('connect'))
    page('mission.html','Mission','The mission, initiator, and contributors of Bootstrap the Science.',fragment('mission',community_credits=community_credits),'Mission')
    scoring = runpy.run_path(str(SITE / 'data' / 'score_routes.py'))
    ai_rows = []
    for order in ((32, 32, 64), (32, 64, 32)):
        coverage, mean = scoring['agent_coverage'](order)
        steps = ' → '.join(map(str, order))
        levels = ' → '.join(f'{percent:g}%' for percent in coverage)
        ai_rows.append(f'<tr><th scope="row">{steps}</th><td>{levels}</td><td>{mean:.2f}</td></tr>')
    old_upper, new_upper = scoring['eros_bounds']()
    decision_rows = []
    for required in (.05, .20, .50):
        before, after = scoring['route_shortfall'](required, old_upper, new_upper)
        status = 'Already excluded' if before > 0 else 'Newly excluded' if after > 0 else 'Still viable'
        decision_rows.append(f'<tr><th scope="row">At least {required:.0%}</th><td>{100*before:.2f}</td>'
                             f'<td>{100*after:.2f}</td><td>{status}</td></tr>')
    _, main_shortfall = scoring['route_shortfall'](.20, old_upper, new_upper)
    eros_bits, candidate_max = scoring['halo_evidence_bits'](.05, .20)
    page('scoring.html','Scoring and review','How reviewers score a newly closed route, its scientific consequences, and its effect on research decisions.',
         fragment('scoring', ai_rows=''.join(ai_rows), decision_rows=''.join(decision_rows),
                  eros_bits=f'{eros_bits:.2f}', eros_factor=f'{2**eros_bits:.1f}',
                  candidate_bits=f'{candidate_max:g}', candidate_factor=f'{2**candidate_max:g}',
                  old_limit=f'{100*old_upper:.2f}', new_limit=f'{100*new_upper:.2f}',
                  main_shortfall=f'{100*main_shortfall:.2f}'),'Scoring')
    kagome = runpy.run_path(str(SITE / 'data' / 'check_kagome.py'))
    _, energies, control = kagome['benchmark']()
    demos = fragment('physics-demos', pairing_energies=' '.join(str(float(e)) for e in energies),
                     control_energy=str(float(control)))
    page('physics-demos.html','What a failed attempt can rule out','Test a quantum magnet against an energy target and replay quantitative checks on neutrinos, dark matter, and the Yang–Mills mass gap.',demos)
    page('math-demos.html','What a failed mathematical route rules out',
         'Compare exact route closures for Collatz descent, colouring the plane, and the Ramsey number R(5,5).',
         fragment('math-demos'))
    physics_route_map(scoring, attempts)


if __name__=='__main__':
    main()
