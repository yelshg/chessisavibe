# Builds the support pages from articles.txt:  python design/help/build.py
#   help/index.html (search, topics, common questions), help/<name>.html (one page per article),
#   help/articles.js (what the search and the help chat read), and the help lines in sitemap.xml.
# The top and bottom of every page are taken from terms.html, so run this again after raising a version number there.
# It stops when a link leads nowhere or when a **bold name** is nowhere on the site.
import re, os, json, html, glob, sys, unicodedata
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); V = '10'   # raise V when help.js, help.css or an article changes
rd = lambda f: open(os.path.join(R, f), encoding='utf-8-sig').read().replace('\r\n', '\n'); bad = []
GROUPS = [('start', 'Getting started', 'Your account, and your first game'), ('play', 'Playing', 'Games, clocks and ratings'), ('tournaments', 'Tournaments', 'Arenas, Swiss, club battles and knockouts'),
  ('clubs', 'Clubs', 'Join one, or run your own'), ('learn', 'Learning and analysis', 'Puzzles, courses and Game Review'), ('members', 'Friends and messages', 'Meeting other members'),
  ('settings', 'Settings and privacy', 'Your board, your profile, your data'), ('fairplay', 'Fair play', 'The rules, and what we do about cheating'), ('technical', 'App and technical help', 'Installing, sound and problems')]
IC = {'start': '<path d="M5 20.500V4M5 4.500h11.500l-2.500 4 2.500 4H5"/>', 'play': '<path d="M9 20h8M10 20l.8-5.500h4.400L16 20M9.500 14.500h7"/><path d="M11 14.500 9.600 10a3.400 3.400 0 1 1 6.800 0L15 14.500"/>',
  'tournaments': '<path d="M7.500 4h9v5.500a4.500 4.500 0 0 1-9 0zM7.500 5.500H4c0 3.200 1.300 5 3.800 5.300M16.500 5.500H20c0 3.200-1.300 5-3.800 5.300M12 14v3.500M8.500 20h7"/>',
  'clubs': '<circle cx="9" cy="8.500" r="3.200"/><path d="M3 19.500c0-3.500 2.600-5.700 6-5.700s6 2.200 6 5.700M15.500 5.600a3 3 0 0 1 0 5.800M17.500 14.200c2.200.7 3.500 2.600 3.500 5.300"/>',
  'learn': '<path d="M3.500 6.500c2.800-1 5.600-.8 8.500 1v12c-2.900-1.800-5.700-2-8.500-1zM20.500 6.500c-2.800-1-5.600-.8-8.500 1v12c2.900-1.800 5.700-2 8.500-1z"/>', 'members': '<path d="M4 5h16v11H10.500L6 20v-4H4zM8 9.500h8M8 12.500h5"/>',
  'settings': '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2.200"/><circle cx="9" cy="17" r="2.200"/>', 'fairplay': '<path d="M12 3.500 19 6v5.500c0 4.300-2.800 7.300-7 9-4.200-1.700-7-4.700-7-9V6zM9 12l2.200 2.200L15.200 10"/>',
  'technical': '<rect x="7" y="3.500" width="10" height="17" rx="2"/><path d="M11 17.500h2"/>', 'next': '<path d="m9 5.500 6.500 6.500L9 18.500"/>', 'find': '<circle cx="10.500" cy="10.500" r="6"/><path d="m15 15 5 5"/>'}
icon = lambda k: f'<svg class="cv-ic" viewBox="0 0 24 24" aria-hidden="true">{IC[k]}</svg>'
esc = lambda s: html.escape(s, quote=True)

# ---------- Reading ----------
A = []
for part in re.split(r'(?m)^=== ', rd('design/help/articles.txt'))[1:]:
    head, *rest = part.strip().split('\n'); h = [x.strip() for x in head.split('|')]
    if len(h) < 2 or h[1] not in dict((g[0], 1) for g in GROUPS): continue   # the explanation at the top
    a = dict(s=h[0], g=h[1], f=len(h) > 2 and h[2] == 'F', body=[])
    for l in rest:
        m = re.match(r'([TSKR]): (.*)', l)
        if m and m[1] not in a: a[m[1]] = m[2].strip()
        elif l.strip(): a['body'].append(l.strip())
    A.append(a)
BY = {a['s']: a for a in A}
if len(BY) != len(A): bad.append('two articles with the same name')

# ---------- Checking ----------
site = ''
for f in glob.glob(os.path.join(R, '*.html')) + glob.glob(os.path.join(R, '*.js')):
    if not os.path.basename(f).startswith('help'): site += open(f, encoding='utf-8-sig').read()
flat = lambda t: re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', t)).replace('\\', '')).lower()
SITE = flat(site) + ' ' + re.sub(r'\s+', ' ', html.unescape(site).replace('\\', '')).lower()
def link(u, s):
    if u.startswith('help/'):
        if u[5:] and u[5:] not in BY: bad.append(f'{s}: no article {u}')
    elif not u.startswith(('https:', 'mailto:')) and not os.path.isfile(os.path.join(R, u.split('#')[0].split('?')[0] + '.html')): bad.append(f'{s}: no page {u}')
    if '#' in u and u.startswith('profile#') and u.split('#')[1] not in ('board', 'appearance', 'gameplay', 'profile', 'account'): bad.append(f'{s}: {u}')
def inline(t, s):
    for b in re.findall(r'\*\*(.+?)\*\*', t):
        if b.lower() not in SITE: bad.append(f'{s}: "{b}" is nowhere on the site')
    t = esc(t).replace('&#x27;', "'").replace('&quot;', '"')
    t = re.sub(r'\*\*(.+?)\*\*', r'<b>\1</b>', t)
    def a(m): link(m[2], s); return f'<a href="{m[2]}">{m[1]}</a>'
    t = re.sub(r'\[([^\]]+)\]\(([^)]+)\)', a, t)
    return re.sub(r'(?<![\w@/:.])support@chessisavibe\.com', '<a href="mailto:support@chessisavibe.com">support@chessisavibe.com</a>', t)
plain = lambda t: re.sub(r'\[([^\]]+)\]\([^)]+\)', r'\1', t.replace('**', ''))
def body(a):
    out, kind = [], None
    for l in a['body'] + ['']:
        m = re.match(r'(- |\d+\. )(.*)', l); k = None if not m else 'ul' if m[1] == '- ' else 'ol'
        if kind and k != kind: out.append(f'</{kind}>')
        if k and k != kind: out.append(f'<{k}>')
        kind = k
        if m: out.append(f'<li><span>{inline(m[2], a["s"])}</span></li>')
        elif l.startswith('# '): out.append(f'<h2>{inline(l[2:], a["s"])}</h2>')
        elif l: out.append(f'<p>{inline(l, a["s"])}</p>')
    return '\n'.join(out)
for a in A:
    for k in 'TSKR':
        if k not in a: bad.append(f'{a["s"]}: {k} is missing')
    a['R'] = [x.strip() for x in a.get('R', '').split(',') if x.strip()]
    for r in a['R']:
        if r not in BY or r == a['s']: bad.append(f'{a["s"]}: related {r}')
    if len(a.get('S', '')) > 260: bad.append(f'{a["s"]}: the answer is long ({len(a["S"])})')
    a['html'] = body(a)

# ---------- Pages ----------
F = rd('terms.html'); HEAD = F[:F.index('<main')]; FOOT = F[F.index('<footer'):]
HEAD = re.sub(r'(?s)<style>(?!@view-transition|\s*@media[^<]*view-transition).*?</style>\n?', '', HEAD)
OLD_T = re.search(r'<title>(.*?)</title>', HEAD)[1]; OLD_D = re.search(r'name="description" content="(.*?)"', HEAD)[1]
FOOT = re.sub(r'(?s)(getElementById\(.yr.\)\.textContent = new Date\(\)\.getFullYear\(\);).*?</script>', r'\1\n</script>', FOOT, count=1) if FOOT.count('<script>') else FOOT
def page(path, title, desc, main):
    h = HEAD.replace(OLD_T, esc(title)).replace(OLD_D, esc(desc)).replace('https://chessisavibe.com/terms', 'https://chessisavibe.com/help/' + path)
    if 'chessisavibe.com/terms' in h or 'Terms' in h: bad.append('the head still names the terms page')
    h = h.replace('</head>', f'<link rel="stylesheet" href="help.css?v={V}">\n</head>')
    f = FOOT.replace('</body>', f'<script src="help/articles.js?v={V}"></script>\n<script src="help.js?v={V}"></script>\n</body>')
    return h + main + '\n\n' + f
SEARCH = lambda big: f'''<form class="hc-find{' big' if big else ''}" action="help/" role="search"><label class="cv-hide" for="hq">Search the help articles</label>{icon('find')}<input id="hq" name="q" type="search" placeholder="{'Type a question or a word' if big else 'Search help'}" autocomplete="off" maxlength="200" enterkeyhint="search"><button class="cv-btn main">Search</button></form>'''
STUCK = '''<section class="hc-stuck"><div><h2 class="cv-h3">Still stuck?</h2><p class="cv-sub">Ask Caissa, our help assistant, or write to a person.</p></div>
  <div class="hc-acts"><button type="button" class="cv-btn main" data-help-ask>Ask Caissa</button><a class="cv-btn" href="mailto:support@chessisavibe.com">Write to us</a></div></section>'''
row = lambda a: f'<li><a href="help/{a["s"]}">{esc(a["T"])}</a></li>'
out = {}
for a in A:
    name = dict((g[0], g[1]) for g in GROUPS)[a['g']]
    out[f'help/{a["s"]}.html'] = page(a['s'], f'{a["T"]} — Chess Is A Vibe help', a['S'], f'''<main class="cv hc hc-art">
<nav class="hc-path" aria-label="Where you are"><a href="help/">Help and support</a>{icon('next')}<a href="help/#{a['g']}">{esc(name)}</a></nav>
<article>
<h1 class="cv-h2">{esc(a['T'])}</h1>
<p class="hc-short">{esc(a['S'])}</p>
<div class="hc-text">
{a['html']}
</div>
</article>
<aside><h2 class="cv-h4">Related articles</h2><ul class="hc-list">{''.join(row(BY[r]) for r in a['R'] if r in BY)}</ul>{SEARCH(False)}</aside>
{STUCK}
</main>''')
cards = ''.join(f'<li><a href="help/#{g}">{icon(g)}<b>{esc(n)}</b><span>{esc(d)}</span><small>{sum(a["g"] == g for a in A)} articles</small></a></li>' for g, n, d in GROUPS)
faq = ''.join(f'<details><summary>{esc(BY[s]["T"])}</summary><p>{esc(BY[s]["S"])}</p><a class="cv-link" href="help/{s}">Read the article</a></details>' for s in ('first-game', 'play-the-computer', 'how-ratings-work', 'tools-paused', 'install-the-app', 'log-in-problems') if BY[s]['f'])
lists = ''.join(f'<section id="{g}"><h3 class="cv-h4">{icon(g)}{esc(n)}</h3><ul class="hc-list">{"".join(row(a) for a in A if a["g"] == g)}</ul></section>' for g, n, d in GROUPS)
out['help/index.html'] = page('', 'Help and support — Chess Is A Vibe', 'Answers about your account, games, tournaments, clubs, learning, settings and fair play at Chess Is A Vibe.', f'''<main class="cv hc hc-home">
<header class="hc-top" data-cv="study"><h1 class="cv-h2">How can we help?</h1><p class="cv-lead">Search the articles, or ask Caissa, our help assistant.</p>{SEARCH(True)}</header>
<section id="found" class="hc-sec" aria-live="polite" hidden></section>
<div id="all">
<section class="hc-sec"><h2 class="cv-hide">Topics</h2><ul class="hc-cards">{cards}</ul></section>
<section class="hc-sec hc-two"><div><h2 class="cv-h3">Common questions</h2></div><div class="hc-faq">{faq}</div></section>
<section class="hc-sec"><h2 class="cv-h3">All articles</h2><div class="hc-all">{lists}</div></section>
</div>
{STUCK}
</main>''')
data = [dict(s=a['s'], g=a['g'], t=a['T'], a=a['S'], k=a['K'], f=int(a['f']), r=a['R'], x=plain(' '.join(re.sub(r'^(# |- |\d+\. )', '', l) for l in a['body']))) for a in A]
out['help/articles.js'] = '// Made by design/help/build.py from articles.txt. Change it there, not here.\nwindow.HELP = ' + json.dumps(dict(groups=[dict(k=g, n=n) for g, n, d in GROUPS], list=data), ensure_ascii=False, separators=(',', ':')).replace('},{', '},\n{') + ';\n'
# The same articles as plain text, for the AI answers (supabase/functions/help-chat). Not used while those are off
out['supabase/functions/help-chat/articles.ts'] = '// Made by design/help/build.py from articles.txt. Change it there, not here.\nexport const SLUGS = ' + json.dumps([a['s'] for a in A]) + ';\nexport const ARTICLES = ' + json.dumps('\n\n'.join(f'<article id="{a["s"]}" title="{a["T"]}">\n{a["S"]}\n' + '\n'.join(plain(l) for l in a['body']) + '\n</article>' for a in A), ensure_ascii=False) + ';\n'
sm = rd('sitemap.xml'); sm = re.sub(r'  <url><loc>https://chessisavibe\.com/help/.*?</url>\n', '', sm)
out['sitemap.xml'] = sm.replace('</urlset>', ''.join(f'  <url><loc>https://chessisavibe.com/help/{s}</loc><priority>{p}</priority></url>\n' for s, p in [('', '0.6')] + [(a['s'], '0.4') for a in A]) + '</urlset>')

if bad: print('\n'.join(bad)); print(f'STOPPED: {len(bad)} things to put right. Nothing was written.'); sys.exit(1)
os.makedirs(os.path.join(R, 'help'), exist_ok=True); os.makedirs(os.path.join(R, 'supabase/functions/help-chat'), exist_ok=True)
for f in glob.glob(os.path.join(R, 'help', '*.html')):
    if 'help/' + os.path.basename(f) not in out: print('No longer an article:', f)
for f, t in out.items(): open(os.path.join(R, f), 'w', encoding='utf-8', newline='\n').write(t)
print(f'{len(A)} articles, {len(out)} files, {len(out["help/articles.js"]) // 1024} KB for search and chat, {len(out["supabase/functions/help-chat/articles.ts"]) // 1024} KB for the AI')