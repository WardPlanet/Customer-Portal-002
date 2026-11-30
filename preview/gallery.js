(function () {
  'use strict';

  var root = document.documentElement;
  var DOC_PATH = 'design/current';
  var LS_KEY = 'wiki-style-preview-v1';

  // ---- What can be changed ----
  var COLOR_TOKENS = [
    ['Brand', [
      ['--accent', 'Main blue', 'Buttons, links, selected tabs'],
      ['--accent-text', 'Blue text', 'Blue used for small text'],
      ['--accent-soft', 'Soft blue fill', 'Selected chips, the pale sky blue'],
      ['--navy', 'Navy', 'Headings and table headers'],
      ['--icon-blue', 'Focus and icon blue', 'The focus ring and icons']
    ]],
    ['Surfaces and text', [
      ['--bg', 'Page background', ''],
      ['--surface', 'Cards and panels', ''],
      ['--surface-muted', 'Muted surface', 'Table headers, code, wells'],
      ['--border', 'Light border', ''],
      ['--border-strong', 'Strong border', 'Inputs and buttons'],
      ['--text', 'Text', ''],
      ['--text-muted', 'Muted text', ''],
      ['--text-faint', 'Faint text', 'Hints and labels']
    ]],
    ['Status colours', [
      ['--live-bg', 'Live fill', ''],
      ['--live-ink', 'Live text', ''],
      ['--success', 'Success green', 'Approve buttons, live bar'],
      ['--warn-bg', 'Yellow fill', 'Notes, expiring'],
      ['--warn-ink', 'Yellow text', ''],
      ['--warn-icon', 'Warning icon', ''],
      ['--danger', 'Red', 'Expired, delete, errors'],
      ['--danger-soft', 'Red fill', ''],
      ['--mark-bg', 'Search highlight', '']
    ]]
  ];

  var PX_TOKENS = [
    ['Corners', [
      ['--radius-sm', 'Small corners', 'Chips, small buttons', 0, 16],
      ['--radius-md', 'Medium corners', 'Inputs, rows', 0, 20],
      ['--radius-card', 'Card corners', 'Cards, bars, panels', 0, 28],
      ['--radius-dialog', 'Dialog corners', '', 0, 32]
    ]],
    ['Type sizes', [
      ['--fs-xs', 'Extra small', 'Captions, badges', 9, 16],
      ['--fs-md', 'Body', 'Most of the interface', 11, 20],
      ['--fs-lg', 'Large body', 'Bylines', 12, 22],
      ['--fs-xl', 'Larger body', '', 13, 24],
      ['--fs-2xl', 'Card heading', '', 14, 28],
      ['--fs-3xl', 'Section heading', '', 16, 34],
      ['--fs-4xl', 'Page title', '', 18, 44]
    ]]
  ];

  var NUM_TOKENS = [
    ['Line heights', [
      ['--lh-tight', 'Tight', 'Headings', 1, 1.8, 0.01],
      ['--lh-normal', 'Normal', 'Interface text', 1, 2, 0.01],
      ['--lh-relaxed', 'Relaxed', 'Reading text', 1, 2.2, 0.01],
      ['--dim', 'Dimmed things', 'Read-only panels, 1 is solid', 0.2, 1, 0.01]
    ]]
  ];

  var SPACE_TOKENS = ['--space-1', '--space-2', '--space-3', '--space-4', '--space-5', '--space-6'];

  var SANS = [
    ['Inter', '"Inter", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif', 'Inter:wght@400;600;700'],
    ['Open Sans', '"Open Sans", system-ui, sans-serif', 'Open+Sans:wght@400;600;700'],
    ['Roboto', '"Roboto", system-ui, sans-serif', 'Roboto:wght@400;500;700'],
    ['Lato', '"Lato", system-ui, sans-serif', 'Lato:wght@400;700'],
    ['Source Sans 3', '"Source Sans 3", system-ui, sans-serif', 'Source+Sans+3:wght@400;600;700'],
    ['Nunito Sans', '"Nunito Sans", system-ui, sans-serif', 'Nunito+Sans:wght@400;600;700'],
    ['DM Sans', '"DM Sans", system-ui, sans-serif', 'DM+Sans:wght@400;500;700'],
    ['Work Sans', '"Work Sans", system-ui, sans-serif', 'Work+Sans:wght@400;600;700'],
    ['System font', 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif', '']
  ];
  var SERIF = [
    ['Source Serif 4', '"Source Serif 4", Georgia, "Times New Roman", serif', 'Source+Serif+4:wght@500;600'],
    ['Merriweather', '"Merriweather", Georgia, serif', 'Merriweather:wght@400;700'],
    ['Lora', '"Lora", Georgia, serif', 'Lora:wght@500;600'],
    ['Playfair Display', '"Playfair Display", Georgia, serif', 'Playfair+Display:wght@500;600'],
    ['PT Serif', '"PT Serif", Georgia, serif', 'PT+Serif:wght@400;700'],
    ['Libre Baskerville', '"Libre Baskerville", Georgia, serif', 'Libre+Baskerville:wght@400;700'],
    ['Georgia', 'Georgia, "Times New Roman", serif', ''],
    ['Use the sans for titles', 'var(--pv-sans)', '']
  ];

  // ---- State ----
  var state = freshState();
  function freshState() {
    return { colors: {}, nums: {}, space: 1, sans: 'Inter', serif: 'Source Serif 4', theme: 'device', notes: {} };
  }
  var defaults = { colors: {}, nums: {}, space: {} };
  var statusEl = document.getElementById('pv-status');
  var controlRows = {};   // token -> row element, for the changed dot

  function setStatus(text) { statusEl.textContent = text; }
  function isDark() {
    if (root.getAttribute('data-theme') === 'dark') return true;
    if (root.getAttribute('data-theme') === 'light') return false;
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  }

  // ---- Reading the style sheet's own values ----
  function rawToken(name) { return getComputedStyle(root).getPropertyValue(name).trim(); }

  // Every colour in the sheet is a hex, an rgb() or a "light-dark(a, b)" pair. A probe element turns any of them into plain hex.
  var probe = document.createElement('span');
  probe.style.cssText = 'position:absolute;visibility:hidden;pointer-events:none;';
  document.body.appendChild(probe);
  function toHex(css) {
    probe.style.color = '';
    probe.style.color = css;
    var rgb = getComputedStyle(probe).color;
    var m = rgb.match(/[\d.]+/g);
    if (!m || m.length < 3) return null;
    return '#' + [0, 1, 2].map(function (i) { return ('0' + Math.round(parseFloat(m[i])).toString(16)).slice(-2); }).join('');
  }
  function splitPair(raw) {
    var m = raw.match(/^light-dark\(\s*([^,]+(?:\([^)]*\))?[^,]*),\s*(.+)\)$/);
    if (m) return [m[1].trim(), m[2].trim()];
    return [raw, raw];
  }
  function readColor(name) {
    var raw = rawToken(name);
    if (!raw) return null;
    var pair = splitPair(raw);
    function resolve(part, scheme) {
      probe.style.colorScheme = scheme;
      probe.style.color = '';
      probe.style.color = part.indexOf('var(') >= 0 ? part : part;
      var hex = toHex(part);
      return hex;
    }
    var light = resolve(pair[0], 'light');
    var dark = resolve(pair[1], 'dark');
    probe.style.colorScheme = '';
    if (!light || !dark) return null;
    return { light: light, dark: dark };
  }
  function readNumber(name) { return parseFloat(rawToken(name)); }

  // ---- Applying ----
  function applyColor(name) {
    var v = state.colors[name];
    if (v) root.style.setProperty(name, 'light-dark(' + v.light + ', ' + v.dark + ')');
    else root.style.removeProperty(name);
  }
  function applyNum(name, unit) {
    if (state.nums[name] === undefined) root.style.removeProperty(name);
    else root.style.setProperty(name, state.nums[name] + (unit || ''));
  }
  function applySpace() {
    SPACE_TOKENS.forEach(function (name) {
      if (state.space === 1) root.style.removeProperty(name);
      else root.style.setProperty(name, Math.round(defaults.space[name] * state.space * 10) / 10 + 'px');
    });
  }
  function loadFont(spec) {
    if (!spec[2]) return;
    var id = 'pv-font-' + spec[2].split(':')[0];
    if (document.getElementById(id)) return;
    var link = document.createElement('link');
    link.id = id; link.rel = 'stylesheet';
    link.href = 'https://fonts.googleapis.com/css2?family=' + spec[2] + '&display=swap';
    document.head.appendChild(link);
  }
  function findFont(list, name) { for (var i = 0; i < list.length; i++) if (list[i][0] === name) return list[i]; return list[0]; }
  function applyFonts() {
    var sans = findFont(SANS, state.sans), serif = findFont(SERIF, state.serif);
    loadFont(sans); loadFont(serif);
    if (state.sans === 'Inter') root.style.removeProperty('--pv-sans'); else root.style.setProperty('--pv-sans', sans[1]);
    if (state.serif === 'Source Serif 4') root.style.removeProperty('--font-serif'); else root.style.setProperty('--font-serif', serif[1]);
  }
  function applyTheme() {
    if (state.theme === 'device') root.removeAttribute('data-theme'); else root.setAttribute('data-theme', state.theme);
    Array.prototype.forEach.call(document.querySelectorAll('[data-theme-choice]'), function (b) {
      b.setAttribute('aria-pressed', String(b.getAttribute('data-theme-choice') === state.theme));
    });
  }
  function applyAll() {
    Object.keys(defaults.colors).forEach(applyColor);
    Object.keys(defaults.nums).forEach(function (n) { applyNum(n, defaults.nums[n].unit); });
    applySpace(); applyFonts(); applyTheme();
    refreshControls(); refreshSwatches(); refreshPxLabels(); refreshExport();
  }

  // ---- Building the controls ----
  var controls = document.getElementById('pv-controls');

  function ctlRow(token, label, hint) {
    var row = document.createElement('div');
    row.className = 'pv-ctl';
    var lab = document.createElement('div');
    lab.className = 'pv-ctl-label';
    lab.textContent = label;
    if (hint) { var s = document.createElement('small'); s.textContent = hint; lab.appendChild(s); }
    var inputs = document.createElement('div');
    inputs.className = 'pv-ctl-inputs';
    row.appendChild(lab); row.appendChild(inputs);
    controlRows[token] = row;
    return { row: row, inputs: inputs };
  }
  function resetButton(onClick) {
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'pv-reset-one'; b.textContent = 'Reset';
    b.addEventListener('click', onClick);
    return b;
  }
  function group(title, open) {
    var d = document.createElement('details');
    if (open) d.open = true;
    var s = document.createElement('summary'); s.textContent = title;
    d.appendChild(s);
    controls.appendChild(d);
    return d;
  }

  function buildColor(parent, token, label, hint) {
    var def = readColor(token);
    if (!def) return;
    defaults.colors[token] = def;
    var c = ctlRow(token, label, hint);
    var mk = function (scheme) {
      var tag = document.createElement('span'); tag.className = 'pv-ctl-tag'; tag.textContent = scheme === 'light' ? 'Light' : 'Dark';
      var inp = document.createElement('input'); inp.type = 'color'; inp.value = def[scheme];
      inp.setAttribute('aria-label', label + ', ' + scheme);
      inp.dataset.scheme = scheme;
      inp.addEventListener('input', function () {
        var cur = state.colors[token] || { light: def.light, dark: def.dark };
        cur[scheme] = inp.value;
        state.colors[token] = cur;
        applyColor(token); afterChange();
      });
      c.inputs.appendChild(tag); c.inputs.appendChild(inp);
    };
    mk('light'); mk('dark');
    c.inputs.appendChild(resetButton(function () { delete state.colors[token]; applyColor(token); refreshControls(); afterChange(); }));
    parent.appendChild(c.row);
  }

  function buildRange(parent, token, label, hint, min, max, step, unit, store) {
    var def = readNumber(token);
    if (isNaN(def)) return;
    defaults.nums[token] = { value: def, unit: unit };
    var c = ctlRow(token, label, hint);
    var inp = document.createElement('input');
    inp.type = 'range'; inp.min = min; inp.max = max; inp.step = step; inp.value = def;
    inp.setAttribute('aria-label', label);
    var out = document.createElement('output'); out.textContent = def + (unit || '');
    inp.addEventListener('input', function () {
      var v = parseFloat(inp.value);
      if (v === def) delete state.nums[token]; else state.nums[token] = v;
      out.textContent = v + (unit || '');
      applyNum(token, unit); afterChange();
    });
    c.inputs.appendChild(inp); c.inputs.appendChild(out);
    c.inputs.appendChild(resetButton(function () { delete state.nums[token]; applyNum(token, unit); refreshControls(); afterChange(); }));
    c.row._input = inp; c.row._out = out; c.row._def = def; c.row._unit = unit;
    parent.appendChild(c.row);
  }

  function buildSelect(parent, label, hint, list, key) {
    var c = ctlRow('font-' + key, label, hint);
    var sel = document.createElement('select');
    sel.setAttribute('aria-label', label);
    list.forEach(function (f) { var o = document.createElement('option'); o.value = f[0]; o.textContent = f[0]; sel.appendChild(o); });
    sel.addEventListener('change', function () { state[key] = sel.value; applyFonts(); afterChange(); });
    c.row._select = sel; c.row._key = key;
    c.inputs.appendChild(sel);
    parent.appendChild(c.row);
  }

  function buildSpace(parent) {
    SPACE_TOKENS.forEach(function (n) { defaults.space[n] = readNumber(n); });
    var c = ctlRow('space', 'Spacing', 'Gaps and padding everywhere, 1 is as designed');
    var inp = document.createElement('input');
    inp.type = 'range'; inp.min = 0.6; inp.max = 1.6; inp.step = 0.05; inp.value = 1;
    inp.setAttribute('aria-label', 'Spacing scale');
    var out = document.createElement('output'); out.textContent = '1×';
    inp.addEventListener('input', function () { state.space = parseFloat(inp.value); out.textContent = state.space + '×'; applySpace(); afterChange(); });
    c.inputs.appendChild(inp); c.inputs.appendChild(out);
    c.inputs.appendChild(resetButton(function () { state.space = 1; applySpace(); refreshControls(); afterChange(); }));
    c.row._input = inp; c.row._out = out; c.row._space = true;
    parent.appendChild(c.row);
  }

  function build() {
    var g = group('Fonts', true);
    buildSelect(g, 'Interface font', 'Buttons, body text, labels', SANS, 'sans');
    buildSelect(g, 'Page title font', 'Titles on a live page', SERIF, 'serif');
    COLOR_TOKENS.forEach(function (grp, i) {
      var d = group('Colours: ' + grp[0], i === 0);
      grp[1].forEach(function (t) { buildColor(d, t[0], t[1], t[2]); });
    });
    PX_TOKENS.forEach(function (grp) {
      var d = group(grp[0], grp[0] === 'Corners');
      grp[1].forEach(function (t) { buildRange(d, t[0], t[1], t[2], t[3], t[4], 1, 'px'); });
    });
    NUM_TOKENS.forEach(function (grp) {
      var d = group(grp[0], false);
      grp[1].forEach(function (t) { buildRange(d, t[0], t[1], t[2], t[3], t[4], t[5], ''); });
    });
    var sp = group('Spacing', false);
    buildSpace(sp);
  }

  function refreshControls() {
    Object.keys(controlRows).forEach(function (token) {
      var row = controlRows[token], changed = false;
      if (state.colors[token]) {
        changed = true;
        Array.prototype.forEach.call(row.querySelectorAll('input[type=color]'), function (i) { i.value = state.colors[token][i.dataset.scheme]; });
      } else if (defaults.colors[token]) {
        Array.prototype.forEach.call(row.querySelectorAll('input[type=color]'), function (i) { i.value = defaults.colors[token][i.dataset.scheme]; });
      }
      if (row._input && !row._space) {
        var v = state.nums[token] !== undefined ? state.nums[token] : row._def;
        row._input.value = v; row._out.textContent = v + (row._unit || '');
        changed = state.nums[token] !== undefined;
      }
      if (row._space) {
        row._input.value = state.space; row._out.textContent = state.space + '×';
        changed = state.space !== 1;
      }
      if (row._select) {
        row._select.value = state[row._key];
        changed = state[row._key] !== (row._key === 'sans' ? 'Inter' : 'Source Serif 4');
      }
      row.classList.toggle('is-changed', changed);
    });
  }

  // ---- Swatches and type labels ----
  function refreshSwatches() {
    var box = document.getElementById('pv-swatches');
    box.textContent = '';
    COLOR_TOKENS.forEach(function (grp) {
      grp[1].forEach(function (t) {
        if (!defaults.colors[t[0]]) return;
        var d = document.createElement('div'); d.className = 'pv-swatch';
        var i = document.createElement('i'); i.style.background = 'var(' + t[0] + ')';
        var s = document.createElement('span'); s.textContent = t[1];
        d.appendChild(i); d.appendChild(s); box.appendChild(d);
      });
    });
  }
  function refreshPxLabels() {
    Array.prototype.forEach.call(document.querySelectorAll('[data-px]'), function (el) {
      el.textContent = rawToken(el.getAttribute('data-px')) || '';
    });
  }

  // ---- Export ----
  function changedList() {
    var out = [];
    Object.keys(state.colors).forEach(function (n) {
      var d = defaults.colors[n], c = state.colors[n];
      var label = n.replace('--', '');
      if (c.light !== d.light) out.push('Colour ' + label + ' (light): ' + d.light + ' to ' + c.light);
      if (c.dark !== d.dark) out.push('Colour ' + label + ' (dark): ' + d.dark + ' to ' + c.dark);
    });
    Object.keys(state.nums).forEach(function (n) { out.push(n.replace('--', '') + ': ' + defaults.nums[n].value + (defaults.nums[n].unit || '') + ' to ' + state.nums[n] + (defaults.nums[n].unit || '')); });
    if (state.space !== 1) out.push('Spacing scale: ' + state.space + '× the current spacing');
    if (state.sans !== 'Inter') out.push('Interface font: ' + state.sans);
    if (state.serif !== 'Source Serif 4') out.push('Page title font: ' + state.serif);
    return out;
  }
  function buildExport() {
    var lines = [], list = changedList();
    lines.push('WIKI STYLE CHANGES');
    lines.push('');
    lines.push(list.length ? 'Changes (' + list.length + ')' : 'No settings changed.');
    list.forEach(function (l) { lines.push('  - ' + l); });
    var css = [];
    Object.keys(state.colors).forEach(function (n) { var c = state.colors[n]; css.push('  ' + n + ': light-dark(' + c.light + ', ' + c.dark + ');'); });
    Object.keys(state.nums).forEach(function (n) { css.push('  ' + n + ': ' + state.nums[n] + (defaults.nums[n].unit || '') + ';'); });
    SPACE_TOKENS.forEach(function (n) { if (state.space !== 1) css.push('  ' + n + ': ' + Math.round(defaults.space[n] * state.space * 10) / 10 + 'px;'); });
    if (state.sans !== 'Inter') css.push('  /* interface font */ font-family: ' + findFont(SANS, state.sans)[1] + ';');
    if (state.serif !== 'Source Serif 4') css.push('  --font-serif: ' + findFont(SERIF, state.serif)[1] + ';');
    if (css.length) { lines.push(''); lines.push('CSS to apply'); lines.push(':root {'); css.forEach(function (l) { lines.push(l); }); lines.push('}'); }
    var notes = Object.keys(state.notes).filter(function (k) { return state.notes[k].trim(); });
    if (notes.length) {
      lines.push(''); lines.push('NOTES');
      notes.forEach(function (k) { lines.push(''); lines.push(k.charAt(0).toUpperCase() + k.slice(1) + ': ' + state.notes[k].trim()); });
    }
    return lines.join('\n');
  }
  function refreshExport() { document.getElementById('pv-export-text').value = buildExport(); }

  // ---- Saving ----
  var dbDoc = null, saveTimer = null, saving = false, dirty = false;
  function serialise() { return JSON.parse(JSON.stringify(state)); }
  function afterChange() { refreshSwatches(); refreshExport(); dirty = true; clearTimeout(saveTimer); saveTimer = setTimeout(save, 800); setStatus('Saving…'); }
  function save() {
    if (saving) { saveTimer = setTimeout(save, 400); return; }
    var snap = serialise(); dirty = false;
    try { localStorage.setItem(LS_KEY, JSON.stringify(snap)); } catch (e) {}
    if (!dbDoc) { setStatus('Saved in this browser only.'); return; }
    saving = true;
    dbDoc.set({ data: JSON.stringify(snap), exported: buildExport(), updatedAt: new Date().toISOString() }).then(function () {
      saving = false; setStatus(dirty ? 'Saving…' : 'All changes saved.');
    }, function () {
      saving = false; setStatus('Could not save to the shared copy. Your changes are kept in this browser; use Export changes to send them.');
    });
  }
  function adopt(saved) {
    if (!saved) return;
    state = freshState();
    ['colors', 'nums', 'notes'].forEach(function (k) { if (saved[k] && typeof saved[k] === 'object') state[k] = saved[k]; });
    if (typeof saved.space === 'number') state.space = saved.space;
    if (saved.sans) state.sans = saved.sans;
    if (saved.serif) state.serif = saved.serif;
    if (saved.theme) state.theme = saved.theme;
    Array.prototype.forEach.call(document.querySelectorAll('[data-note]'), function (t) { t.value = state.notes[t.getAttribute('data-note')] || ''; });
    applyAll();
  }
  function loadSaved() {
    var local = null;
    try { local = JSON.parse(localStorage.getItem(LS_KEY) || 'null'); } catch (e) {}
    if (local) adopt(local);
    var cl = window.claude;
    if (!cl || !cl.use) { setStatus(local ? 'Restored from this browser.' : 'Changes save in this browser.'); return; }
    cl.use('db').then(function (db) {
      if (!db) { setStatus(local ? 'Restored from this browser.' : 'Changes save in this browser.'); return null; }
      dbDoc = db.doc(DOC_PATH);
      return dbDoc.get().then(function (snap) {
        var data = snap && (snap.data ? (typeof snap.data === 'function' ? snap.data() : snap.data) : null);
        var raw = data && data.data;
        if (raw) { try { adopt(JSON.parse(raw)); } catch (e) {} setStatus('Your saved changes are loaded.'); }
        else setStatus(local ? 'Restored from this browser.' : 'Ready. Changes save automatically.');
      });
    }).catch(function () { setStatus(local ? 'Restored from this browser.' : 'Changes save in this browser.'); });
  }

  // ---- Wiring ----
  Array.prototype.forEach.call(document.querySelectorAll('[data-theme-choice]'), function (b) {
    b.addEventListener('click', function () { state.theme = b.getAttribute('data-theme-choice'); applyTheme(); afterChange(); });
  });
  Array.prototype.forEach.call(document.querySelectorAll('[data-note]'), function (t) {
    t.addEventListener('input', function () { state.notes[t.getAttribute('data-note')] = t.value; afterChange(); });
  });
  document.getElementById('pv-reset-all').addEventListener('click', function () {
    if (!window.confirm('Put every setting back to the original design? Your notes are kept.')) return;
    var notes = state.notes, theme = state.theme;
    state = freshState(); state.notes = notes; state.theme = theme;
    applyAll(); afterChange();
  });
  document.getElementById('pv-export-open').addEventListener('click', function () {
    var el = document.getElementById('export');
    refreshExport(); el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  document.getElementById('pv-copy').addEventListener('click', function () {
    var ta = document.getElementById('pv-export-text'), st = document.getElementById('pv-copy-status');
    refreshExport();
    function fallback() { ta.focus(); ta.select(); st.textContent = 'Press Ctrl+C (or Cmd+C) to copy.'; }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(ta.value).then(function () { st.textContent = 'Copied.'; }, fallback);
    } else fallback();
  });
  // Keep the page's own links and forms from doing anything.
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('.pv-gallery a'); if (a) e.preventDefault();
  });
  Array.prototype.forEach.call(document.querySelectorAll('.pv-gallery .lib-bar-head'), function (b) {
    b.addEventListener('click', function () { b.setAttribute('aria-expanded', b.getAttribute('aria-expanded') === 'true' ? 'false' : 'true'); });
  });

  build();
  refreshSwatches(); refreshPxLabels(); refreshExport();
  loadSaved();
})();
