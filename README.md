# Prompt Keepers

A personal library for learning Claude and AI tools: videos, prompts, tools, habits and ideas.

Live at https://promptkeepers.com

## How the site is organised (since 2026-12-16)

- One menu on every page: Library, Guide, Blog, Notes, About, and the theme button.
- Four library sections:
  - **Watch and read** (`/sources/`): sources and tutorials. Filter *Type* to see only tutorials.
  - **Prompts** (`/prompts/`)
  - **Tools** (`/tools/`): grouped into Skills and plugins, Claude features, Free apps, Other apps and services, Lists of tools. The group comes from each tool's `label` (see `toolGroup` in `assets/library.js`).
  - **Habits and ideas** (`/habits/`): habits and concepts.
- **Collections** gather cards from every section by tag. Making videos (`/video/`) holds every card tagged `video`.
- Every card keeps its own page, for example `/tools/ponytail/`. Old addresses (`/tutorials/`, `/concepts/`, `/help-mode/`, `/how-it-works/` and old `#` links on the home page) forward to the new place.

## Add or change cards

1. Edit `data/library.json`. It has one list per kind: `sources`, `tutorials`, `prompts`, `tools`, `habits`, `concepts` (same fields as before). `added` is the date the card was added (YYYY-MM-DD), used by the Sort menu; the build fills in today if it is missing.
2. Run `python3 build/build_site.py`. It rebuilds the home page, the four section pages and the collections, and puts the shared top menu on every other page (card pages, guide, notes, blog, about). It is safe to run more than once.
3. New card pages (for example `tools/<name>/index.html`) are made as before; run the build afterwards so they get the menu.

Topics in the Topic filter are the card tags used at least twice in a section. A stamp (status or rating) is hidden when every card of that kind has the same one.

Search words: `data/search-terms.json` lists everyday words and the tags they stand for, so "animate" finds every card tagged `animation` or `motion`. Give a new card the tags from that list that fit. A word that is not in the list searches the whole card text.

## Design

The **Paperback** look (chosen 2026-12-10) stays: each section has its own colour, cards fold to a title and short summary, and there is a light and dark theme.

- `style.css` holds the whole look. The block at the end ("Layout v2") is the shared menu, section pages and home page.
- `assets/library.js` is the one script for all section pages.
- The Claude Learning Library app on claude.ai uses the same files, so keep the two in step.
