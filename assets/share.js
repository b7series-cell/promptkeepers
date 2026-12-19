/* Prompt Keepers shared Share popover, PNG card renderer, and standalone card-page controls.
   Loaded on both section pages (before assets/library.js) and standalone card pages. */
(function () {
  'use strict';

  const SITE = 'https://promptkeepers.com/';
  const VC = {
    videos: 'sources',
    prompts: 'prompts',
    tutorials: 'tutorials',
    tools: 'tools',
    habits: 'habits',
    concepts: 'concepts'
  };
  const SL = { new: 'New', reviewed: 'Reviewed', tried: 'Tried', keeper: 'Keeper' };
  const RL = { works: 'Works', 'built-in': 'Real feature', untested: 'Untested', meh: 'Meh', keeper: 'Keeper' };
  const GS = {
    untried: 'Not tried',
    tried: 'Tried',
    using: 'Using',
    skip: 'Skip',
    learning: 'Learning',
    understood: 'Got it',
    todo: 'To do',
    doing: 'Doing',
    done: 'Done'
  };

  const dirOf = f => {
    const d = String(f || '').split('/')[0];
    return d === 'videos' || d === 'articles' || d === 'data' ? 'sources' : d;
  };
  const cardUrl = f => {
    const s = String(f || '');
    return SITE + dirOf(s) + '/' + s.split('/').pop().replace(/\.md$/, '') + '/';
  };
  const sec = (e, n) => (e && e.sections && e.sections[n]) || { items: [], todos: [], prose: '' };
  const plain = s =>
    String(s ?? '')
      .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
      .replace(/\*\*|`/g, '')
      .replace(/^\s*\[\d+:\d{2}\]\s*/, '')
      .replace(/\s+/g, ' ')
      .trim();
  const pl = s =>
    plain(s)
      .replace(/^\d+[.)]\s+/, '')
      .replace(/\*([^*\s][^*]*)\*/g, '$1')
      .replace(/(^|\s)_([^_]+)_(?=\s|$|[.,;:])/g, '$1$2');
  const safeUrl = u => (/^https?:\/\//.test(u || '') ? u : '');
  const hexRgb = h => {
    h = h.replace('#', '');
    if (h.length === 3) h = h.replace(/./g, '$&$&');
    const n = parseInt(h, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  };
  const mixHex = (a, b, t) => {
    const A = hexRgb(a),
      B = hexRgb(b);
    return 'rgb(' + A.map((v, i) => Math.round(v * t + B[i] * (1 - t))).join(',') + ')';
  };

  function wrapText(ctx, t, w, max) {
    const out = [];
    for (const para of String(t || '').split('\n')) {
      let line = '';
      for (let word of para.split(/\s+/)) {
        if (!word) continue;
        while (ctx.measureText(word).width > w && word.length > 1) {
          let k = word.length - 1;
          while (k > 1 && ctx.measureText((line ? line + ' ' : '') + word.slice(0, k)).width > w) k--;
          if (line && ctx.measureText(line + ' ' + word.slice(0, k)).width > w) {
            out.push(line);
            line = '';
            continue;
          }
          out.push((line ? line + ' ' : '') + word.slice(0, k));
          line = '';
          word = word.slice(k);
        }
        const tl = line ? line + ' ' + word : word;
        if (ctx.measureText(tl).width <= w || !line) line = tl;
        else {
          out.push(line);
          line = word;
        }
      }
      out.push(line);
    }
    while (out.length > 1 && !out[out.length - 1]) out.pop();
    if (max && out.length > max) {
      out.length = max;
      let l = out[max - 1];
      while (l && ctx.measureText(l + '…').width > w) l = l.slice(0, -1);
      out[max - 1] = l.replace(/[\s,.;:]+$/, '') + '…';
    }
    return out;
  }

  let toastT;
  function toast(msg) {
    let t = document.getElementById('pktoast');
    if (!t) {
      t = document.createElement('div');
      t.id = 'pktoast';
      t.setAttribute('role', 'status');
      t.setAttribute('aria-live', 'polite');
      document.body.appendChild(t);
    }
    t.textContent = msg;
    t.classList.add('on');
    clearTimeout(toastT);
    toastT = setTimeout(() => t.classList.remove('on'), 3200);
  }

  async function copyText(t) {
    try {
      await navigator.clipboard.writeText(t);
      return true;
    } catch (_) {
      const a = document.createElement('textarea');
      a.value = t;
      a.style.position = 'fixed';
      a.style.opacity = '0';
      document.body.appendChild(a);
      a.select();
      let ok = false;
      try {
        ok = document.execCommand('copy');
      } catch (_) {}
      a.remove();
      return ok;
    }
  }

  function renderCardCanvas(cardObj) {
    const v = cardObj.v;
    const x = cardObj.x;
    const cs = getComputedStyle(document.documentElement);
    const col = cs.getPropertyValue('--c-' + (VC[v] || 'prompts')).trim() || '#4d97d6';
    const W = 1080,
      M = 48,
      PAD = 44,
      CW = W - 2 * M,
      IW = CW - 2 * PAD,
      ink = '#1b1a19',
      hair = '#dcdad5',
      soft = mixHex(col, '#ffffff', 0.16);
    const COND = '"Cabin Condensed","Cabin",system-ui,sans-serif',
      SANS = '"Cabin",system-ui,sans-serif',
      MONO = 'ui-monospace,Menlo,Consolas,monospace';
    let kind = '',
      stamp = '',
      bl = [];
    const pr = s => pl(s.prose || (s.items || []).join(' '));
    if (v === 'prompts') {
      kind = x.category || 'prompt';
      stamp = RL[x.rating] || '';
      bl.push({ mono: x.text || '' });
      if (x.use) bl.push({ h: 'Use it when', p: pl(x.use) });
    } else if (v === 'videos') {
      kind = [x.creator, x.format].filter(Boolean).join(' · ');
      stamp = SL[x.status] || '';
      const t = sec(x, 'key takeaways');
      if (t.items.length) bl.push({ h: 'Key takeaways', ol: t.items.slice(0, 3).map(pl) });
      else if (t.prose) bl.push({ p: pl(t.prose) });
    } else {
      kind = x.label || '';
      stamp = GS[x.status] || x.status || '';
      const w = pr(sec(x, v === 'tutorials' ? "what you'll make" : 'what it is')),
        y = pr(sec(x, 'why it matters'));
      if (w) bl.push({ p: w });
      if (y) bl.push({ h: 'Why it matters', p: y });
    }
    const sp = (c, n) => {
      if ('letterSpacing' in c) c.letterSpacing = n + 'px';
    };
    const run = (c, draw) => {
      let y = M;
      const T = (s, X, Y, font, color) => {
        if (!draw) return;
        c.font = font;
        c.fillStyle = color;
        c.fillText(s, X, Y);
      };
      c.textBaseline = 'alphabetic';
      if (draw) {
        c.fillStyle = '#f2f1ee';
        c.fillRect(0, 0, W, c.canvas.height);
        c.fillStyle = 'rgba(0,0,0,.08)';
        c.fillRect(M + 6, M + 10, CW, c.canvas.height - 2 * M);
      }
      const top = y;
      y += 20;
      c.font = '700 24px ' + SANS;
      sp(c, 1.5);
      const sw = stamp ? c.measureText(stamp.toUpperCase()).width + 34 : 0;
      sp(c, 0);
      c.font = '700 60px ' + COND;
      const tl = wrapText(c, x.title, IW - (sw ? sw + 28 : 0), 4);
      c.font = '700 24px ' + SANS;
      sp(c, 1.5);
      const kl = kind ? wrapText(c, kind.toUpperCase(), IW - (sw ? sw + 28 : 0), 2) : [];
      sp(c, 0);
      const hh = PAD + tl.length * 64 + (kl.length ? 14 + kl.length * 32 : 0) + PAD - 8;
      if (draw) {
        c.fillStyle = '#fff';
        c.fillRect(M, top, CW, c.canvas.height - 2 * M);
        c.fillStyle = col;
        c.fillRect(M, top, CW, 20);
        c.fillStyle = soft;
        c.fillRect(M, y, CW, hh);
        c.fillStyle = ink;
        c.fillRect(M, y + hh, CW, 4);
      }
      let hy = y + PAD + 48;
      tl.forEach(l => {
        T(l, M + PAD, hy, '700 60px ' + COND, ink);
        hy += 64;
      });
      if (kl.length) {
        hy += 6;
        kl.forEach(l => {
          c.font = '700 24px ' + SANS;
          sp(c, 1.5);
          T(l, M + PAD, hy, '700 24px ' + SANS, ink);
          sp(c, 0);
          hy += 32;
        });
      }
      if (sw && draw) {
        const sx = M + CW - PAD - sw,
          sy = y + PAD;
        c.fillStyle = '#fff';
        c.fillRect(sx, sy, sw, 48);
        c.strokeStyle = ink;
        c.lineWidth = 3;
        c.strokeRect(sx + 1.5, sy + 1.5, sw - 3, 45);
        c.font = '700 24px ' + SANS;
        sp(c, 1.5);
        c.fillStyle = ink;
        c.fillText(stamp.toUpperCase(), sx + 17, sy + 33);
        sp(c, 0);
      }
      y += hh + 4 + PAD;
      bl.forEach((b, i) => {
        if (i) y += 34;
        if (b.h) {
          c.font = '700 24px ' + SANS;
          sp(c, 1.5);
          T(b.h.toUpperCase(), M + PAD, y + 22, c.font, ink);
          sp(c, 0);
          y += 44;
        }
        if (b.mono != null) {
          c.font = '400 30px ' + MONO;
          const ml = wrapText(c, b.mono, IW - 56, 14),
            bh = ml.length * 44 + 52;
          if (draw) {
            c.fillStyle = soft;
            c.fillRect(M + PAD, y, IW, bh);
            c.strokeStyle = hair;
            c.lineWidth = 2;
            c.strokeRect(M + PAD + 1, y + 1, IW - 2, bh - 2);
          }
          let my = y + 26 + 32;
          ml.forEach(l => {
            T(l, M + PAD + 28, my, '400 30px ' + MONO, ink);
            my += 44;
          });
          y += bh;
        }
        if (b.p) {
          c.font = '400 34px ' + SANS;
          const lines = wrapText(c, b.p, IW, 8);
          lines.forEach(l => {
            T(l, M + PAD, y + 34, '400 34px ' + SANS, ink);
            y += 48;
          });
        }
        if (b.ol) {
          b.ol.forEach((it, k) => {
            if (k) y += 14;
            c.font = '400 32px ' + SANS;
            const il = wrapText(c, it, IW - 52, 4);
            T(k + 1 + '.', M + PAD, y + 32, '700 32px ' + SANS, col);
            il.forEach(l => {
              T(l, M + PAD + 52, y + 32, '400 32px ' + SANS, ink);
              y += 46;
            });
          });
        }
      });
      y += PAD;
      const fh = 96;
      if (draw) {
        c.fillStyle = ink;
        c.fillRect(M, y, CW, fh);
        c.font = '700 26px ' + SANS;
        sp(c, 2);
        c.fillStyle = '#fff';
        c.fillText('PROMPT KEEPERS', M + PAD, y + 58);
        sp(c, 0);
        c.font = '700 30px ' + SANS;
        c.textAlign = 'right';
        c.fillStyle = col;
        c.fillText('promptkeepers.com', M + CW - PAD, y + 59);
        c.textAlign = 'left';
        c.strokeStyle = ink;
        c.lineWidth = 4;
        c.strokeRect(M + 2, top + 2, CW - 4, y + fh - top - 4);
      }
      return y + fh + M;
    };
    const cv = document.createElement('canvas');
    cv.width = W;
    cv.height = 10;
    const H = run(cv.getContext('2d'), false);
    cv.height = H;
    run(cv.getContext('2d'), true);
    return cv;
  }

  function pngFile(cv, name) {
    const u = cv.toDataURL('image/png'),
      s = atob(u.slice(u.indexOf(',') + 1)),
      a = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i);
    return new File([a], name, { type: 'image/png' });
  }

  function formatMarkdown(cardObj, url) {
    const v = cardObj.v;
    const x = cardObj.x;
    const lines = [];
    const link = safeUrl(x.link);
    const permalink = url || cardUrl(x.file);
    lines.push('### ' + (x.title || 'Untitled'));
    lines.push('');

    if (v === 'prompts') {
      if (x.category) lines.push('*Category:* ' + x.category);
      if (x.rating && RL[x.rating]) lines.push('*Status:* ' + RL[x.rating]);
      if (x.category || x.rating) lines.push('');
      if (x.text) {
        lines.push('```');
        lines.push(x.text.trim());
        lines.push('```');
        lines.push('');
      }
      if (x.use) {
        lines.push('**Use it when:** ' + plain(x.use));
        lines.push('');
      }
      if (x.notes) {
        lines.push('**Notes:** ' + plain(x.notes));
        lines.push('');
      }
      if (x.source_title) {
        const src = safeUrl(x.source_link);
        lines.push('**Source:** ' + (src ? `[${x.source_title}](${src})` : x.source_title));
        lines.push('');
      }
    } else if (v === 'videos') {
      const meta = [x.creator, x.format, x.added ? 'Added ' + x.added : ''].filter(Boolean).join(' · ');
      if (meta) lines.push('*' + meta + '*');
      if (link) lines.push('Original: ' + link);
      if (meta || link) lines.push('');
      const take = sec(x, 'key takeaways');
      if (take.items.length) {
        lines.push('**Key takeaways:**');
        take.items.forEach((it, i) => lines.push(`${i + 1}. ${it}`));
        lines.push('');
      } else if (take.prose) {
        lines.push(plain(take.prose));
        lines.push('');
      }
      const tr = sec(x, 'things to try');
      if (tr.todos.length) {
        lines.push('**Things to try:**');
        tr.todos.forEach(t => lines.push(`- ${t.done ? '[x]' : '[ ]'} ${plain(t.text)}`));
        lines.push('');
      }
    } else if (v === 'tutorials') {
      const meta = [x.label, x.creator, x.format, x.level].filter(Boolean).join(' · ');
      if (meta) lines.push('*' + meta + '*');
      if (link) lines.push('Original: ' + link);
      if (meta || link) lines.push('');
      const w = sec(x, "what you'll make");
      if (w.prose) {
        lines.push('**What you will make:** ' + plain(w.prose));
        lines.push('');
      }
      const need = sec(x, 'you need');
      if (need.items.length) {
        lines.push('**You need:**');
        need.items.forEach(i => lines.push('- ' + plain(i)));
        lines.push('');
      }
      const steps = sec(x, 'steps');
      if (steps.items.length) {
        lines.push('**Steps:**');
        steps.items.forEach((s, i) => lines.push(`${i + 1}. ${plain(s)}`));
        lines.push('');
      }
      const wo = sec(x, 'watch out');
      if (wo.prose) {
        lines.push('**Watch out:** ' + plain(wo.prose));
        lines.push('');
      }
    } else {
      const meta = [x.label, GS[x.status] || ''].filter(Boolean).join(' · ');
      if (meta) lines.push('*' + meta + '*');
      if (link) lines.push('Link: ' + link);
      if (meta || link) lines.push('');
      const w = sec(x, 'what it is');
      if (w.prose) {
        lines.push('**What it is:** ' + plain(w.prose));
        lines.push('');
      }
      if (w.items.length) {
        w.items.forEach(i => lines.push('- ' + plain(i)));
        lines.push('');
      }
      const y = sec(x, 'why it matters');
      if (y.prose) {
        lines.push('**Why it matters:** ' + plain(y.prose));
        lines.push('');
      }
      const tr = sec(x, 'things to try');
      if (tr.todos.length) {
        lines.push('**Try:**');
        tr.todos.forEach(t => lines.push(`- ${t.done ? '[x]' : '[ ]'} ${plain(t.text)}`));
        lines.push('');
      }
      const wo = sec(x, 'watch out');
      if (wo.prose) {
        lines.push('**Watch out:** ' + plain(wo.prose));
        lines.push('');
      }
    }

    lines.push('Source card: ' + permalink);
    return lines.join('\n').replace(/\n{3,}/g, '\n\n').trim();
  }

  function formatForClaude(cardObj, url) {
    const v = cardObj.v;
    const x = cardObj.x;
    const permalink = url || cardUrl(x.file);
    if (v === 'prompts') {
      const parts = [x.text ? x.text.trim() : ''];
      if (x.use) parts.push('\nContext / use it when:\n' + plain(x.use));
      return parts.filter(Boolean).join('\n').trim();
    }
    const md = formatMarkdown(cardObj, permalink);
    return (
      'Here is a reference from Prompt Keepers. Please help me apply or evaluate it:\n\n' +
      md
    );
  }

  const ICONS = {
    link: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.07 0l2.83-2.83a5 5 0 0 0-7.07-7.07L11 4.93M14 11a5 5 0 0 0-7.07 0L4.1 13.83a5 5 0 0 0 7.07 7.07L13 19.07"/></svg>',
    md: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h5"/></svg>',
    claude: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l2.2 6.8L21 12l-6.8 2.2L12 21l-2.2-6.8L3 12l6.8-2.2z"/></svg>',
    img: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.5" cy="9.5" r="1.5"/><path d="M21 15l-5-5L5 20"/></svg>',
    share: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 14.5V3M7.8 7.2L12 3l4.2 4.2M8.5 10.5H6v10h12v-10h-2.5"/></svg>'
  };

  let popEl = null;
  let activeAnchor = null;

  function closePopover(restoreFocus) {
    if (!popEl) return;
    const prev = activeAnchor;
    popEl.remove();
    popEl = null;
    activeAnchor = null;
    if (prev) {
      prev.setAttribute('aria-expanded', 'false');
      if (restoreFocus && typeof prev.focus === 'function') prev.focus();
    }
  }

  function positionPopover(pop, anchor) {
    const rect = anchor.getBoundingClientRect();
    const pr = pop.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const pad = 12;

    let left = rect.right - pr.width;
    if (left < pad) left = rect.left;
    if (left + pr.width > vw - pad) left = vw - pr.width - pad;
    if (left < pad) left = pad;

    let top = rect.bottom + 8;
    if (top + pr.height > vh - pad) {
      const above = rect.top - pr.height - 8;
      top = above >= pad ? above : Math.max(pad, vh - pr.height - pad);
    }

    pop.style.left = Math.round(left) + 'px';
    pop.style.top = Math.round(top) + 'px';
  }

  function open(anchorEl, cardObj, opts) {
    if (!anchorEl || !cardObj || !cardObj.x) return;
    if (activeAnchor === anchorEl && popEl) {
      closePopover(false);
      return;
    }
    closePopover(false);

    const url = (opts && opts.url) || cardUrl(cardObj.x.file);
    const title = cardObj.x.title || 'Prompt Keepers';
    const slug = String(cardObj.x.file || 'card')
      .replace(/^.*\//, '')
      .replace(/\.md$/, '');
    const fileName = slug + '.png';

    const pop = document.createElement('div');
    pop.id = 'pk-share-pop';
    pop.className = 'share-pop';
    pop.setAttribute('role', 'dialog');
    pop.setAttribute('aria-label', 'Share pane details');

    const hasNativeShare = typeof navigator.share === 'function';
    const claudeLabel = cardObj.v === 'prompts' ? 'Copy prompt for Claude' : 'Copy for Claude';

    pop.innerHTML =
      `<div class="share-pop-head"><span>Share this pane</span></div>` +
      `<button type="button" class="share-opt" data-act="link">${ICONS.link}<span><b>Copy link</b><small>Direct link to this card</small></span></button>` +
      `<button type="button" class="share-opt" data-act="md">${ICONS.md}<span><b>Copy details (Markdown)</b><small>Full summary &amp; source link</small></span></button>` +
      `<button type="button" class="share-opt" data-act="claude">${ICONS.claude}<span><b>${claudeLabel}</b><small>Paste-ready for a chat</small></span></button>` +
      `<div class="share-pop-sep" role="separator"></div>` +
      `<button type="button" class="share-opt" data-act="png">${ICONS.img}<span><b>Download card image</b><small>Save PNG snapshot</small></span></button>` +
      (hasNativeShare
        ? `<button type="button" class="share-opt" data-act="native">${ICONS.share}<span><b>More share options…</b><small>Use device share sheet</small></span></button>`
        : '');

    document.body.appendChild(pop);
    popEl = pop;
    activeAnchor = anchorEl;
    anchorEl.setAttribute('aria-expanded', 'true');
    positionPopover(pop, anchorEl);

    const firstBtn = pop.querySelector('.share-opt');
    if (firstBtn) firstBtn.focus();

    pop.addEventListener('click', async ev => {
      const btn = ev.target.closest('.share-opt');
      if (!btn) return;
      const act = btn.dataset.act;
      if (act === 'link') {
        const ok = await copyText(url);
        toast(ok ? 'Link copied.' : 'Link: ' + url);
        closePopover(true);
      } else if (act === 'md') {
        const ok = await copyText(formatMarkdown(cardObj, url));
        toast(ok ? 'Pane details copied as Markdown.' : 'Could not copy details.');
        closePopover(true);
      } else if (act === 'claude') {
        const ok = await copyText(formatForClaude(cardObj, url));
        toast(ok ? 'Copied! Ready to paste into Claude.' : 'Could not copy.');
        closePopover(true);
      } else if (act === 'png') {
        try {
          if (document.fonts && document.fonts.ready) {
            await document.fonts.ready;
          }
          const cv = renderCardCanvas(cardObj);
          const file = pngFile(cv, fileName);
          const a = document.createElement('a');
          a.href = URL.createObjectURL(file);
          a.download = fileName;
          document.body.appendChild(a);
          a.click();
          a.remove();
          setTimeout(() => URL.revokeObjectURL(a.href), 4000);
          toast('Card image downloaded.');
        } catch (_) {
          toast('Could not generate card image.');
        }
        closePopover(true);
      } else if (act === 'native') {
        try {
          await navigator.share({ title, text: title + '\n' + url, url });
        } catch (e) {
          if (!e || e.name !== 'AbortError') {
            await copyText(url);
            toast('Link copied.');
          }
        }
        closePopover(true);
      }
    });
  }

  document.addEventListener('click', ev => {
    if (!popEl) return;
    if (popEl.contains(ev.target)) return;
    if (activeAnchor && activeAnchor.contains(ev.target)) return;
    closePopover(false);
  });

  document.addEventListener('keydown', ev => {
    if (ev.key === 'Escape' && popEl) {
      ev.preventDefault();
      closePopover(true);
    }
  });

  window.addEventListener('resize', () => {
    if (popEl && activeAnchor) positionPopover(popEl, activeAnchor);
  });
  window.addEventListener(
    'scroll',
    () => {
      if (popEl && activeAnchor) positionPopover(popEl, activeAnchor);
    },
    { passive: true }
  );

  if (document.fonts && document.fonts.load) {
    ['700 60px "Cabin Condensed"', '700 24px "Cabin"', '400 34px "Cabin"'].forEach(f =>
      document.fonts.load(f).catch(() => {})
    );
  }

  window.PKShare = {
    open,
    close: closePopover,
    formatMarkdown,
    formatForClaude,
    renderCardCanvas,
    cardUrl,
    toast,
    copyText
  };

  /* ---- Standalone card-page wiring (#pk-card-data) ---- */
  function initStandaloneCard() {
    const dataEl = document.getElementById('pk-card-data');
    if (!dataEl) return;
    let payload;
    try {
      payload = JSON.parse(dataEl.textContent || '{}');
    } catch (_) {
      return;
    }
    if (!payload || !payload.x || !payload.x.file) return;

    const starBtn = document.querySelector('.card-star-btn');
    const shareBtn = document.querySelector('.card-share-btn');
    const fileKey = payload.x.file;

    const readStars = () => {
      try {
        return new Set(JSON.parse(localStorage.getItem('pk-stars') || '[]'));
      } catch (_) {
        return new Set();
      }
    };
    const writeStars = set => {
      try {
        localStorage.setItem('pk-stars', JSON.stringify([...set]));
      } catch (_) {}
    };

    const syncStar = () => {
      if (!starBtn) return;
      const starred = readStars().has(fileKey);
      starBtn.setAttribute('aria-pressed', String(starred));
      const lbl = starBtn.querySelector('span');
      if (lbl) lbl.textContent = starred ? 'Starred' : 'Star';
      starBtn.setAttribute('aria-label', starred ? 'Remove star from this card' : 'Star this card');
    };

    if (starBtn) {
      syncStar();
      starBtn.addEventListener('click', () => {
        const stars = readStars();
        const nowStarred = !stars.has(fileKey);
        if (nowStarred) stars.add(fileKey);
        else stars.delete(fileKey);
        writeStars(stars);
        syncStar();
        toast(nowStarred ? 'Starred. Saved in your browser.' : 'Star removed.');
      });
      window.addEventListener('storage', ev => {
        if (ev.key === 'pk-stars') syncStar();
      });
    }

    if (shareBtn) {
      shareBtn.addEventListener('click', () => {
        open(shareBtn, payload, { url: payload.url || cardUrl(fileKey) });
      });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initStandaloneCard);
  } else {
    initStandaloneCard();
  }
})();
