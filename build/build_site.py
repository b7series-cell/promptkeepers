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
# Everyday search words and the tags they stand for ("animate" finds cards tagged animation or motion).
TERMS = json.load(open(os.path.join(ROOT, 'data', 'search-terms.json'), encoding='utf-8'))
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
ACT_START, ACT_END = '<!-- pk-card-actions -->', '<!-- /pk-card-actions -->'
JS_START, JS_END = '<!-- pk-card-js -->', '<!-- /pk-card-js -->'
STAR_SVG = ('<svg class="ico" viewBox="0 0 24 24" aria-hidden="true" focusable="false">'
            '<path d="M12 3.4l2.65 5.37 5.93.86-4.29 4.18 1.01 5.9L12 16.92l-5.3 2.79 1.01-5.9-4.29-4.18 5.93-.86z"/></svg>')
SHARE_SVG = ('<svg class="ico" viewBox="0 0 24 24" aria-hidden="true" focusable="false">'
             '<path d="M12 14.5V3M7.8 7.2L12 3l4.2 4.2M8.5 10.5H6v10h12v-10h-2.5"/></svg>')


def plain_text(s):
    s = re.sub(r'\[([^\]]+)\]\([^)]*\)', r'\1', str(s or ''))
    s = re.sub(r'\*\*|`', '', s)
    s = re.sub(r'^\s*\[\d+:\d{2}\]\s*', '', s)
    return re.sub(r'\s+', ' ', s).strip()


def clip_text(s, limit=160):
    s = plain_text(s)
    if len(s) <= limit:
        return s
    cut = s[:limit]
    sp = cut.rfind(' ')
    if sp > 60:
        cut = cut[:sp]
    return cut.rstrip(' ,.;:(-') + '…'


def card_desc(item):
    v, x = item['v'], item['x']
    secs = x.get('sections') or {}
    if v == 'prompts':
        raw = x.get('use') or x.get('text') or ''
    elif v == 'videos':
        kt = secs.get('key takeaways') or {}
        raw = (kt.get('items') or [''])[0] or kt.get('prose') or ''
    elif v == 'tutorials':
        wy = secs.get("what you'll make") or {}
        raw = wy.get('prose') or ((secs.get('steps') or {}).get('items') or [''])[0] or ''
    else:
        wi = secs.get('what it is') or {}
        ym = secs.get('why it matters') or {}
        raw = wi.get('prose') or ym.get('prose') or ''
    return clip_text(raw, 160)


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
    return (head(f'{title} · Prompt Keepers', desc, base, f'{sid}/') +
            f'<body class="lib2 sec-{sid}">\n{topbar(base)}\n{secnav(base, counts, current)}\n'
            f'<header class="sechead"><div class="container"><h1>{E(title)}</h1><p>{E(desc)}</p></div></header>\n'
            '<div class="container controls2">\n'
            ' <div class="fsearch-row">\n'
            '  <label class="fsel fsearch"><span>Search</span><input id="q" class="search" type="search" placeholder="Search this section…" autocomplete="off"></label>\n'
            '  <button class="ftoggle" id="filterToggle" type="button" aria-expanded="false" aria-controls="filterDrawer">Filters</button>\n'
            ' </div>\n'
            ' <div class="filter-drawer" id="filterDrawer">\n'
            '  <label class="fsel"><span>Type</span><select id="fType"></select></label>\n'
            '  <label class="fsel"><span>Topic</span><select id="fTopic"></select></label>\n'
            '  <label class="fsel"><span>Rating</span><select id="fRating"></select></label>\n'
            '  <label class="fsel fsort"><span>Sort</span><select id="sortsel"></select></label>\n'
            f'  <div class="fsel fstar"><span aria-hidden="true">&nbsp;</span><button class="staronly" id="staronly" type="button" aria-pressed="false">{STAR_SVG}Starred only</button></div>\n'
            ' </div>\n'
            '</div>\n'
            '<main class="container">\n <p class="count2"><span id="count"></span> <button class="clear" id="clear" type="button" hidden>Clear filters</button></p>\n'
            ' <div class="grid" id="grid"></div>\n</main>\n'
            f'<footer class="foot-page"><div class="container"><p>Built from the library on {TODAY}. Each card also has its own page: select Full page.</p></div></footer>\n'
            f'<script id="lib" type="application/json">{json_block({"section": sid, "base": base, "terms": TERMS, "items": items})}</script>\n'
            f'<script src="{base}assets/share.js"></script>\n'
            f'<script src="{base}assets/library.js"></script>\n{THEME_JS}\n{APP_ICON_JS}\n</body>\n</html>\n')


def forward_page(target, title):
    # Keeps old links working: copies the #part and ?query to the new address.
    amp = '.replace("?","&")' if '?' in target else ''
    return (f'<!DOCTYPE html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<title>{E(title)}</title>\n'
            f'<meta name="robots" content="noindex">\n<link rel="canonical" href="https://promptkeepers.com/{target.lstrip("./")}">\n'
            f'<script>location.replace({json.dumps(target)}+location.search{amp}+location.hash)</script>\n'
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
            if k in ('sources', 'tutorials') and x.get('added'):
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


def patch_other_page(path, rel_base, current, card_item=None):
    """Put the shared top menu on a page this script does not build, plus card-page actions."""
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
        sid, name = SECTION_OF_DIR.get(d, ('', ''))
        if sid:
            s = re.sub(r'<a class="back" href="[^"]*">Back to [^<]*</a>',
                       lambda _: f'<a class="back" href="../../{sid}/">Back to {name}</a>', s, count=1)
        # Drop label tags that repeat the line above the title, and the "untried" status that every card has.
        km = re.search(r'<p class="kicker">([^<]*)</p>', s)
        kicker = km.group(1).strip() if km else None
        def drop(m):
            t = m.group(1).strip()
            return '' if t == 'untried' or t == kicker else m.group(0)
        s = re.sub(r'(?<=<p class="nmeta postmeta">)((?:<span class="tag">[^<]*</span>)+)',
                   lambda m: re.sub(r'<span class="tag">([^<]*)</span>', drop, m.group(1)), s, count=1)
        # Banner scales proportionally inside the strip so text and icon are never sliced.
        s = re.sub(r'<svg class="ch" viewBox="0 0 1200 300"(?: preserveAspectRatio="[^"]*")?',
                   lambda _: '<svg class="ch" viewBox="0 0 1200 300" preserveAspectRatio="xMidYMid meet"', s)
        # Remove previous injected blocks for idempotency.
        s = re.sub(re.escape(ACT_START) + '.*?' + re.escape(ACT_END) + r'\n*', '', s, flags=re.S)
        s = re.sub(re.escape(JS_START) + '.*?' + re.escape(JS_END) + r'\n*', '', s, flags=re.S)
        if card_item is not None:
            desc = card_desc(card_item)
            if desc:
                ed = E(desc)
                s = re.sub(r'<meta name="description" content="[^"]*">',
                           lambda _: f'<meta name="description" content="{ed}">', s, count=1)
                s = re.sub(r'<meta property="og:description" content="[^"]*">',
                           lambda _: f'<meta property="og:description" content="{ed}">', s, count=1)
            rel_url = page_url(card_item['x']['file'])
            actions = (
                f'{ACT_START}<div class="card-actions">'
                f'<button class="card-act card-share-btn" type="button" aria-haspopup="dialog" aria-expanded="false">{SHARE_SVG}<span>Share pane</span></button>'
                f'<button class="card-act card-star-btn" type="button" aria-pressed="false">{STAR_SVG}<span>Star</span></button>'
                f'</div>{ACT_END}'
            )
            s = re.sub(r'(<header class="mast">.*?)(</div></header>)',
                       lambda m: m.group(1) + actions + '\n' + m.group(2), s, count=1, flags=re.S)
            payload = {
                'v': card_item['v'],
                'x': card_item['x'],
                'section': sid,
                'sectionName': name,
                'url': f'https://promptkeepers.com/{rel_url}',
            }
            js_block = (
                f'{JS_START}\n'
                f'<script id="pk-card-data" type="application/json">{json_block(payload)}</script>\n'
                f'<script src="{rel_base}assets/share.js"></script>\n'
                f'{JS_END}\n'
            )
            s = re.sub(r'</body>', lambda _: js_block + '</body>', s, count=1)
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
    # Every card needs the date it was added (the Sort menu uses it). A new card without one gets today.
    undated = [x for cards in lib.values() for x in cards if not x.get('added')]
    if undated:
        for x in undated:
            x['added'] = str(TODAY)
        with open(DATA, 'w', encoding='utf-8') as f:
            f.write(json.dumps(lib, indent=1, ensure_ascii=False))
        print('Dated today:', [x['file'] for x in undated])
    counts = {sid: sum(len(lib.get(k, [])) for k in lists) for sid, _, lists, _ in SECTIONS}
    for sid, title, lists, desc in SECTIONS:
        write(f'{sid}/index.html', section_page(lib, counts, sid, title, desc, items_for(lib, lists), sid))
    all_lists = [k for _, _, lists, _ in SECTIONS for k in lists]
    all_items = items_for(lib, all_lists)
    by_rel_url = {page_url(z['x']['file']): z for z in all_items}
    video_count = 0
    for cid, title, tag, desc in COLLECTIONS:
        items = [z for z in all_items if tag in (z['x'].get('tags') or [])]
        video_count = len(items)
        write(f'{cid}/index.html', section_page(lib, counts, cid, title, desc, items, ''))
    write('tutorials/index.html', forward_page('../sources/?type=tutorials', 'Watch and read'))
    write('concepts/index.html', forward_page('../habits/?type=concepts', 'Habits and ideas'))
    write('help-mode/index.html', forward_page('../guide/', 'the Guide'))
    write('how-it-works/index.html', forward_page('../guide/', 'the Guide'))
    write('index.html', home_page(lib, counts, video_count))
    patched = 0
    unmatched_cards = []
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
            rel_dir = rel[:-len('index.html')]
            card_item = by_rel_url.get(rel_dir)
            if card_item is None and top in SECTION_OF_DIR:
                unmatched_cards.append(rel_dir)
            patched += patch_other_page(p, '../' * depth, current, card_item=card_item)
    print(f'Built {len(built)} pages, updated {patched} other pages ({len(by_rel_url)} cards indexed).')
    if unmatched_cards:
        print('Unmatched card pages:', unmatched_cards)


if __name__ == '__main__':
    main()
