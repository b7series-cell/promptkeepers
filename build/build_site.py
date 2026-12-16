#!/usr/bin/env python3
"""Build the Prompt Keepers library pages from data/library.json.

Writes: the home page, the four section pages (sources, prompts, tools, habits),
the Making videos collection (video/), forwarding pages for old addresses
(tutorials/, concepts/, help-mode/, how-it-works/), and puts the same top menu
on every other page (card pages, guide, notes, blog, about).

Card pages (for example tools/ponytail/) are not rebuilt here; only their top
menu and banner size are touched. Run from anywhere:  python3 build/build_site.py
"""
import html, json, os, re, datetime

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, 'data', 'library.json')
TODAY = datetime.date.today().isoformat()

SECTIONS = [
    # id, title, data lists, one-line description
    ('sources', 'Watch and read', ['sources', 'tutorials'],
     'Videos, articles and step-by-step tutorials. Each card has the main points and a link to the original.'),
    ('prompts', 'Prompts', ['prompts'],
     'Prompts you can use today. Select Copy prompt, then paste it into Claude.'),
    ('tools', 'Tools', ['tools'],
     'Skills, plugins, Claude features and free apps. Each card tells you what the tool does and what to watch out for.'),
    ('habits', 'Habits and ideas', ['habits', 'concepts'],
     'Ways of working with Claude that give better results, and the ideas behind how Claude works.'),
]
COLLECTIONS = [
    ('video', 'Making videos', 'video',
     'Everything in the library about making videos with Claude, from every section.'),
]
V_OF = {'sources': 'videos', 'prompts': 'prompts', 'tutorials': 'tutorials',
        'tools': 'tools', 'habits': 'habits', 'concepts': 'concepts'}
KIND_NAME = {'videos': 'Video', 'tutorials': 'Tutorial', 'prompts': 'Prompt', 'tools': 'Tool',
             'habits': 'Habit', 'concepts': 'Idea'}
MENU = [('', 'Library'), ('guide/', 'Guide'), ('blog/', 'Blog'), ('notes/', 'Notes'), ('about/', 'About')]
FONTS = ('<link rel="preconnect" href="https://fonts.googleapis.com">\n'
         '<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n'
         '<link href="https://fonts.googleapis.com/css2?family=Cabin:wght@400;500;600;700&family=Cabin+Condensed:wght@600;700&display=swap" rel="stylesheet">')
THEME_HEAD = ("<script>(function(){var t;try{t=localStorage.getItem('pk-theme')}catch(e){}if(t!=='light'&&t!=='dark')"
              "t=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';document.documentElement.dataset.theme=t})()</script>")
THEME_JS = """<script>
{const bs=document.querySelectorAll('.theme-btn'),de=document.documentElement;
const sync=()=>{const d=de.dataset.theme==='dark';bs.forEach(b=>{b.setAttribute('aria-label',d?'Switch to the light theme':'Switch to the dark theme');b.title=d?'Switch to the light theme':'Switch to the dark theme'})};
bs.forEach(b=>b.addEventListener('click',()=>{const n=de.dataset.theme==='dark'?'light':'dark';de.dataset.theme=n;try{localStorage.setItem('pk-theme',n)}catch(_){}sync()}));
new MutationObserver(sync).observe(de,{attributes:true,attributeFilter:['data-theme']});sync()}
</script>"""
APP_ICON_JS = """<script>
(async()=>{try{if(!(window.claude&&window.claude.use))return;const d=await window.claude.use('desktop');if(!d||!d.app)return;
 const bg='#00463c',fg='#fff',c=document.createElement('canvas');c.width=c.height=256;const x=c.getContext('2d');x.fillStyle=bg;x.fillRect(0,0,256,256);
 x.fillStyle=fg;x.strokeStyle=bg;x.lineWidth=6;x.lineJoin='round';
 x.beginPath();x.moveTo(128,78);x.bezierCurveTo(104,60,70,58,44,66);x.lineTo(44,190);x.bezierCurveTo(70,182,104,184,128,200);x.closePath();x.fill();
 x.beginPath();x.moveTo(128,78);x.bezierCurveTo(152,60,186,58,212,66);x.lineTo(212,190);x.bezierCurveTo(186,182,152,184,128,200);x.closePath();x.fill();
 x.beginPath();x.moveTo(128,80);x.lineTo(128,198);x.stroke();await d.app.dock.setIcon(c.toDataURL('image/png'))}catch(_){}})();
</script>"""
MANIFEST = '<script type="application/json" id="claude-artifacts-manifest">{"permissions": ["full-access"]}</script>'
E = lambda s: html.escape(str(s or ''), quote=True)
TOPBAR_START, TOPBAR_END = '<!-- pk-topbar -->', '<!-- /pk-topbar -->'


def topbar(base, current=''):
    links = ''.join(
        f'<a href="{base}{href}"{" aria-current=page" if href == current else ""}>{label}</a>'
        for href, label in MENU)
    return (f'{TOPBAR_START}<div class="topbar"><div class="container tb">'
            f'<a class="brand" href="{base}"><b>Prompt Keepers</b><span>Claude learning library</span></a>'
            f'<nav class="menu" aria-label="Site">{links}'
            f'<button class="theme-btn tbtheme" type="button" aria-label="Switch to the dark theme"></button></nav>'
            f'</div></div>{TOPBAR_END}')


def secnav(base, counts, current):
    return ('<nav class="secnav" aria-label="Library sections"><div class="container sn">' + ''.join(
        f'<a class="c-{sid}" href="{base}{sid}/"{" aria-current=page" if sid == current else ""}>{E(title)}<b>{counts[sid]}</b></a>'
        for sid, title, _, _ in SECTIONS) + '</div></nav>')


def items_for(lib, lists):
    return [{'v': V_OF[k], 'x': x} for k in lists for x in lib.get(k, [])]


def page_url(f):
    d, n = f.split('/', 1)
    d = 'sources' if d in ('videos', 'articles', 'data') else d
    return d + '/' + n.rsplit('/', 1)[-1].replace('.md', '') + '/'


def json_block(obj):
    return json.dumps(obj, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/')


def head(title, desc, base, canonical):
    return (f'<!DOCTYPE html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n'
            f'<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>{E(title)}</title>\n{THEME_HEAD}\n'
            f'<meta name="description" content="{E(desc)}">\n<link rel="canonical" href="https://promptkeepers.com/{canonical}">\n'
            f'{FONTS}\n<link rel="stylesheet" href="{base}style.css">\n{MANIFEST}\n</head>\n')


def section_page(lib, counts, sid, title, desc, items, current):
    base = '../'
    star = ('<svg class="ico" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 3.4l2.65 5.37 5.93.86-4.29 4.18 '
            '1.01 5.9L12 16.92l-5.3 2.79 1.01-5.9-4.29-4.18 5.93-.86z"/></svg>')
    return (head(f'{title} · Prompt Keepers', desc, base, f'{sid}/') +
            f'<body class="lib2 sec-{sid}">\n{topbar(base)}\n{secnav(base, counts, current)}\n'
            f'<header class="sechead"><div class="container"><h1>{E(title)}</h1><p>{E(desc)}</p></div></header>\n'
            '<div class="container controls2">\n'
            ' <label class="fsel fsearch"><span>Search</span><input id="q" class="search" type="search" placeholder="Search this section…" autocomplete="off"></label>\n'
            ' <label class="fsel"><span>Type</span><select id="fType"></select></label>\n'
            ' <label class="fsel"><span>Topic</span><select id="fTopic"></select></label>\n'
            ' <label class="fsel"><span>Rating</span><select id="fRating"></select></label>\n'
            ' <label class="fsel fsort"><span>Sort</span><select id="sortsel"></select></label>\n'
            f' <div class="fsel fstar"><span aria-hidden="true">&nbsp;</span><button class="staronly" id="staronly" type="button" aria-pressed="false">{star}Starred only</button></div>\n'
            '</div>\n'
            '<main class="container">\n <p class="count2"><span id="count"></span> <button class="clear" id="clear" type="button" hidden>Clear filters</button></p>\n'
            ' <div class="grid" id="grid"></div>\n</main>\n'
            f'<footer class="foot-page"><div class="container"><p>Built from the library on {TODAY}. Each card also has its own page: select Full page.</p></div></footer>\n'
            f'<script id="lib" type="application/json">{json_block({"section": sid, "base": base, "items": items})}</script>\n'
            f'<script src="{base}assets/library.js"></script>\n{THEME_JS}\n{APP_ICON_JS}\n</body>\n</html>\n')


def forward_page(target, title):
    # Keeps old links working: copies the #part and ?query to the new address.
    return (f'<!DOCTYPE html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<title>{E(title)}</title>\n'
            f'<meta name="robots" content="noindex">\n<link rel="canonical" href="https://promptkeepers.com/{target.lstrip("./")}">\n'
            f'<script>location.replace({json.dumps(target)}+(location.search||"")+(location.hash||""))</script>\n'
            f'<meta http-equiv="refresh" content="0; url={E(target)}">\n</head>\n'
            f'<body><p>This page moved. <a href="{E(target)}">Open {E(title)}</a>.</p></body>\n</html>\n')


def home_page(lib, counts, video_count):
    base = ''
    tiles = ''.join(
        f'<a class="tile2 c-{sid}" href="{sid}/"><h2>{E(t)}<b>{counts[sid]}</b></h2><p>{E(d)}</p></a>'
        for sid, t, _, d in SECTIONS)
    recent = []
    for k in ('sources', 'tutorials', 'tools', 'prompts', 'habits', 'concepts'):
        for x in lib.get(k, []):
            if x.get('added'):
                recent.append((x['added'], KIND_NAME[V_OF[k]], x['title'], page_url(x['file'])))
    recent.sort(key=lambda r: r[0], reverse=True)
    rows = ''.join(f'<li><span>{E(kind)}</span><a href="{url}">{E(t)}</a><i>{E(d)}</i></li>'
                   for d, kind, t, url in recent[:8])
    nsrc = counts['sources']
    # Old links to the home page with a #part (from before 2026-12-16) still open the right section.
    fwd = ('<script>(function(){var h=location.hash.slice(1);if(!h)return;'
           'var V={videos:"sources",sources:"sources",tutorials:"sources?type=tutorials",prompts:"prompts",tools:"tools",'
           'habits:"habits",concepts:"habits?type=concepts",video:"video"};var go=function(u){location.replace(u)};'
           'if(V[h])return go(V[h].replace(/(\\?|$)/,"/$1"));var m=h.match(/^card=([^\\/]+)\\//);'
           'if(m){var d=decodeURIComponent(m[1]);d=(d==="videos"||d==="articles"||d==="data"||d==="tutorials")?"sources":d==="concepts"?"habits":d;'
           'return go(d+"/"+location.hash)}if(/^[a-z0-9-]+$/.test(h))go("sources/#topic="+h)})()</script>')
    return (head('Prompt Keepers: a Claude learning library',
                 'Videos, prompts, tools, habits and ideas saved while learning Claude, with what each one taught.', base, '').replace('</head>', fwd + '\n</head>') +
            f'<body class="lib2 home2">\n{topbar(base, "")}\n'
            '<header class="sechead hero2"><div class="container">'
            '<h1>Claude learning library</h1>'
            f'<p>{nsrc} videos, articles and tutorials saved while learning Claude, sorted into the prompts, tools, habits and ideas they taught. '
            'New here? Start with <a href="prompts/">Prompts</a>: copy one and try it in Claude today.</p></div></header>\n'
            f'<main class="container home-main2">\n<div class="tiles2">{tiles}</div>\n'
            '<section class="home-sec2"><h2 class="hs">Collections</h2><div class="tiles2 coll">'
            f'<a class="tile2 c-video" href="video/"><h2>Making videos<b>{video_count}</b></h2><p>Everything about making videos with Claude, from every section.</p></a>'
            '<a class="tile2 c-guide" href="guide/"><h2>Guide</h2><p>How to use this library and where to start with Claude.</p></a>'
            '</div></section>\n'
            f'<section class="home-sec2" aria-labelledby="recentTitle"><h2 class="hs" id="recentTitle">Recently added</h2><ul class="recent">{rows}</ul></section>\n'
            '</main>\n'
            f'<footer class="foot-page"><div class="container"><p>Built from the library on {TODAY}.</p></div></footer>\n'
            f'{THEME_JS}\n{APP_ICON_JS}\n</body>\n</html>\n')


SECTION_OF_DIR = {'sources': ('sources', 'Watch and read'), 'tutorials': ('sources', 'Watch and read'),
                  'prompts': ('prompts', 'Prompts'), 'tools': ('tools', 'Tools'),
                  'habits': ('habits', 'Habits and ideas'), 'concepts': ('habits', 'Habits and ideas')}


def patch_other_page(path, rel_base, current):
    """Put the shared top menu on a page this script does not build."""
    s = open(path, encoding='utf-8').read()
    o = s
    s = re.sub(re.escape(TOPBAR_START) + '.*?' + re.escape(TOPBAR_END) + r'\n*', '', s, flags=re.S)
    s = re.sub(r'(<body[^>]*>)\n*', lambda m: m.group(1) + '\n' + topbar(rel_base, current) + '\n', s, count=1)
    # The menu has the theme button now; drop the old one in the page header.
    s = re.sub(r'(<header class="mast">.*?)<button class="hmb theme-btn"[^>]*>\s*</button>', r'\1', s, count=1, flags=re.S)
    # "Back to the library" is the Library link now.
    s = s.replace('<a class="back" href="../">Back to the library</a>', '')
    if '/cardpage' in path or 'cardpage' in s[:3000]:
        d = os.path.relpath(path, ROOT).split(os.sep)[0]
        if d in SECTION_OF_DIR:
            sid, name = SECTION_OF_DIR[d]
            s = re.sub(r'<a class="back" href="[^"]*">Back to [^<]*</a>',
                       f'<a class="back" href="../../{sid}/">Back to {name}</a>', s, count=1)
        # Drop label tags that repeat the line above the title, and the "untried" status that every card has.
        km = re.search(r'<p class="kicker">([^<]*)</p>', s)
        kicker = km.group(1).strip() if km else None
        def drop(m):
            t = m.group(1).strip()
            return '' if t == 'untried' or t == kicker else m.group(0)
        s = re.sub(r'(?<=<p class="nmeta postmeta">)((?:<span class="tag">[^<]*</span>)+)',
                   lambda m: re.sub(r'<span class="tag">([^<]*)</span>', drop, m.group(1)), s, count=1)
        # Banner becomes a short strip so the text starts on the first screen.
        s = re.sub(r'<svg class="ch" viewBox="0 0 1200 300"(?! preserveAspectRatio)',
                   '<svg class="ch" viewBox="0 0 1200 300" preserveAspectRatio="xMaxYMid slice"', s)
    if s != o:
        open(path, 'w', encoding='utf-8').write(s)
        return True
    return False


def write(rel, text):
    p = os.path.join(ROOT, rel)
    os.makedirs(os.path.dirname(p), exist_ok=True)
    open(p, 'w', encoding='utf-8').write(text)


def main():
    lib = json.load(open(DATA, encoding='utf-8'))
    counts = {sid: sum(len(lib.get(k, [])) for k in lists) for sid, _, lists, _ in SECTIONS}
    for sid, title, lists, desc in SECTIONS:
        write(f'{sid}/index.html', section_page(lib, counts, sid, title, desc, items_for(lib, lists), sid))
    all_lists = [k for _, _, lists, _ in SECTIONS for k in lists]
    video_count = 0
    for cid, title, tag, desc in COLLECTIONS:
        items = [z for z in items_for(lib, all_lists) if tag in (z['x'].get('tags') or [])]
        video_count = len(items)
        write(f'{cid}/index.html', section_page(lib, counts, cid, title, desc, items, ''))
    write('tutorials/index.html', forward_page('../sources/?type=tutorials', 'Watch and read'))
    write('concepts/index.html', forward_page('../habits/?type=concepts', 'Habits and ideas'))
    write('help-mode/index.html', forward_page('../guide/', 'the Guide'))
    write('how-it-works/index.html', forward_page('../guide/', 'the Guide'))
    write('index.html', home_page(lib, counts, video_count))
    patched = 0
    built = {f'{s[0]}/index.html' for s in SECTIONS} | {f'{c[0]}/index.html' for c in COLLECTIONS} | {
        'index.html', 'tutorials/index.html', 'concepts/index.html', 'help-mode/index.html', 'how-it-works/index.html'}
    for dirpath, dirs, files in os.walk(ROOT):
        dirs[:] = [d for d in dirs if not d.startswith('.') and d not in ('assets', 'build', 'data', 'node_modules')]
        for f in files:
            if f != 'index.html':
                continue
            p = os.path.join(dirpath, f)
            rel = os.path.relpath(p, ROOT).replace(os.sep, '/')
            if rel in built:
                continue
            depth = rel.count('/')
            top = rel.split('/')[0]
            current = top + '/' if top in ('guide', 'blog', 'notes', 'about') else ''
            patched += patch_other_page(p, '../' * depth, current)
    print(f'Built {len(built)} pages, updated the menu on {patched} other pages.')


if __name__ == '__main__':
    main()
