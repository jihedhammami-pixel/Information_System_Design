/* =====================================================================
   SeqDiag — a tiny UML 2.5 sequence-diagram engine.
   Text in, animated SVG out. Every diagram in the chapter is built from
   this one engine so notation, colours and motion stay consistent.

   Syntax (one statement per line, ' or // starts a comment)
     title Checkout
     actor User | participant App | boundary UI
     control Ctl | entity Order | database DB | collection Items
           (optional:  participant "Long name" as Id)
     A -> B: call()        synchronous call      (filled arrowhead)
     A ->> B: event        asynchronous message  (open arrowhead)
     B --> A: result       return / reply        (dashed, open arrowhead)
     A -> A: selfCall()    self message
     create X              next message to X creates it
     destroy X             ends X's lifeline with an X
     activate X / deactivate X   manual activation control
     alt [guard] / else [guard] / end
     opt [guard] / loop [guard] / break [guard] / critical / end
     par / and / end
     note over A,B: text | note left of A: text | note right of A: text
     @say text             narration for the next message (used by players)
     autonumber
   ===================================================================== */
(function (global) {
  'use strict';
  const NS = 'http://www.w3.org/2000/svg';
  const FRAG_KINDS = ['alt', 'opt', 'loop', 'par', 'break', 'critical', 'ref', 'neg', 'strict', 'seq'];
  const PART_KINDS = ['participant', 'actor', 'boundary', 'control', 'entity', 'database', 'collection'];

  /* ---------- text measurement ---------- */
  let _ctx;
  function textW(str, font) {
    if (!_ctx) _ctx = document.createElement('canvas').getContext('2d');
    _ctx.font = font || '500 12.5px "JetBrains Mono", ui-monospace, monospace';
    return Math.ceil(_ctx.measureText(str).width);
  }
  const LABEL_FONT = '500 12.5px "JetBrains Mono", ui-monospace, monospace';
  const HEAD_FONT = '600 13.5px "Inter", system-ui, sans-serif';

  /* ---------- parser ---------- */
  function parse(src) {
    const model = { title: '', parts: [], partMap: {}, stmts: [], errors: [], autonumber: false };
    const ensure = (id, kind, label) => {
      if (!model.partMap[id]) {
        const p = { id, kind: kind || 'participant', label: label || id, index: model.parts.length };
        model.parts.push(p); model.partMap[id] = p;
      }
      return model.partMap[id];
    };
    const lines = String(src || '').split(/\r?\n/);
    let pendingSay = null, pendingCreate = {};
    const fragStack = [];
    lines.forEach((raw, i) => {
      const ln = i + 1;
      let line = raw.replace(/\s+$/, '');
      const t = line.trim();
      if (!t || t.startsWith("'") || t.startsWith('//')) return;
      let m;
      if ((m = t.match(/^title\s+(.+)$/i))) { model.title = m[1]; return; }
      if (/^autonumber$/i.test(t)) { model.autonumber = true; return; }
      if ((m = t.match(/^@say\s+(.+)$/i))) { pendingSay = m[1]; return; }
      if ((m = t.match(new RegExp('^(' + PART_KINDS.join('|') + ')\\s+(?:"([^"]+)"|([\\w.]+))(?:\\s+as\\s+([\\w.]+))?$', 'i')))) {
        const kind = m[1].toLowerCase();
        const label = m[2] || m[3];
        const id = m[4] || m[3] || m[2].replace(/\W+/g, '_');
        if (model.partMap[id]) { model.partMap[id].kind = kind; model.partMap[id].label = label; }
        else ensure(id, kind, label);
        return;
      }
      if ((m = t.match(/^create\s+([\w.]+)$/i))) {
        const p = ensure(m[1]); p.created = true; pendingCreate[m[1]] = true; return;
      }
      if ((m = t.match(/^destroy\s+([\w.]+)$/i))) {
        if (!model.partMap[m[1]]) { model.errors.push({ line: ln, msg: 'Cannot destroy "' + m[1] + '": it was never declared or messaged.' }); return; }
        model.stmts.push({ type: 'destroy', who: m[1], line: ln }); return;
      }
      if ((m = t.match(/^(activate|deactivate)\s+([\w.]+)$/i))) {
        ensure(m[2]); model.stmts.push({ type: m[1].toLowerCase(), who: m[2], line: ln }); return;
      }
      if ((m = t.match(/^note\s+(over|left of|right of)\s+([\w.]+)(?:\s*,\s*([\w.]+))?\s*:\s*(.+)$/i))) {
        ensure(m[2]); if (m[3]) ensure(m[3]);
        model.stmts.push({ type: 'note', pos: m[1].toLowerCase(), a: m[2], b: m[3] || null, text: m[4], line: ln }); return;
      }
      if ((m = t.match(new RegExp('^(' + FRAG_KINDS.join('|') + ')\\b\\s*(.*)$', 'i')))) {
        const kind = m[1].toLowerCase();
        const guard = normGuard(m[2], kind);
        const st = { type: 'fragStart', kind, guard, line: ln };
        fragStack.push(st); model.stmts.push(st); return;
      }
      if ((m = t.match(/^(else|and)\b\s*(.*)$/i))) {
        const top = fragStack[fragStack.length - 1];
        if (!top) { model.errors.push({ line: ln, msg: '"' + m[1] + '" must be inside a fragment (alt / par).' }); return; }
        if (m[1].toLowerCase() === 'else' && top.kind !== 'alt') model.errors.push({ line: ln, msg: '"else" belongs to an alt fragment, but the open fragment is "' + top.kind + '".' });
        if (m[1].toLowerCase() === 'and' && top.kind !== 'par') model.errors.push({ line: ln, msg: '"and" belongs to a par fragment, but the open fragment is "' + top.kind + '".' });
        model.stmts.push({ type: 'fragSep', guard: normGuard(m[2], top.kind), line: ln }); return;
      }
      if (/^end$/i.test(t)) {
        if (!fragStack.length) { model.errors.push({ line: ln, msg: '"end" has no fragment to close.' }); return; }
        fragStack.pop(); model.stmts.push({ type: 'fragEnd', line: ln }); return;
      }
      if ((m = t.match(/^([\w.]+)\s*(-->|->>|->)\s*([\w.]+)\s*(?::\s*(.*))?$/))) {
        const from = m[1], to = m[3];
        ensure(from); const target = ensure(to);
        const kind = m[2] === '->' ? 'sync' : m[2] === '->>' ? 'async' : 'return';
        const st = { type: 'msg', kind, from, to, label: (m[4] || '').trim(), line: ln, say: pendingSay };
        if (pendingCreate[to]) { st.create = true; delete pendingCreate[to]; target.createdBy = st; }
        pendingSay = null;
        model.stmts.push(st); return;
      }
      model.errors.push({ line: ln, msg: 'I could not read: "' + t + '"' });
    });
    fragStack.forEach(f => model.errors.push({ line: f.line, msg: 'The "' + f.kind + '" fragment opened here is never closed with "end".' }));
    Object.keys(pendingCreate).forEach(id => model.errors.push({ line: 0, msg: '"create ' + id + '" needs a following message to ' + id + '.' }));
    return model;
  }
  function normGuard(g, kind) {
    g = (g || '').trim();
    if (!g) return '';
    if (kind === 'par' || kind === 'critical' || kind === 'ref') return g.replace(/^\[|\]$/g, '');
    return g.startsWith('[') ? g : '[' + g + ']';
  }

  /* ---------- layout ---------- */
  const L = { top: 14, headH: 42, actorH: 64, rowGap: 40, selfH: 26, barW: 10, nest: 6, padX: 30 };

  function layout(model) {
    const parts = model.parts;
    const n = parts.length;
    parts.forEach(p => {
      p.w = Math.max(92, textW(p.label, HEAD_FONT) + 30);
      p.h = p.kind === 'actor' ? L.actorH : ((p.kind === 'participant' || p.kind === 'collection') ? L.headH : L.headH + 12);
    });
    // gaps between adjacent centres
    const gaps = [];
    for (let i = 0; i < n - 1; i++) gaps[i] = Math.max(150, parts[i].w / 2 + parts[i + 1].w / 2 + 36);
    let extraRight = 0;
    let num = 0;
    model.stmts.forEach(s => {
      if (s.type !== 'msg') return;
      num++;
      const lab = (model.autonumber ? num + '. ' : '') + (s.label || (s.create ? '«create»' : ''));
      const lw = textW(lab, LABEL_FONT);
      const a = model.partMap[s.from].index, b = model.partMap[s.to].index;
      if (a === b) {
        const need = lw + 56;
        if (a < n - 1) gaps[a] = Math.max(gaps[a], need); else extraRight = Math.max(extraRight, need - parts[a].w / 2);
      } else {
        const lo = Math.min(a, b), hi = Math.max(a, b);
        let span = 0; for (let k = lo; k < hi; k++) span += gaps[k];
        const need = lw + 44;
        if (span < need) gaps[hi - 1] += need - span;
      }
    });
    model.stmts.forEach(s => {
      if (s.type === 'note' && (s.pos === 'right of')) {
        const a = model.partMap[s.a].index; const need = textW(s.text, LABEL_FONT) + 50;
        if (a < n - 1) gaps[a] = Math.max(gaps[a], need); else extraRight = Math.max(extraRight, need);
      }
    });
    let x = L.padX + 40 + (parts[0] ? parts[0].w / 2 : 0);
    parts.forEach((p, i) => { p.cx = x; if (i < n - 1) x += gaps[i]; });
    const maxHeadH = Math.max(L.headH, ...parts.filter(p => !p.created).map(p => p.h));

    // vertical walk
    const out = { msgs: [], acts: [], frags: [], notes: [], destroys: [], steps: [], parts };
    const stacks = {}; parts.forEach(p => stacks[p.id] = []);
    let y = L.top + maxHeadH + 26;
    const fragStack = [];
    let depth = 0;
    num = 0;
    const touch = (x1, x2) => fragStack.forEach(f => { f.xmin = Math.min(f.xmin, x1); f.xmax = Math.max(f.xmax, x2); });
    const barEdge = (id, side) => { // side: -1 left, +1 right
      const p = model.partMap[id]; const d = stacks[id].length;
      if (!d) return p.cx;
      return p.cx + (d - 1) * L.nest + side * L.barW / 2;
    };
    const openAct = (id, y0) => { const p = model.partMap[id]; stacks[id].push({ part: p, y0, depth: stacks[id].length }); };
    const closeAct = (id, y1) => { const a = stacks[id].pop(); if (a) { a.y1 = Math.max(y1, a.y0 + 12); out.acts.push(a); } };
    parts.forEach(p => { p.headY = L.top + (maxHeadH - p.h); p.alive = !p.created; });

    model.stmts.forEach(s => {
      if (s.type === 'msg') {
        num++;
        const pf = model.partMap[s.from], pt = model.partMap[s.to];
        const label = (model.autonumber ? num + '. ' : '') + (s.label || (s.create ? '«create»' : ''));
        const my = y + 16;
        const m = { s, kind: s.kind, label, y: my, from: pf, to: pt, num, create: !!s.create, say: s.say, ops: fragStack.map(f => ({ frag: f, op: f.seps.length })) };
        if (pf !== pt && s.kind !== 'return' && !stacks[pf.id].length && pf.kind !== 'actor') openAct(pf.id, my - 8);
        if (pf === pt) {
          if (!stacks[pf.id].length && pf.kind !== 'actor') openAct(pf.id, my - 8);
          const x1 = barEdge(pf.id, 1);
          const d = stacks[pf.id].length;
          const innerX = pf.cx + d * L.nest + L.barW / 2;
          m.self = true; m.x1 = x1; m.x2 = innerX; m.y2 = my + L.selfH;
          m.path = `M${x1},${my} H${x1 + 34} V${my + L.selfH} H${innerX}`;
          m.lx = x1 + 40; m.ly = my + 13; m.anchor = 'start';
          if (s.kind === 'sync') out.acts.push({ part: pf, y0: my + L.selfH - 4, y1: my + L.selfH + 20, depth: d });
          touch(pf.cx - 20, m.lx + textW(label, LABEL_FONT) + 8);
          y = my + L.selfH + 28;
        } else {
          const dir = pt.cx > pf.cx ? 1 : -1;
          let x2;
          if (s.create) {
            pt.headY = my - pt.h / 2; pt.alive = true; pt.createY = my;
            x2 = pt.cx - dir * pt.w / 2;
            openAct(pt.id, my + pt.h / 2);
          } else if (s.kind === 'sync') {
            openAct(pt.id, my);
            x2 = barEdge(pt.id, -dir);
          } else if (s.kind === 'async') {
            if (!stacks[pt.id].length && pt.kind !== 'actor') out.acts.push({ part: pt, y0: my, y1: my + 24, depth: 0 });
            x2 = stacks[pt.id].length ? barEdge(pt.id, -dir) : pt.cx - dir * (pt.kind === 'actor' ? 0 : L.barW / 2);
          } else {
            x2 = barEdge(pt.id, -dir);
          }
          const x1 = barEdge(pf.id, dir);
          if (s.kind === 'return') closeAct(pf.id, my);
          m.x1 = x1; m.x2 = x2; m.path = `M${x1},${my} H${x2}`;
          m.lx = (pf.cx + pt.cx) / 2; m.ly = my - 7; m.anchor = 'middle';
          touch(Math.min(pf.cx, pt.cx) - 14, Math.max(pf.cx, pt.cx) + 14);
          y = my + (s.create ? pt.h / 2 + 14 : 24);
        }
        out.msgs.push(m); out.steps.push({ y: m.y, item: m });
      } else if (s.type === 'activate') {
        openAct(s.who, y + 4);
      } else if (s.type === 'deactivate') {
        closeAct(s.who, y + 4); y += 6;
      } else if (s.type === 'destroy') {
        const p = model.partMap[s.who];
        while (stacks[p.id].length) closeAct(p.id, y + 4);
        const dy = y + 8;
        p.destroyY = dy; p.alive = false;
        out.destroys.push({ part: p, y: dy });
        out.steps.push({ y: dy, item: { destroy: true, part: p, y: dy } });
        touch(p.cx - 14, p.cx + 14);
        y = dy + 24;
      } else if (s.type === 'note') {
        const pa = model.partMap[s.a], pb = s.b ? model.partMap[s.b] : null;
        const tw = textW(s.text, LABEL_FONT) + 22;
        let x1, x2;
        if (s.pos === 'over') {
          const lo = pb ? Math.min(pa.cx, pb.cx) : pa.cx, hi = pb ? Math.max(pa.cx, pb.cx) : pa.cx;
          const w = Math.max(tw, hi - lo + 40); const c = (lo + hi) / 2; x1 = c - w / 2; x2 = c + w / 2;
        } else if (s.pos === 'left of') { x2 = pa.cx - 12; x1 = x2 - tw; }
        else { x1 = pa.cx + 12; x2 = x1 + tw; }
        const ny = y + 6;
        out.notes.push({ x1, x2, y: ny, h: 28, text: s.text });
        touch(x1, x2);
        y = ny + 40;
      } else if (s.type === 'fragStart') {
        y += 6;
        const snap = {}; parts.forEach(p => snap[p.id] = stacks[p.id].length);
        const f = { kind: s.kind, guard: s.guard, y0: y, seps: [], xmin: Infinity, xmax: -Infinity, level: depth, snap };
        fragStack.push(f); depth++;
        y += 34;
      } else if (s.type === 'fragSep') {
        const f = fragStack[fragStack.length - 1];
        y += 4; f.seps.push({ y, guard: s.guard });
        // each operand of alt / par starts from the same activation state
        if (f.kind === 'alt' || f.kind === 'par') parts.forEach(p => {
          while (stacks[p.id].length > f.snap[p.id]) closeAct(p.id, y);
          while (stacks[p.id].length < f.snap[p.id]) openAct(p.id, y);
        });
        y += 30;
      } else if (s.type === 'fragEnd') {
        const f = fragStack.pop(); depth--;
        y += 8; f.y1 = y; y += 10;
        f.inner = 0;
        out.frags.push(f);
        // propagate extent to parent
        if (fragStack.length) { const p = fragStack[fragStack.length - 1]; p.xmin = Math.min(p.xmin, f.xmin - 12); p.xmax = Math.max(p.xmax, f.xmax + 12); }
      }
    });
    const bottom = y + 22;
    parts.forEach(p => { while (stacks[p.id].length) closeAct(p.id, bottom - 10); });
    // fragment geometry
    out.frags.forEach(f => {
      if (!isFinite(f.xmin)) { f.xmin = parts[0] ? parts[0].cx - 40 : 20; f.xmax = f.xmin + 160; }
      const tab = textW(f.kind, '700 11px "JetBrains Mono", monospace') + 22;
      const g = textW(f.guard, LABEL_FONT);
      f.x1 = f.xmin - 18; f.x2 = Math.max(f.xmax + 18, f.x1 + tab + g + 30);
      f.tab = tab;
    });
    out.steps.sort((a, b) => a.y - b.y);
    // canvas size
    let maxX = 0, minX = Infinity;
    parts.forEach(p => { maxX = Math.max(maxX, p.cx + p.w / 2); minX = Math.min(minX, p.cx - p.w / 2); });
    out.msgs.forEach(m => { if (m.self) maxX = Math.max(maxX, m.lx + textW(m.label, LABEL_FONT) + 10); });
    out.frags.forEach(f => { maxX = Math.max(maxX, f.x2); minX = Math.min(minX, f.x1); });
    out.notes.forEach(n => { maxX = Math.max(maxX, n.x2); minX = Math.min(minX, n.x1); });
    const shift = minX < 12 ? 12 - minX : 0;
    out.shift = shift;
    out.width = Math.ceil(maxX + shift + 16 + extraRight * 0);
    out.height = Math.ceil(bottom + 10);
    out.bottom = bottom;
    out.firstY = L.top + maxHeadH + 10;
    return out;
  }

  /* ---------- SVG helpers ---------- */
  function el(tag, attrs, parent) {
    const e = document.createElementNS(NS, tag);
    if (attrs) for (const k in attrs) if (attrs[k] !== undefined && attrs[k] !== null) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function txt(parent, x, y, str, cls, anchor) {
    const t = el('text', { x, y, class: cls, 'text-anchor': anchor || 'middle' }, parent);
    t.textContent = str; return t;
  }
  let uid = 0;

  function drawHead(g, p, y) {
    const x = p.cx - p.w / 2;
    const hg = el('g', { class: 'sd-head sd-k-' + p.kind + ' sd-c' + (p.index % 6), 'data-y': y }, g);
    if (p.kind === 'actor') {
      const cy = y + 10;
      el('circle', { cx: p.cx, cy, r: 8, class: 'sd-actor' }, hg);
      el('path', { d: `M${p.cx},${cy + 8} v16 M${p.cx - 12},${cy + 14} h24 M${p.cx},${cy + 24} l-10,13 M${p.cx},${cy + 24} l10,13`, class: 'sd-actor' }, hg);
      txt(hg, p.cx, y + p.h - 4, p.label, 'sd-head-t');
      return hg;
    }
    const iconH = (p.kind === 'participant' || p.kind === 'collection') ? 0 : 12;
    if (p.kind === 'collection') el('rect', { x: x + 5, y: y - 5, width: p.w, height: p.h, rx: 9, class: 'sd-head-box' }, hg);
    el('rect', { x, y, width: p.w, height: p.h, rx: p.kind === 'database' ? 4 : 9, class: 'sd-head-box' }, hg);
    if (p.kind === 'database') {
      const cx = p.cx, cy = y + 11;
      el('path', { d: `M${cx - 9},${cy - 4} v10 a9,3.5 0 0 0 18,0 v-10`, class: 'sd-ico' }, hg);
      el('ellipse', { cx, cy: cy - 4, rx: 9, ry: 3.5, class: 'sd-ico' }, hg);
    } else if (p.kind === 'boundary') {
      const cx = p.cx + 3, cy = y + 12;
      el('circle', { cx, cy, r: 6, class: 'sd-ico' }, hg);
      el('path', { d: `M${cx - 13},${cy - 6} v12 M${cx - 13},${cy} h7`, class: 'sd-ico' }, hg);
    } else if (p.kind === 'control') {
      const cx = p.cx, cy = y + 12;
      el('circle', { cx, cy, r: 6, class: 'sd-ico' }, hg);
      el('path', { d: `M${cx + 1},${cy - 9} l-4,3 l4,3`, class: 'sd-ico' }, hg);
    } else if (p.kind === 'entity') {
      const cx = p.cx, cy = y + 11;
      el('circle', { cx, cy, r: 6, class: 'sd-ico' }, hg);
      el('path', { d: `M${cx - 7},${cy + 7} h14`, class: 'sd-ico' }, hg);
    }
    txt(hg, p.cx, y + p.h / 2 + 5 + iconH / 2 + (iconH ? 2 : 0), p.label, 'sd-head-t');
    return hg;
  }

  function arrowHead(g, m) {
    // returns marker-free arrowhead drawn manually at x2,y
    const end = m.self ? { x: m.x2, y: m.y2, dir: -1 } : { x: m.x2, y: m.y, dir: m.x2 > m.x1 ? 1 : -1 };
    const d = end.dir, x = end.x, y = end.y, L2 = 9, W = 5;
    if (m.kind === 'sync' && !m.create) {
      return el('path', { d: `M${x},${y} L${x - d * L2},${y - W} L${x - d * L2},${y + W} Z`, class: 'sd-head-fill' }, g);
    }
    return el('path', { d: `M${x - d * L2},${y - W} L${x},${y} L${x - d * L2},${y + W}`, class: 'sd-head-open' }, g);
  }

  /* ---------- render ---------- */
  function render(target, src, opts) {
    opts = opts || {};
    const model = typeof src === 'string' ? parse(src) : src;
    const lay = layout(model);
    const id = 'sd' + (++uid);
    const svg = el('svg', {
      class: 'sd-svg', viewBox: `0 0 ${lay.width} ${lay.height}`, width: lay.width, height: lay.height,
      role: 'img', 'aria-label': (model.title || 'Sequence diagram') + ': ' + lay.msgs.map(m => m.from.label + ' to ' + m.to.label + ' ' + (m.label || '')).join('; ')
    });
    const root = el('g', { transform: `translate(${lay.shift},0)` }, svg);
    const gFr = el('g', { class: 'sd-frags' }, root);
    const gLife = el('g', { class: 'sd-lifelines' }, root);
    const gAct = el('g', { class: 'sd-acts' }, root);
    const gMsg = el('g', { class: 'sd-msgs' }, root);
    const gHead = el('g', { class: 'sd-heads' }, root);
    const gTop = el('g', { class: 'sd-top' }, root);

    const items = [];
    // fragments
    lay.frags.forEach(f => {
      const g = el('g', { class: 'sd-frag sd-f-' + f.kind, 'data-y': f.y0 }, gFr);
      const r = el('rect', { x: f.x1, y: f.y0, width: f.x2 - f.x1, height: f.y1 - f.y0, rx: 6, class: 'sd-frag-box' }, g);
      el('path', { d: `M${f.x1},${f.y0 + 6} a6,6 0 0 1 6,-6 H${f.x1 + f.tab} v14 l-8,8 H${f.x1} Z`, class: 'sd-frag-tab' }, g);
      txt(g, f.x1 + 9, f.y0 + 15, f.kind, 'sd-frag-k', 'start');
      if (f.guard) txt(g, f.x1 + f.tab + 10, f.y0 + 16, f.guard, 'sd-guard', 'start');
      f.seps.forEach(s => {
        el('line', { x1: f.x1, x2: f.x2, y1: s.y, y2: s.y, class: 'sd-sep' }, g);
        if (s.guard) txt(g, f.x1 + 12, s.y + 17, s.guard, 'sd-guard', 'start');
      });
      items.push({ type: 'frag', y: f.y0, g, rect: r, h: f.y1 - f.y0, data: f });
    });
    // lifelines + heads
    lay.parts.forEach(p => {
      const y0 = p.headY + p.h;
      const y1 = p.destroyY || lay.bottom;
      const line = el('line', { x1: p.cx, x2: p.cx, y1: y0, y2: y1, class: 'sd-life sd-c' + (p.index % 6) }, gLife);
      const head = drawHead(gHead, p, p.headY);
      items.push({ type: 'life', y: p.created ? p.createY : 0, line, y0, y1, head, part: p });
    });
    // activations
    lay.acts.forEach(a => {
      const x = a.part.cx + a.depth * L.nest - L.barW / 2;
      const r = el('rect', { x, y: a.y0, width: L.barW, height: Math.max(4, a.y1 - a.y0), rx: 2.5, class: 'sd-act sd-c' + (a.part.index % 6), 'data-y': a.y0 }, gAct);
      items.push({ type: 'act', y: a.y0, rect: r, h: a.y1 - a.y0 });
    });
    // messages
    lay.msgs.forEach((m, i) => {
      const g = el('g', { class: 'sd-msg sd-m-' + m.kind + (m.create ? ' sd-m-create' : '') + (m.self ? ' sd-m-self' : ''), 'data-y': m.y, 'data-i': i }, gMsg);
      const hit = el('path', { d: m.path, class: 'sd-hit' }, g);
      const p = el('path', { d: m.path, class: 'sd-line' }, g);
      arrowHead(g, m);
      if (m.label) {
        const lw = textW(m.label, LABEL_FONT);
        const bx = m.anchor === 'middle' ? m.lx - lw / 2 - 4 : m.lx - 4;
        el('rect', { x: bx, y: m.ly - 12, width: lw + 8, height: 16, rx: 4, class: 'sd-label-bg' }, g);
        txt(g, m.lx, m.ly, m.label, 'sd-label', m.anchor);
      }
      const title = el('title', null, g); title.textContent = `${m.from.label} → ${m.to.label}: ${m.label || ''} (${m.create ? 'create' : m.kind})`;
      m.g = g; m.pathEl = p;
      items.push({ type: 'msg', y: m.y, g, m });
    });
    // destroys
    lay.destroys.forEach(d => {
      const g = el('g', { class: 'sd-destroy', 'data-y': d.y }, gMsg);
      el('path', { d: `M${d.part.cx - 9},${d.y - 9} l18,18 M${d.part.cx + 9},${d.y - 9} l-18,18`, class: 'sd-x' }, g);
      items.push({ type: 'destroy', y: d.y, g });
    });
    // notes
    lay.notes.forEach(n => {
      const g = el('g', { class: 'sd-note', 'data-y': n.y }, gMsg);
      el('path', { d: `M${n.x1},${n.y} H${n.x2 - 9} L${n.x2},${n.y + 9} V${n.y + n.h} H${n.x1} Z M${n.x2 - 9},${n.y} V${n.y + 9} H${n.x2}`, class: 'sd-note-box' }, g);
      txt(g, (n.x1 + n.x2) / 2 - 3, n.y + 18, n.text, 'sd-note-t');
      items.push({ type: 'note', y: n.y, g });
    });
    // now line + traveller
    const now = el('g', { class: 'sd-now' }, gTop);
    const nowLine = el('line', { x1: -lay.shift, x2: lay.width, y1: 0, y2: 0 }, now);
    const trail = [];
    for (let k = 0; k < 7; k++) trail.push(el('circle', { r: 5 - k * .55, class: 'sd-trail', cx: -50, cy: -50, style: 'opacity:0' }, gTop));
    const dot = el('circle', { r: 6, class: 'sd-dot', cx: -50, cy: -50 }, gTop);
    const dotGlow = el('circle', { r: 14, class: 'sd-dot-glow', cx: -50, cy: -50 }, gTop);
    const ripple = (x, y, kind) => {
      if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      const c = el('circle', { cx: x, cy: y, r: 4, class: 'sd-ripple sd-dk-' + kind }, gTop);
      if (c.animate) c.animate([{ r: 4, opacity: .7 }, { r: 26, opacity: 0 }], { duration: 650, easing: 'cubic-bezier(.2,.8,.2,1)' }).onfinish = () => c.remove(); else c.remove();
    };

    target.innerHTML = '';
    target.appendChild(svg);

    const api = {
      svg, model, layout: lay, items, errors: model.errors,
      steps: lay.steps,
      minT: lay.firstY, maxT: lay.bottom,
      t: Infinity,
      setTime(t) {
        api.t = t;
        const done = t >= lay.bottom - 1;
        svg.classList.toggle('sd-timed', !done);
        now.style.opacity = done ? 0 : 1;
        if (!done) { nowLine.setAttribute('y1', t); nowLine.setAttribute('y2', t); }
        items.forEach(it => {
          if (it.type === 'msg' || it.type === 'destroy' || it.type === 'note') {
            const future = it.y > t + 0.5;
            it.g.classList.toggle('sd-future', future);
            if (it.type === 'msg') it.g.classList.toggle('sd-current', !done && !future && it.y > t - 30);
          } else if (it.type === 'act') {
            const h = Math.max(0, Math.min(it.h, t - it.y));
            it.rect.setAttribute('height', done ? it.h : h);
            it.rect.style.opacity = h <= 0 && !done ? 0 : 1;
          } else if (it.type === 'frag') {
            const h = Math.max(0, Math.min(it.h, t - it.y));
            it.g.classList.toggle('sd-future', h <= 0 && !done);
            it.rect.setAttribute('height', done ? it.h : Math.max(h, 0.01));
            it.g.querySelectorAll('line,text').forEach(n => {
              const ny = parseFloat(n.getAttribute('y1') || n.getAttribute('y')) - 14;
              n.style.opacity = done || ny <= t ? 1 : 0;
            });
          } else if (it.type === 'life') {
            const visibleHead = done || it.y <= t + 0.5;
            it.head.classList.toggle('sd-future', !visibleHead);
            const y2 = done ? it.y1 : Math.max(it.y0, Math.min(it.y1, t));
            it.line.setAttribute('y2', y2);
            it.line.style.opacity = visibleHead ? 1 : 0;
          }
        });
      },
      travel(m, ms) {
        return new Promise(res => {
          const len = m.pathEl.getTotalLength();
          const start = performance.now();
          dot.classList.add('on'); dotGlow.classList.add('on');
          dot.setAttribute('class', 'sd-dot on sd-dk-' + (m.create ? 'create' : m.kind));
          dotGlow.setAttribute('class', 'sd-dot-glow on sd-dk-' + (m.create ? 'create' : m.kind));
          const hist = [];
          const kind = m.create ? 'create' : m.kind;
          trail.forEach(t => t.setAttribute('class', 'sd-trail sd-dk-' + kind));
          const tick = now2 => {
            if (api._cancel) { hide(); return res(false); }
            const k = Math.min(1, (now2 - start) / ms);
            const e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
            const pt = m.pathEl.getPointAtLength(e * len);
            dot.setAttribute('cx', pt.x); dot.setAttribute('cy', pt.y);
            dotGlow.setAttribute('cx', pt.x); dotGlow.setAttribute('cy', pt.y);
            hist.unshift([pt.x, pt.y]); if (hist.length > 22) hist.pop();
            trail.forEach((t, i) => { const h = hist[Math.min(hist.length - 1, (i + 1) * 3)]; t.setAttribute('cx', h[0]); t.setAttribute('cy', h[1]); t.style.opacity = (0.55 - i * 0.07).toFixed(2); });
            if (k < 1) requestAnimationFrame(tick); else {
              hide(); ripple(pt.x, pt.y, kind);
              const tgt = api.items.find(it => it.type === 'life' && it.part === m.to);
              if (tgt && tgt.head.animate) tgt.head.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(-4px)' }, { transform: 'translateY(0)' }], { duration: 380, easing: 'ease-out' });
              res(true);
            }
          };
          const hide = () => { trail.forEach(t => t.style.opacity = 0); dot.classList.remove('on'); dotGlow.classList.remove('on'); dot.setAttribute('class', 'sd-dot'); dotGlow.setAttribute('class', 'sd-dot-glow'); };
          requestAnimationFrame(tick);
        });
      }
    };
    return api;
  }

  /* ---------- Player: wraps a diagram with play / step controls ---------- */
  const reduced = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function Player(host, src, opts) {
    opts = opts || {};
    this.host = host; this.opts = opts;
    this.speed = opts.speed || 1;
    this.stage = host.querySelector('.sd-stage') || host;
    this.onStep = opts.onStep || null;
    this.load(src);
  }
  Player.prototype.load = function (src) {
    this.stop();
    this.d = render(this.stage, src, this.opts);
    this.idx = -1;
    this.d.setTime(Infinity);
    if (this.onStep) this.onStep(-1, null, this);
    return this.d;
  };
  Player.prototype.stop = function () { if (this.d) this.d._cancel = true; this.playing = false; this._emitState(); };
  Player.prototype._emitState = function () { if (this.opts.onState) this.opts.onState(this.playing, this); };
  Player.prototype.reset = function () { this.stop(); this.idx = -1; this.d.setTime(this.d.minT); if (this.onStep) this.onStep(-1, null, this); };
  Player.prototype.showAll = function () { this.stop(); this.idx = this.d.steps.length - 1; this.d.setTime(Infinity); if (this.onStep) this.onStep(this.idx, null, this); };
  Player.prototype._animateT = function (from, to, ms) {
    const d = this.d;
    return new Promise(res => {
      if (reduced() || ms <= 0) { d.setTime(to); return res(true); }
      const st = performance.now();
      const tick = n => {
        if (d._cancel) return res(false);
        const k = Math.min(1, (n - st) / ms);
        d.setTime(from + (to - from) * k);
        if (k < 1) requestAnimationFrame(tick); else res(true);
      };
      requestAnimationFrame(tick);
    });
  };
  Player.prototype.goto = async function (i, animate) {
    const d = this.d; const steps = d.steps;
    if (i < 0) { this.reset(); return; }
    if (i >= steps.length) { this.showAll(); return; }
    const prevT = this.idx >= 0 && isFinite(d.t) ? d.t : (isFinite(d.t) ? d.t : d.minT);
    const step = steps[i];
    const tgt = step.y + 4;
    this.idx = i;
    if (this.onStep) this.onStep(i, step.item, this);
    if (!animate || reduced()) { d.setTime(tgt); return true; }
    const fromT = Math.min(prevT, tgt);
    const ok = await this._animateT(fromT, step.y - 1, Math.max(120, (step.y - 1 - fromT) * 3 / this.speed));
    if (!ok) return false;
    if (step.item && step.item.pathEl) {
      d.setTime(step.y - 1);
      step.item.g.classList.add('sd-flying');
      const len = step.item.pathEl.getTotalLength();
      const ok2 = await d.travel(step.item, Math.max(380, Math.min(900, len * 2.2)) / this.speed);
      step.item.g.classList.remove('sd-flying');
      if (!ok2) return false;
    }
    d.setTime(tgt);
    return true;
  };
  Player.prototype.next = function () { this.stop(); this.d._cancel = false; return this.goto(Math.min(this.idx + 1, this.d.steps.length - 1), true); };
  Player.prototype.prev = function () { this.stop(); this.d._cancel = false; return this.goto(this.idx - 1, false); };
  Player.prototype.play = async function () {
    if (this.playing) { this.stop(); return; }
    const d = this.d;
    d._cancel = false; this.playing = true; this._emitState();
    if (this.idx >= d.steps.length - 1 || !isFinite(d.t)) { this.idx = -1; d.setTime(d.minT); await new Promise(r => setTimeout(r, 250)); }
    while (this.playing && this.idx < d.steps.length - 1) {
      const ok = await this.goto(this.idx + 1, true);
      if (!ok || !this.playing) break;
      await new Promise(r => setTimeout(r, (this.opts.dwell || 380) / this.speed));
    }
    if (this.playing && this.idx >= d.steps.length - 1) {
      await this._animateT(d.t, d.maxT, 300);
      d.setTime(Infinity);
    }
    this.playing = false; this._emitState();
  };

  /* ---------- simple model queries (used by the exercise self-checks) ---------- */
  function query(model) {
    const msgs = model.stmts.filter(s => s.type === 'msg');
    const lc = s => (s || '').toLowerCase();
    const findPart = name => model.parts.find(p => lc(p.id) === lc(name) || lc(p.label) === lc(name) || lc(p.label).replace(/\s+/g, '') === lc(name).replace(/\s+/g, ''));
    const q = {
      model, msgs,
      has: name => !!findPart(name),
      kindOf: name => (findPart(name) || {}).kind,
      msg: (from, to, kind, labelRe) => msgs.some(m => {
        const pf = model.partMap[m.from], pt = model.partMap[m.to];
        const okF = !from || pf === findPart(from);
        const okT = !to || pt === findPart(to);
        const okK = !kind || (kind === 'create' ? m.create : m.kind === kind);
        const okL = !labelRe || labelRe.test(m.label || '');
        return okF && okT && okK && okL;
      }),
      frag: (kind) => model.stmts.filter(s => s.type === 'fragStart' && s.kind === kind),
      fragBranches: (kind) => {
        // number of branches of first fragment of kind
        let depth = 0, inside = false, count = 0;
        for (const s of model.stmts) {
          if (s.type === 'fragStart') { if (!inside && s.kind === kind) { inside = true; count = 1; depth = 0; continue; } if (inside) depth++; }
          else if (s.type === 'fragSep' && inside && depth === 0) count++;
          else if (s.type === 'fragEnd' && inside) { if (depth === 0) return count; depth--; }
        }
        return count;
      },
      nested: (outer, inner) => {
        const st = [];
        for (const s of model.stmts) {
          if (s.type === 'fragStart') { if (s.kind === inner && st.includes(outer)) return true; st.push(s.kind); }
          else if (s.type === 'fragEnd') st.pop();
        }
        return false;
      },
      msgInside: (fragKind, from, to, kind) => {
        const st = [];
        for (const s of model.stmts) {
          if (s.type === 'fragStart') st.push(s.kind);
          else if (s.type === 'fragEnd') st.pop();
          else if (s.type === 'msg' && st.includes(fragKind)) {
            const pf = model.partMap[s.from], pt = model.partMap[s.to];
            if ((!from || pf === findPart(from)) && (!to || pt === findPart(to)) && (!kind || s.kind === kind)) return true;
          }
        }
        return false;
      },
      destroyed: name => model.stmts.some(s => s.type === 'destroy' && model.partMap[s.who] === findPart(name)),
      created: name => { const p = findPart(name); return !!(p && p.createdBy); }
    };
    return q;
  }

  global.SeqDiag = { parse, render, Player, query, version: '1.0' };
})(window);
