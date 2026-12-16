(() => {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const titles = window.DR_CATALOG?.TITLES;
  const frames = window.DR_CATALOG?.FRAMES;
  const art = window.DR_COSMETIC_ART;
  const space = $('fitting-space');
  const showError = () => { space.hidden = true; $('fitting-error').hidden = false; };
  if (!art || !Array.isArray(titles) || !Array.isArray(frames) ||
      !['backgrounds', 'emblems', 'borders'].every((key) => Array.isArray(art.catalog?.[key]) && art.catalog[key].length) ||
      !['background', 'emblem', 'border', 'borderClasses', 'titleAttributes'].every((key) => typeof art[key] === 'function')) {
    showError();
    return;
  }

  const tiers = ['common', 'uncommon', 'rare', 'epic', 'legendary', 'mythic'];
  const sizes = {
    'table-small': { width: 355, height: 42, name: 'Small table', table: true },
    table: { width: 380, height: 56, name: 'Table', table: true },
    'lobby-phone': { width: 370, height: 70, name: 'Phone lobby', table: false },
    'lobby-desktop': { width: 620, height: 70, name: 'Desktop lobby', table: false },
  };
  const defaultLook = { background: 'molten', emblem: 'hammer', border: 'stormforged', title: 'sanity' };
  const allFrameIds = new Set(frames.map((item) => item.id));
  const fittingOnly = (item) => !allFrameIds.has(item.id);
  const isPublic = (items, entries) =>
    items.filter((item) => !item.exclusive && !entries?.[item.id]?.exclusive);
  const options = {
    background: isPublic(art.catalog.backgrounds, window.DR_CATALOG.CALLING_CARDS),
    emblem: isPublic(art.catalog.emblems, window.DR_CATALOG.EMBLEMS),
    border: art.catalog.borders.filter((item) => !item.exclusive && !frames.find((frame) => frame.id === item.id)?.exclusive),
    title: titles.filter((item) => !item.exclusive && item.id !== 'none'),
  };
  const params = new URLSearchParams(window.location.search);
  const fields = {};
  const secretIds = new Set(['creator', 'playtester', 'ceilingfan', 'stone']);
  for (const kind of Object.keys(options)) options[kind] = options[kind].filter((item) => !secretIds.has(item.id));

  const titleById = new Map(options.title.map((item) => [item.id, item]));
  const nameFor = (item) => item.name || item.label;
  const tierFor = (item) => item.tier || item.rarity;
  const titleCase = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const byName = new Intl.Collator('en', { sensitivity: 'base' }).compare;
  function addGroup(select, label, entries, labelFor = nameFor) {
    if (!entries.length) return;
    const group = document.createElement('optgroup');
    group.label = label;
    for (const item of entries.slice().sort((a, b) => byName(nameFor(a), nameFor(b)))) {
      group.append(new Option(labelFor(item), item.id));
    }
    select.append(group);
  }

  for (const [kind, entries] of Object.entries(options)) {
    const select = fields[kind] = $('fit-' + kind);
    if (kind === 'title') select.add(new Option('No title', 'none'));
    if (kind === 'border') select.add(new Option('No border', ''));
    const normal = kind === 'border' ? entries.filter((item) => !fittingOnly(item)) : entries;
    for (const tier of tiers) addGroup(select, titleCase(tier), normal.filter((item) => tierFor(item) === tier));
    addGroup(select, 'Other', normal.filter((item) => !tiers.includes(tierFor(item))));
    if (kind === 'border') addGroup(select, 'Fitting room only', entries.filter(fittingOnly));
    const requested = params.get(kind);
    const preferred = [requested, defaultLook[kind]].find((value) =>
      value !== null && Array.from(select.options).some((option) => option.value === value));
    if (preferred !== undefined) select.value = preferred;
  }

  // Only local layout and illustrative cards here; no game, cloud, or save scripts.
  const viewport = $('fit-viewport'), slot = $('fit-card-slot'), caption = $('fit-size-note');
  const motion = $('fit-motion-off');
  const radio = Array.from(space.querySelectorAll('input[name="fit-size"]'));
  const initialSize = radio.find((input) => input.value === params.get('size'));
  if (initialSize) initialSize.checked = true;
  const OSReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const motionKey = 'wow_deathroll_preview_motion_v1'; // Same Preview-local preference as the game.
  let optedOut = false;
  function syncMotion() {
    let saved = null;
    try { saved = localStorage.getItem(motionKey); } catch {}
    const offInSettings = saved === 'off';
    const offOnDevice = saved !== 'on' && OSReducedMotion.matches;
    motion.disabled = offInSettings || offOnDevice;
    motion.checked = motion.disabled || optedOut;
    $('fit-motion-label').textContent = offInSettings ? 'Off in Settings' : offOnDevice ? 'Off on device' : 'Motion off';
    motion.parentElement.title = offInSettings ? 'Motion is off in Preview Settings.'
      : offOnDevice ? 'Preview follows your device’s Reduce Motion setting.' : '';
    document.documentElement.dataset.previewMotion = motion.checked ? 'off' : 'on';
    document.body.classList.toggle('motion-off', motion.checked);
  }
  motion.addEventListener('change', () => { optedOut = motion.checked; syncMotion(); });
  OSReducedMotion.addEventListener('change', syncMotion);
  window.addEventListener('storage', (e) => { if (e.key === motionKey) syncMotion(); });
  syncMotion();

  const card = document.createElement('div');
  // Shared art markup is built from the shipped manifest, never from query strings.
  const layers = {
    background: document.createElement('div'),
    border: document.createElement('div'),
    emblem: document.createElement('span'),
    title: document.createElement('div'),
  };
  const scrim = document.createElement('div');
  scrim.className = 'cc-scrim';
  layers.background.className = 'cc-bg';
  layers.border.className = 'fitting-border-slot';
  layers.emblem.className = 'cc-emblem';
  layers.title.className = 'fitting-title-slot';
  for (const layer of [layers.background, layers.border, layers.emblem, scrim]) layer.setAttribute('aria-hidden', 'true');
  slot.replaceChildren(card);

  const classColor = '#57B0FF';
  const player = 'Tavern Guest';
  const previewPerks = [
    ['divine_shield', '#f6d26e'], ['frostbolt', '#7cc8f5'], ['wild_growth', '#8bd18c'],
    ['combustion', '#ff9642'], ['time_warp', '#e09eff'],
  ];
  const perksMarkup = previewPerks.map(([id, hue]) => {
    const glyph = window.DR_ICONS?.[id];
    return `<span class="perk-ico" style="--school:${hue}">${glyph ? `<svg viewBox="0 0 512 512" width="17" height="17" aria-hidden="true">${glyph}</svg>` : ''}</span>`;
  }).join('');
  let size;

  function layout() {
    const chosen = radio.find((input) => input.checked);
    size = sizes[chosen?.value] ?? sizes.table;
    slot.style.setProperty('--fit-w', size.width + 'px');
    slot.style.setProperty('--fit-h', size.height + 'px');
    card.dataset.size = chosen?.value ?? 'table';
    updateBorderClass();
    card.replaceChildren(layers.background, scrim, layers.border);
    const content = document.createElement('div');
    if (size.table) {
      content.className = 'fitting-table-content';
      content.innerHTML = `
        <div class="seat-top">
          <span class="cc-name" style="color:${classColor}">${player}</span>
          <span class="seat-notes"></span>
          <span class="seat-state"><span class="seat-tag tag-turn">Rolling</span></span>
        </div>
        <div class="seat-line"></div>
        <span class="cc-perks" aria-label="Five example perks">${perksMarkup}</span>`;
      content.prepend(layers.emblem);
      content.querySelector('.seat-line').append(layers.title);
    } else {
      content.className = 'cc-left';
      content.innerHTML = `
        <div class="cc-info">
          <div class="cc-name" style="color:${classColor}">${player}</div>
          <div class="cc-sub">Shaman</div>
        </div>`;
      content.prepend(layers.emblem);
      content.querySelector('.cc-info .cc-sub').before(layers.title);
    }
    card.append(content);
    fit();
  }

  function fit() {
    if (!size || !viewport.clientWidth) return;
    // Reserve the largest approved overhang (10px each side, 18px top / 8px bottom).
    const overhang = { inline: 20, block: 26 };
    const fullWidth = size.width + overhang.inline;
    const fullHeight = size.height + overhang.block;
    const scale = Math.min(1, viewport.clientWidth / fullWidth);
    slot.style.width = (fullWidth * scale) + 'px';
    slot.style.height = (fullHeight * scale) + 'px';
    slot.style.setProperty('--fit-scale', scale);
    slot.style.setProperty('--fit-inset', 18 * scale + 'px');
    caption.textContent = scale < .999 ? 'Scaled to fit this screen.' : 'Shown at actual size.';
  }

  function updateBorderClass() {
    const borderClass = art.borderClasses(fields.border.value);
    card.className = `calling-card fitting-card${size?.table ? ' seat' : ''}${borderClass || ''}`;
  }

  function update(kind) {
    const value = fields[kind].value;
    if (kind === 'title') {
      const title = titleById.get(value);
      layers.title.replaceChildren();
      layers.title.hidden = !title;
      if (title) {
        layers.title.innerHTML = `<span ${art.titleAttributes(title)}></span>`;
        layers.title.firstElementChild.textContent = title.label;
        layers.title.firstElementChild.title = title.label;
      }
    } else {
      layers[kind].innerHTML = value ? art[kind](value) || '' : '';
      if (kind === 'border') updateBorderClass();
    }
  }

  try {
    for (const kind of Object.keys(fields)) {
      update(kind);
      fields[kind].addEventListener('change', () => update(kind));
    }
    space.hidden = false;
    layout();
    for (const input of radio) input.addEventListener('change', layout);
    if ('ResizeObserver' in window) new ResizeObserver(fit).observe(viewport);
    else window.addEventListener('resize', fit);
  } catch (err) {
    showError();
    console.error('Cosmetics fitting room:', err);
  }
})();
