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
      ['--border', 'Lines and outlines', ''],
      ['--text', 'Text', ''],
      ['--text-muted', 'Muted text', '']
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
    return { palette: {}, assign: {}, elements: {}, nums: {}, space: 1, sans: 'Inter', serif: 'Source Serif 4', theme: 'device', notes: {} };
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
  // A colour setting takes the colour of one palette swatch (its own, unless the designer picked another). The palette swatch itself can be recoloured.
  function ownKey(token) { return defaults.colors[token].light; }
  function paletteHex(key) { return state.palette[key] || key; }
  function effective(token) { return paletteHex(state.assign[token] || ownKey(token)); }
  function applyColor(name) {
    var d = defaults.colors[name]; if (!d) return;
    var e = effective(name);
    if (e === d.light) root.style.removeProperty(name);
    else root.style.setProperty(name, 'light-dark(' + e + ', ' + d.dark + ')');
  }
  function applyAllColors() { Object.keys(defaults.colors).forEach(applyColor); if (typeof applyAllElements === 'function') applyAllElements(); }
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
    applyAllColors();
    Object.keys(state.nums).forEach(function (n) { applyNum(n, unitFor(n)); });
    applySpace(); applyFonts(); applyTheme();
    refreshControls(); refreshSwatches(); refreshPxLabels(); refreshExport();
  }

  // ---- Elements you can click, and the settings each one owns ----
  var C = function (t, l, h) { return { type: 'color', token: t, label: l, hint: h }; };
  var N = function (t, l, h, min, max, step, unit) { return { type: 'num', token: t, label: l, hint: h, min: min, max: max, step: step || 1, unit: unit === undefined ? 'px' : unit }; };
  var F = function (key, l, h) { return { type: 'font', key: key, label: l, hint: h }; };
  var SP = { type: 'space' };
  var GROUPS = {
    global: ['Page-wide settings', 'Fonts, spacing and the size scales used everywhere. Changing these changes every element on the page. To change one element only, click that element.', [F('sans', 'Interface font'), F('serif', 'Page title font'), SP, N('--fs-xs', 'Small text size', '', 9, 16), N('--fs-md', 'Body text size', '', 11, 20), N('--fs-lg', 'Large body size', '', 12, 22), N('--fs-xl', 'Larger body size', '', 13, 24), N('--fs-2xl', 'Card heading size', '', 14, 28), N('--fs-3xl', 'Section heading size', '', 16, 34), N('--fs-4xl', 'Page title size', '', 18, 44), N('--lh-tight', 'Heading line height', '', 1, 1.8, 0.01, ''), N('--lh-normal', 'Interface line height', '', 1, 2, 0.01, ''), N('--lh-relaxed', 'Reading line height', '', 1, 2.2, 0.01, ''), N('--radius-sm', 'Small corners', '', 0, 16), N('--radius-md', 'Medium corners', '', 0, 20), N('--radius-card', 'Card corners', '', 0, 28), N('--radius-dialog', 'Dialog corners', '', 0, 32)]],
    title: ['Page title', 'The big title at the top of a live page.', [F('serif', 'Title font'), N('--fs-4xl', 'Size', '', 18, 44), C('--navy', 'Colour', 'Also headings and table headers'), N('--lh-tight', 'Line height', '', 1, 1.8, 0.01, '')]],
    heading: ['Headings', 'Section headings on a page and in the interface.', [N('--fs-3xl', 'Section heading size', '', 16, 34), N('--fs-2xl', 'Card heading size', '', 14, 28), C('--navy', 'Heading colour'), N('--lh-tight', 'Line height', '', 1, 1.8, 0.01, '')]],
    body: ['Body text', 'Reading text and the text most of the interface is set in.', [N('--fs-md', 'Body size', '', 11, 20), N('--fs-lg', 'Large body size', '', 12, 22), N('--fs-xl', 'Larger body size', '', 13, 24), C('--text', 'Text colour'), N('--lh-normal', 'Interface line height', '', 1, 2, 0.01, ''), N('--lh-relaxed', 'Reading line height', '', 1, 2.2, 0.01, ''), F('sans', 'Interface font')]],
    small: ['Small text', 'Captions, hints, dates, counts and small buttons.', [N('--fs-xs', 'Size', '', 9, 16), C('--text-muted', 'Muted text')]],
    label: ['Field labels', 'The small uppercase labels above fields.', [N('--fs-xs', 'Size', '', 9, 16), C('--text-muted', 'Colour')]],
    main: ['Main buttons', 'Publish, Submit for approval, Ask. Blue is the main blue used across the wiki.', [C('--accent', 'Button blue', 'Also links, selected tabs, toggles'), N('--fs-md', 'Text size', '', 11, 20), F('sans', 'Font')]],
    second: ['Secondary buttons', 'Outlined buttons and links.', [C('--border', 'Outline', 'Also inputs'), C('--surface', 'Fill'), C('--text', 'Text'), C('--accent-text', 'Link blue'), N('--fs-md', 'Text size', '', 11, 20)]],
    rowbtn: ['Row buttons', 'The small buttons inside the library list.', [C('--border', 'Outline'), C('--accent', 'Main (blue)'), C('--success', 'Approve (green)'), C('--danger', 'Delete (red)'), N('--fs-xs', 'Text size', '', 9, 16)]],
    chip: ['Chips and toolbar buttons', 'Editor toolbar, chips and small links.', [C('--accent-soft', 'Selected fill'), C('--accent-text', 'Selected text'), C('--border', 'Outline'), N('--radius-sm', 'Corners', '', 0, 16)]],
    badge: ['Status badges', 'Live, Draft, In review, Sent back.', [C('--live-bg', 'Live fill'), C('--live-ink', 'Live text'), C('--warn-bg', 'Sent back fill'), C('--warn-ink', 'Sent back text'), C('--accent-soft', 'In review fill'), N('--fs-xs', 'Text size', '', 9, 16)]],
    pill: ['Visibility pills', 'Public and Internal.', [C('--border', 'Outline'), C('--text', 'Text'), N('--fs-xs', 'Text size', '', 9, 16)]],
    disabled: ['Greyed out', 'Every unavailable button, field and the In Review lock. These are worked out from the muted surface, muted text and line colours, so change those in the palette.', [C('--surface-muted', 'Fill'), C('--text-muted', 'Text'), C('--border', 'Outline')]],
    field: ['Fields', 'Dropdowns, search and text boxes.', [C('--border', 'Border'), C('--surface', 'Fill'), C('--text', 'Text'), N('--radius-md', 'Corners', '', 0, 20), N('--fs-md', 'Text size', '', 11, 20)]],
    toggle: ['Toggles', 'On/off switches.', [C('--accent', 'On colour'), C('--border', 'Off outline')]],
    barY: ['Yellow bar', 'Expiring soon.', [C('--warn-bg', 'Fill'), C('--warn-ink', 'Text'), N('--radius-card', 'Corners', '', 0, 28)]],
    barR: ['Red bar', 'Expired.', [C('--danger-soft', 'Fill'), C('--danger', 'Text and edge'), N('--radius-card', 'Corners', '', 0, 28)]],
    barG: ['Green bar', 'Waiting for the lead.', [C('--live-bg', 'Fill'), C('--live-ink', 'Text'), C('--success', 'Edge'), N('--radius-card', 'Corners', '', 0, 28)]],
    ai: ['AI assist button', 'The purple AI assist button in the editor.', [C('--ai', 'AI purple', 'Text and edge'), C('--ai-soft', 'AI fill')]],
    askCard: ['Ask card', 'The Ask a question card on a live page.', [C('--accent-soft', 'Fill'), C('--accent', 'Button blue'), C('--navy', 'Title'), N('--radius-card', 'Corners', '', 0, 28)]],
    barB: ['Blue bar', 'Waiting for review and AI suggestions.', [C('--accent-soft', 'Fill'), C('--navy', 'Text'), C('--accent', 'Edge'), N('--radius-card', 'Corners', '', 0, 28)]],
    barO: ['Sent back bar', 'Changes requested. Same yellow as the expiring bar.', [C('--warn-bg', 'Fill'), C('--warn-ink', 'Text and edge'), N('--radius-card', 'Corners', '', 0, 28)]],
    barD: ['Deletion bar', 'A deletion request. Uses the same red as the expired bar.', [C('--danger-soft', 'Fill'), C('--danger', 'Text and edge'), N('--radius-card', 'Corners', '', 0, 28)]],
    suggestion: ['Suggestion cards', 'The AI suggestions inside the purple bar.', [C('--surface', 'Fill'), C('--border', 'Border'), C('--ai', 'AI purple'), N('--radius-md', 'Corners', '', 0, 20)]],
    table: ['Library list', 'The table of pages and its rows.', [C('--surface-muted', 'Header fill'), C('--border', 'Row lines'), C('--accent-text', 'Page links'), C('--text-muted', 'Secondary text'), N('--radius-card', 'Corners', '', 0, 28)]],
    card: ['Cards and panels', 'Search results, tiles and Page setup.', [C('--surface', 'Fill'), C('--border', 'Border'), N('--radius-card', 'Corners', '', 0, 28)]],
    callout: ['Notes and warnings', 'Callouts on a page.', [C('--warn-bg', 'Note fill'), C('--warn-ink', 'Note text'), C('--danger-soft', 'Warning fill'), C('--danger', 'Warning text')]],
    pageTable: ['Tables on a page', 'Content tables.', [C('--navy', 'Header text'), C('--surface-muted', 'Header fill'), C('--border', 'Lines')]],
    code: ['Code blocks', '', [C('--code-bg', 'Fill'), C('--code-text', 'Text')]],
    overlay: ['Dialogs, popovers and messages', 'Notifications, confirmation dialogs and the toast.', [C('--surface', 'Fill'), C('--border', 'Border'), N('--radius-dialog', 'Dialog corners', '', 0, 32), N('--radius-card', 'Popover corners', '', 0, 28)]]
  };
  var MAP = [
    ['.pv-gallery .ai-chip', 'ai'], ['.pv-gallery .ask-card', 'askCard'],
    ['.pv-gallery .preview-title', 'title'], ['.pv-type-row .field-label', 'label'], ['.pv-gallery .field-label', 'label'],
    ['.pv-gallery .submit-btn:not([aria-disabled])', 'main'], ['.pv-gallery .primary-btn', 'main'],
    ['.pv-gallery .secondary-btn:not([aria-disabled]), .pv-gallery .secondary-link', 'second'],
    ['.pv-gallery .row-btn', 'rowbtn'], ['.pv-gallery .block-chip:not([aria-disabled]), .pv-gallery .chip, .pv-gallery .link-btn', 'chip'],
    ['.pv-gallery .badge', 'badge'], ['.pv-gallery .pill', 'pill'],
    ['.pv-gallery [aria-disabled="true"], .pv-gallery .row-locked, .pv-gallery select:disabled', 'disabled'],
    ['.pv-gallery .select-field:not(:disabled), .pv-gallery .lib-search', 'field'], ['.pv-gallery .toggle-check', 'toggle'],
    ['.pv-gallery .lib-bar.is-yellow', 'barY'], ['.pv-gallery .lib-bar.is-red', 'barR'], ['.pv-gallery .lib-bar.is-green', 'barG'],
    ['.pv-gallery .lib-bar.is-blue', 'barB'], ['.pv-gallery .lib-bar.is-orange', 'barO'], ['.pv-gallery .lib-bar.is-delete', 'barD'],
    ['.pv-gallery .import-suggestion', 'suggestion'], ['.pv-gallery .lib-table', 'table'],
    ['.pv-gallery .public-card, .pv-gallery .landing-tile, .pv-gallery .ask-card, .pv-gallery .setup', 'card'],
    ['.pv-gallery .preview-callout', 'callout'], ['.pv-gallery .preview-table-wrap', 'pageTable'], ['.pv-gallery .preview-code', 'code'],
    ['.pv-gallery .preview-h, .pv-gallery .preview-p, .pv-gallery .preview-description', 'body'],
    ['.pv-gallery .notify-pop, .pv-gallery .draft-dialog, .pv-gallery .admin-toast', 'overlay']
  ];
  function tagElements() {
    function number() { Array.prototype.forEach.call(document.querySelectorAll('.pv-gallery [data-edit]'), function (el, i) { el.dataset.pvId = 'e' + i; }); }
    MAP.forEach(function (m) {
      Array.prototype.forEach.call(document.querySelectorAll(m[0]), function (el) { if (!el.dataset.edit) el.dataset.edit = m[1]; });
    });
    // type scale rows: heading rows and size rows
    var rowMap = { '--fs-3xl': 'heading', '--fs-2xl': 'heading', '--fs-xl': 'body', '--fs-lg': 'body', '--fs-md': 'body', '--fs-xs': 'small' };
    Array.prototype.forEach.call(document.querySelectorAll('.pv-type-row'), function (row) {
      var d = row.querySelector('[data-px]'); if (!d) return;
      var g = rowMap[d.getAttribute('data-px')];
      if (g) Array.prototype.forEach.call(row.children, function (k, i) { if (i === 1 && !k.dataset.edit) k.dataset.edit = g; });
    });
    Array.prototype.forEach.call(document.querySelectorAll('.pv-gallery p[style*="--lh-"]'), function (p) { p.dataset.edit = 'body'; });
    number();
  }

  // ---- The editor ----
  var insp = document.getElementById('pv-insp'), inspBody = document.getElementById('pv-insp-body');
  var openGroup = null, selectedEl = null, controlRows = {};

  function ctlRow(label, hint) {
    var row = document.createElement('div'); row.className = 'pv-ctl';
    var lab = document.createElement('div'); lab.className = 'pv-ctl-label'; lab.textContent = label;
    if (hint) { var s = document.createElement('small'); s.textContent = hint; lab.appendChild(s); }
    var inputs = document.createElement('div'); inputs.className = 'pv-ctl-inputs';
    row.appendChild(lab); row.appendChild(inputs);
    return { row: row, inputs: inputs };
  }
  function resetButton(onClick) {
    var b = document.createElement('button'); b.type = 'button'; b.className = 'pv-reset-one'; b.textContent = 'Reset';
    b.addEventListener('click', onClick); return b;
  }
  function addColor(c) {
    var token = c.token;
    if (!defaults.colors[token]) return;
    var r = ctlRow(c.label, c.hint || 'Pick one of the colours from the panel');
    var box = document.createElement('div'); box.className = 'pv-picks';
    var lastFam = '';
    colourGroups().forEach(function (g) {
      if (lastFam && g.family !== lastFam) { var sp = document.createElement('span'); sp.className = 'pv-pick-gap'; box.appendChild(sp); }
      lastFam = g.family;
      var b = document.createElement('button'); b.type = 'button'; b.className = 'pv-pick';
      b.style.background = paletteHex(g.key); b.title = g.tokens[0][1] + ' ' + paletteHex(g.key);
      b.setAttribute('aria-label', g.tokens[0][1]);
      b.setAttribute('aria-pressed', String((state.assign[token] || ownKey(token)) === g.key));
      b.addEventListener('click', function () {
        if (g.key === ownKey(token)) delete state.assign[token]; else state.assign[token] = g.key;
        applyColor(token); r.row.classList.toggle('is-changed', !!state.assign[token]);
        Array.prototype.forEach.call(box.children, function (x) { x.setAttribute('aria-pressed', 'false'); });
        b.setAttribute('aria-pressed', 'true'); afterChange();
      });
      box.appendChild(b);
    });
    r.inputs.appendChild(box);
    r.row.classList.toggle('is-changed', !!state.assign[token]);
    inspBody.appendChild(r.row);
  }
  function addNum(c) {
    var token = c.token, def = defaults.nums[token] ? defaults.nums[token].value : readNumber(token);
    if (isNaN(def)) return;
    defaults.nums[token] = { value: def, unit: c.unit };
    var cur = state.nums[token] !== undefined ? state.nums[token] : def;
    var r = ctlRow(c.label, c.hint), inp = document.createElement('input');
    inp.type = 'range'; inp.min = c.min; inp.max = c.max; inp.step = c.step; inp.value = cur; inp.setAttribute('aria-label', c.label);
    var out = document.createElement('output'); out.textContent = cur + c.unit;
    inp.addEventListener('input', function () {
      var v = parseFloat(inp.value);
      if (v === def) delete state.nums[token]; else state.nums[token] = v;
      out.textContent = v + c.unit; r.row.classList.toggle('is-changed', v !== def);
      applyNum(token, c.unit); afterChange();
    });
    r.inputs.appendChild(inp); r.inputs.appendChild(out);
    r.inputs.appendChild(resetButton(function () { delete state.nums[token]; applyNum(token, c.unit); inp.value = def; out.textContent = def + c.unit; r.row.classList.remove('is-changed'); afterChange(); }));
    r.row.classList.toggle('is-changed', cur !== def);
    inspBody.appendChild(r.row);
  }
  function addFont(c) {
    var list = c.key === 'sans' ? SANS : SERIF, base = c.key === 'sans' ? 'Inter' : 'Source Serif 4';
    var r = ctlRow(c.label, c.hint), sel = document.createElement('select');
    sel.setAttribute('aria-label', c.label);
    list.forEach(function (f) { var o = document.createElement('option'); o.value = f[0]; o.textContent = f[0]; sel.appendChild(o); });
    sel.value = state[c.key];
    sel.addEventListener('change', function () { state[c.key] = sel.value; r.row.classList.toggle('is-changed', sel.value !== base); applyFonts(); afterChange(); });
    r.inputs.appendChild(sel);
    r.row.classList.toggle('is-changed', state[c.key] !== base);
    inspBody.appendChild(r.row);
  }
  function addSpace() {
    SPACE_TOKENS.forEach(function (n) { if (!defaults.space[n]) defaults.space[n] = readNumber(n); });
    var r = ctlRow('Spacing', 'Gaps and padding everywhere. 1 is as designed'), inp = document.createElement('input');
    inp.type = 'range'; inp.min = 0.6; inp.max = 1.6; inp.step = 0.05; inp.value = state.space; inp.setAttribute('aria-label', 'Spacing');
    var out = document.createElement('output'); out.textContent = state.space + '×';
    inp.addEventListener('input', function () { state.space = parseFloat(inp.value); out.textContent = state.space + '×'; r.row.classList.toggle('is-changed', state.space !== 1); applySpace(); afterChange(); });
    r.inputs.appendChild(inp); r.inputs.appendChild(out);
    r.inputs.appendChild(resetButton(function () { state.space = 1; inp.value = 1; out.textContent = '1×'; r.row.classList.remove('is-changed'); applySpace(); afterChange(); }));
    r.row.classList.toggle('is-changed', state.space !== 1);
    inspBody.appendChild(r.row);
  }
    // ---- One element only ----
  var ELPROPS = [['bg', 'Fill', 'backgroundColor'], ['color', 'Text colour', 'color'], ['border', 'Outline', 'borderColor']];
  function elById(id) { return document.querySelector('[data-pv-id="' + id + '"]'); }
  function elLabel(el) {
    var g = GROUPS[el.dataset.edit], t = (el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 28);
    return (g ? g[0] : 'Element') + (t ? ' “' + t + '”' : '');
  }
  function clearInline(el) { ['backgroundColor', 'color', 'borderColor', 'fontSize', 'borderRadius'].forEach(function (p) { el.style[p] = ''; }); }
  function applyElement(id) {
    var el = elById(id); if (!el) return;
    clearInline(el);
    var o = state.elements[id]; if (!o) return;
    ELPROPS.forEach(function (x) { if (o[x[0]]) el.style[x[2]] = paletteHex(o[x[0]]); });
    if (o.fs !== undefined) el.style.fontSize = o.fs + 'px';
    if (o.radius !== undefined) el.style.borderRadius = o.radius + 'px';
  }
  function applyAllElements() { Object.keys(state.elements).forEach(applyElement); }
  function origOf(el) {
    var saved = {}; ['backgroundColor', 'color', 'borderColor', 'fontSize', 'borderRadius'].forEach(function (p) { saved[p] = el.style[p]; el.style[p] = ''; });
    var c = getComputedStyle(el), o = { fs: parseFloat(c.fontSize), radius: parseFloat(c.borderTopLeftRadius) || 0 };
    Object.keys(saved).forEach(function (p) { el.style[p] = saved[p]; });
    return o;
  }
  function elEntry(id, make) { if (!state.elements[id] && make) state.elements[id] = {}; return state.elements[id]; }
  function dropIfEmpty(id) { var o = state.elements[id]; if (o && !Object.keys(o).length) delete state.elements[id]; }
  function addElColor(id, prop, label) {
    var r = ctlRow(label, 'Pick from the palette. Only this element changes.');
    var box = document.createElement('div'); box.className = 'pv-picks';
    function mark() { var cur = (state.elements[id] || {})[prop]; Array.prototype.forEach.call(box.children, function (x) { if (x.dataset.key !== undefined) x.setAttribute('aria-pressed', String((x.dataset.key || '') === (cur || ''))); }); r.row.classList.toggle('is-changed', !!cur); }
    function pick(key) {
      if (key) elEntry(id, true)[prop] = key; else if (state.elements[id]) delete state.elements[id][prop];
      dropIfEmpty(id); applyElement(id); mark(); afterChange();
    }
    var orig = document.createElement('button'); orig.type = 'button'; orig.className = 'pv-pick pv-pick-orig'; orig.dataset.key = ''; orig.textContent = '↺'; orig.title = 'Original'; orig.setAttribute('aria-label', 'Original colour');
    orig.addEventListener('click', function () { pick(''); }); box.appendChild(orig);
    var lastFam = '';
    colourGroups().forEach(function (g) {
      if (lastFam && g.family !== lastFam) { var sp = document.createElement('span'); sp.className = 'pv-pick-gap'; box.appendChild(sp); }
      lastFam = g.family;
      var b = document.createElement('button'); b.type = 'button'; b.className = 'pv-pick'; b.dataset.key = g.key;
      b.style.background = paletteHex(g.key); b.title = g.tokens[0][1] + ' ' + paletteHex(g.key); b.setAttribute('aria-label', g.tokens[0][1]);
      b.addEventListener('click', function () { pick(g.key); }); box.appendChild(b);
    });
    r.inputs.appendChild(box); inspBody.appendChild(r.row); mark();
  }
  function addElRange(id, el, prop, label, min, max, key) {
    var o0 = origOf(el), def = Math.round(o0[key]), cur = (state.elements[id] || {})[prop];
    var r = ctlRow(label, 'Only this element changes'), inp = document.createElement('input');
    inp.type = 'range'; inp.min = min; inp.max = max; inp.step = 1; inp.value = cur !== undefined ? cur : def; inp.setAttribute('aria-label', label);
    var out = document.createElement('output'); out.textContent = inp.value + 'px';
    inp.addEventListener('input', function () {
      var v = parseFloat(inp.value);
      if (v === def) { if (state.elements[id]) delete state.elements[id][prop]; dropIfEmpty(id); } else elEntry(id, true)[prop] = v;
      out.textContent = v + 'px'; r.row.classList.toggle('is-changed', v !== def); applyElement(id); afterChange();
    });
    r.inputs.appendChild(inp); r.inputs.appendChild(out);
    r.inputs.appendChild(resetButton(function () { if (state.elements[id]) delete state.elements[id][prop]; dropIfEmpty(id); applyElement(id); inp.value = def; out.textContent = def + 'px'; r.row.classList.remove('is-changed'); afterChange(); }));
    r.row.classList.toggle('is-changed', cur !== undefined && cur !== def);
    inspBody.appendChild(r.row);
  }
  function openElement(el) {
    var id = el.dataset.pvId, g = GROUPS[el.dataset.edit];
    openGroup = 'el:' + id;
    if (selectedEl) selectedEl.classList.remove('pv-selected');
    selectedEl = el; el.classList.add('pv-selected');
    document.getElementById('pv-insp-title').textContent = elLabel(el);
    document.getElementById('pv-insp-desc').textContent = 'Only this element changes. To change a colour everywhere, use the palette on the left.';
    inspBody.textContent = '';
    ELPROPS.forEach(function (x) { addElColor(id, x[0], x[1]); });
    addElRange(id, el, 'fs', 'Text size', 9, 44, 'fs');
    addElRange(id, el, 'radius', 'Corners', 0, 32, 'radius');
    var reset = document.createElement('div'); reset.className = 'pv-ctl';
    var b = document.createElement('button'); b.type = 'button'; b.className = 'pv-btn'; b.textContent = 'Reset this element'; b.style.padding = '6px 12px'; b.style.fontSize = '12px';
    b.addEventListener('click', function () { delete state.elements[id]; applyElement(id); afterChange(); openElement(el); });
    reset.appendChild(b); inspBody.appendChild(reset);
    insp.hidden = false; buildPanel();
  }
  function openEditor(id, el) {
    if (id.indexOf('el:') === 0) { if (el) openElement(el); return; }
    var g, merged = null;
    if (id.indexOf('cg:') === 0) {
      merged = colourGroups().filter(function (x) { return 'cg:' + x.key === id; })[0];
      if (!merged) return;
      g = [merged.tokens[0][1], 'Changing this colour changes every use listed under it in the panel.', []];
    } else if (id.indexOf('color:') === 0) {
      var t = id.slice(6), lab = id;
      COLOR_TOKENS.forEach(function (grp) { grp[1].forEach(function (x) { if (x[0] === t) lab = x[1]; }); });
      g = [lab, 'This colour is used wherever the wiki uses ' + t.replace('--', '') + '.', [C(t, lab)]];
    } else g = GROUPS[id];
    if (!g) return;
    openGroup = id;
    if (selectedEl) selectedEl.classList.remove('pv-selected');
    selectedEl = el || null; if (selectedEl) selectedEl.classList.add('pv-selected');
    document.getElementById('pv-insp-title').textContent = g[0];
    document.getElementById('pv-insp-desc').textContent = g[1];
    inspBody.textContent = '';
    if (merged) addMerged(merged);
    g[2].forEach(function (c) { if (c.type === 'color') addColor(c); else if (c.type === 'num') addNum(c); else if (c.type === 'font') addFont(c); else addSpace(); });
    insp.hidden = false; buildPanel();
  }
  function closeEditor() {
    insp.hidden = true; openGroup = null;
    if (selectedEl) selectedEl.classList.remove('pv-selected'); selectedEl = null; buildPanel();
  }
  function refreshControls() { if (openGroup) openEditor(openGroup, selectedEl); }


  var USAGE = {
    '--accent': 'Main buttons, links, selected tabs, toggles, avatars, focus highlights',
    '--accent-text': 'Blue text on white: small links, selected chip text',
    '--accent-soft': 'Pale blue fills: selected chips, selected rows, the blue notice bar',
    '--navy': 'Headings, table headers, page titles',
    '--icon-blue': 'Keyboard focus ring and icons',
    '--bg': 'The page behind everything',
    '--surface': 'Cards, panels, inputs, dialogs, table rows',
    '--surface-muted': 'Table headers, code areas, quiet wells',
    '--border': 'Card edges, row dividers, and input, button and chip outlines',
    '--text': 'All main text',
    '--text-muted': 'Secondary text: hints, descriptions, owner role, labels, dates, captions',
    '--live-bg': 'Fill behind Live and the green waiting bar',
    '--live-ink': 'Text on Live and the green bar',
    '--success': 'Approve buttons, the green bar edge',
    '--warn-bg': 'Yellow notes, expiring bar and rows, sent back',
    '--warn-ink': 'Text on yellow',
    '--warn-icon': 'Icon and outline on notes (editor, steps, live pages)',
    '--danger': 'Expired, Delete, errors, required fields',
    '--danger-soft': 'Pale red fill behind expired and errors',
    '--mark-bg': 'Highlight on a search match',
    '--ai': 'The AI assist button in the editor',
    '--ai-soft': 'Fill behind the AI assist button'
  };
  // The palette: one swatch per distinct colour. Settings that start out the same colour share a swatch.
  function allColors() {
    var seen = {}, out = [];
    COLOR_TOKENS.forEach(function (grp) { grp[1].forEach(function (x) { seen[x[0]] = 1; out.push(x); }); });
    Object.keys(GROUPS).forEach(function (k) {
      GROUPS[k][2].forEach(function (c) { if (c.type === 'color' && !seen[c.token]) { seen[c.token] = 1; out.push([c.token, GROUPS[k][0] + ': ' + c.label.toLowerCase(), 'In ' + GROUPS[k][0].toLowerCase()]); } });
    });
    return out;
  }
  var FAMILIES = ['Blue', 'Grey', 'Green', 'Yellow and orange', 'Red', 'Purple'];
  function familyOf(hex) {
    var r = parseInt(hex.slice(1, 3), 16) / 255, g = parseInt(hex.slice(3, 5), 16) / 255, b = parseInt(hex.slice(5, 7), 16) / 255;
    var mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
    var sat = d / (1 - Math.abs(2 * l - 1) || 1);
    if (d < 0.03 || sat < 0.2) return { f: 'Grey', l: l };
    var h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h = (h * 60 + 360) % 360;
    var f = (h < 20 || h >= 340) ? 'Red' : h < 70 ? 'Yellow and orange' : h < 170 ? 'Green' : h < 250 ? 'Blue' : 'Purple';
    return { f: f, l: l };
  }
  function colourGroups() {
    var order = [], by = {};
    allColors().forEach(function (x) {
      var d = defaults.colors[x[0]]; if (!d) return;
      if (!by[d.light]) { by[d.light] = { key: d.light, tokens: [], users: [] }; order.push(by[d.light]); }
      by[d.light].tokens.push(x);
    });
    // who currently uses each swatch (a setting can be pointed at another swatch)
    allColors().forEach(function (x) {
      if (!defaults.colors[x[0]]) return;
      var k = state.assign[x[0]] || ownKey(x[0]);
      if (by[k]) by[k].users.push(x);
    });
    order.forEach(function (g) { var f = familyOf(g.key); g.family = f.f; g.light = f.l; });
    order.sort(function (a, b) { return FAMILIES.indexOf(a.family) - FAMILIES.indexOf(b.family) || b.light - a.light; });
    return order;
  }
  function addMerged(g) {
    var r = ctlRow('Colour', 'Changes every use listed in the panel'), inp = document.createElement('input');
    inp.type = 'color'; inp.value = paletteHex(g.key);
    var code = document.createElement('output'); code.textContent = inp.value;
    inp.addEventListener('input', function () {
      state.palette[g.key] = inp.value; applyAllColors(); code.textContent = inp.value; r.row.classList.add('is-changed'); afterChange();
    });
    r.inputs.appendChild(inp); r.inputs.appendChild(code);
    r.inputs.appendChild(resetButton(function () {
      delete state.palette[g.key]; applyAllColors(); inp.value = g.key; code.textContent = g.key; r.row.classList.remove('is-changed'); afterChange();
    }));
    r.row.classList.toggle('is-changed', !!state.palette[g.key]);
    inspBody.appendChild(r.row);
  }
  function buildPanel() {
    var aside = document.getElementById('pv-colours');
    if (!aside) return;
    aside.textContent = '';
    var h = document.createElement('h2'); h.textContent = 'Colours'; aside.appendChild(h);
    var p = document.createElement('p'); p.className = 'pv-help'; p.textContent = 'The palette. Click a swatch to change that colour everywhere it is used. To give one element a different colour, click the element and pick another swatch.'; aside.appendChild(p);
    var lastFamily = '';
    colourGroups().forEach(function (g) {
      if (!g.users.length && !state.palette[g.key]) return;   // a colour nothing uses any more drops out of the panel
      if (g.family !== lastFamily) { lastFamily = g.family; var t = document.createElement('div'); t.className = 'pv-cap'; t.textContent = g.family; aside.appendChild(t); }
      var b = document.createElement('button'); b.type = 'button'; b.className = 'pv-chip' + (openGroup === 'cg:' + g.key ? ' is-open' : '');
      b.addEventListener('click', function () { openEditor('cg:' + g.key, null); });
      var i = document.createElement('i'); i.style.background = paletteHex(g.key);
      var d = document.createElement('span');
      var n = document.createElement('strong'); n.textContent = g.tokens[0][1] + (state.palette[g.key] ? ' ●' : '');
      var c = document.createElement('code'); c.textContent = paletteHex(g.key);
      var ul = document.createElement('ul');
      g.users.forEach(function (x) { var li = document.createElement('li'); li.textContent = USAGE[x[0]] || x[2] || x[1]; ul.appendChild(li); });
      d.appendChild(n); d.appendChild(c); d.appendChild(ul); b.appendChild(i); b.appendChild(d); aside.appendChild(b);
    });
  }

  // ---- Swatches and type labels ----
  function refreshSwatches() {
    buildPanel();
    var box = document.getElementById('pv-swatches');
    if (!box) return;
    box.textContent = '';
    COLOR_TOKENS.forEach(function (grp) {
      grp[1].forEach(function (t) {
        if (!defaults.colors[t[0]]) return;
        var d = document.createElement('div'); d.className = 'pv-swatch'; d.dataset.edit = 'color:' + t[0];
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
    Object.keys(state.palette).forEach(function (k) { out.push('Palette colour ' + k + ' changed to ' + state.palette[k]); });
    Object.keys(state.assign).forEach(function (n) { out.push(n.replace('--', '') + ' now uses the palette colour ' + paletteHex(state.assign[n]) + ' (was ' + ownKey(n) + ')'); });
    Object.keys(state.elements).forEach(function (id) { var el = elById(id), o = state.elements[id], bits = []; ELPROPS.forEach(function (x) { if (o[x[0]]) bits.push(x[1].toLowerCase() + ' ' + paletteHex(o[x[0]])); }); if (o.fs !== undefined) bits.push('text size ' + o.fs + 'px'); if (o.radius !== undefined) bits.push('corners ' + o.radius + 'px'); out.push('Only this element: ' + (el ? elLabel(el) : id) + ' (' + (el ? el.closest('.pv-section').id : '') + '): ' + bits.join(', ')); });
    Object.keys(state.nums).forEach(function (n) { out.push(n.replace('--', '') + ': ' + (defaults.nums[n] ? defaults.nums[n].value + unitFor(n) + ' to ' : 'now ') + state.nums[n] + unitFor(n)); });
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
    Object.keys(defaults.colors).forEach(function (n) { var e = effective(n); if (e !== defaults.colors[n].light) css.push('  ' + n + ': light-dark(' + e + ', ' + defaults.colors[n].dark + ');'); });
    Object.keys(state.nums).forEach(function (n) { css.push('  ' + n + ': ' + state.nums[n] + unitFor(n) + ';'); });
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
  // Proposed changes shown for the designer to judge. They apply to anyone's saved state too, except a setting she has changed herself, and Reset all turns them off.
  function applyProposals() {
    if (state.noProposals) return;
    var dc = defaults.colors;
    function set(token, key) { if (dc[token] && state.assign[token] === undefined) state.assign[token] = key; }
    if (dc['--warn-ink'] && dc['--warn-ink'].light === '#876500' && state.palette['#876500'] === undefined) state.palette['#876500'] = '#a64b08';   // warning text: burnt orange
    if (dc['--warn-bg']) set('--mark-bg', dc['--warn-bg'].light);               // search highlight: the yellow fill
    if (dc['--warn-ink']) set('--warn-icon', dc['--warn-ink'].light);          // warning icon: the same colour as the warning text
    if (dc['--bg']) set('--surface-muted', dc['--bg'].light);                   // muted surface: the page background colour
    if (dc['--bg']) set('--code-bg', dc['--bg'].light);   // code blocks: the muted surface
    if (dc['--navy']) set('--code-text', dc['--navy'].light);                   // code text: navy
  }
  function adopt(saved) {
    if (!saved) return;
    state = freshState();
    ['palette', 'assign', 'elements', 'nums', 'notes'].forEach(function (k) { if (saved[k] && typeof saved[k] === 'object') state[k] = saved[k]; });
    if (typeof saved.space === 'number') state.space = saved.space;
    if (saved.sans) state.sans = saved.sans;
    if (saved.serif) state.serif = saved.serif;
    state.theme = 'light'; state.noProposals = !!saved.noProposals;
    applyProposals();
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
  var resetBtn = document.getElementById('pv-reset-all'), resetTimer = null;
  function unitFor(n) { return (n.indexOf('--lh-') === 0 || n === '--dim') ? '' : 'px'; }
  resetBtn.addEventListener('click', function () {
    // Two clicks instead of a browser pop-up, which the page frame can block.
    if (resetBtn.dataset.sure !== '1') {
      resetBtn.dataset.sure = '1'; resetBtn.textContent = 'Click again to reset';
      resetTimer = setTimeout(function () { resetBtn.dataset.sure = ''; resetBtn.textContent = 'Reset all'; }, 4000);
      return;
    }
    clearTimeout(resetTimer); resetBtn.dataset.sure = ''; resetBtn.textContent = 'Reset all';
    Object.keys(defaults.colors).concat(Object.keys(state.nums)).forEach(function (n) { root.style.removeProperty(n); });
    Object.keys(state.elements).forEach(function (id) { var e = elById(id); if (e) clearInline(e); });
    var notes = state.notes;
    state = freshState(); state.notes = notes; state.theme = 'light'; state.noProposals = true;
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
  document.addEventListener('click', function (e) {
    if (e.target.closest('#pv-insp, .pv-top, .pv-note, .pv-export')) return;
    var el = e.target.closest('[data-edit]');
    if (!el) return;
    e.preventDefault(); e.stopPropagation();
    openEditor(el.dataset.pvId ? 'el:' + el.dataset.pvId : el.dataset.edit, el);
  }, true);
  document.getElementById('pv-insp-close').addEventListener('click', closeEditor);
  document.getElementById('pv-global').addEventListener('click', function () { openEditor('global', null); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeEditor(); });
  // Keep the page's own links and forms from doing anything.
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('.pv-gallery a'); if (a) e.preventDefault();
  });
  Array.prototype.forEach.call(document.querySelectorAll('.pv-gallery .lib-bar-head'), function (b) {
    b.addEventListener('click', function () { b.setAttribute('aria-expanded', b.getAttribute('aria-expanded') === 'true' ? 'false' : 'true'); });
  });

  state.theme = 'light';
  allColors().forEach(function (x) { if (/color-mix|var\(/.test(rawToken(x[0]))) return; var d = readColor(x[0]); if (d) defaults.colors[x[0]] = d; });
  tagElements(); applyTheme();
  refreshSwatches(); refreshPxLabels(); refreshExport();
  applyProposals(); applyAll(); refreshExport();
  loadSaved();
})();
