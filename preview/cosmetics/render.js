// Runtime renderers for /preview only. Account ownership and catalog metadata stay in DR_CATALOG.
(() => {
  'use strict';
  const catalog = window.DR_COSMETIC_MANIFEST;
  if (!catalog) return;

  const root = new URL('.', document.currentScript.src);
  const assets = (key) => new Map(catalog[key].map((art) => [art.id, art]));
  const backgrounds = assets('backgrounds'), emblems = assets('emblems'), borders = assets('borders');
  const unchangedTitles = new Set(catalog.titles.unchanged);
  const attr = (value) => String(value).replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;');
  const url = (src) => new URL(src, root).href;
  const px = (parts) => parts.map((n) => n + 'px').join(' ');
  const image = (layer, style = '') => `<img src="${attr(url(layer.src))}" alt="" loading="lazy" decoding="async"${layer.class ? ` class="${attr(layer.class)}"` : ''}${style ? ` style="${attr(style)}"` : ''}>`;

  function background(id) {
    const art = backgrounds.get(id);
    if (!art) return '';
    const layers = [{ src: art.base }, ...(art.layers || [])];
    return `<div class="cosmetic-bg-stack">${layers.map((layer) => image(layer, 'object-position:' + (layer.focus || art.focus || '60% 50%'))).join('')}</div>`;
  }

  function emblem(id) {
    const art = emblems.get(id);
    if (!art) return '';
    const layers = [{ src: art.base }, ...(art.layers || [])];
    return `<span class="cosmetic-emblem-stack" data-tier="${attr(art.tier)}" aria-hidden="true">${layers.map((layer) => image(layer)).join('')}</span>`;
  }

  function borderClasses(id) {
    const art = borders.get(id);
    return art ? ` has-cosmetic-border cosmetic-border-${art.tier}` : '';
  }

  function border(id) {
    const art = borders.get(id);
    if (!art) return '';
    const { edge } = art;
    const edgeStyle = edge && `border-width:${px(edge.width)};border-image:url("${url(edge.src)}") ${edge.slice.join(' ')} / ${px(edge.width)} / ${px(edge.outset || [0, 0, 0, 0])} ${edge.repeat || 'stretch'}`;
    const edgeHtml = edge ? `<span class="cosmetic-edge${edge.class ? ' ' + attr(edge.class) : ''}" style="${attr(edgeStyle)}"></span>` : '';
    const pieces = (art.pieces || []).map((piece) => {
      const [vert, horiz] = piece.at.split(' ');
      const x = horiz === 'center' ? `left:calc(50% + ${(piece.x || 0) - piece.w / 2}px)` : `${horiz}:${piece.x || 0}px`;
      return image(piece, `width:${piece.w}px;height:${piece.h}px;${vert}:${piece.y || 0}px;${x}`);
    }).join('');
    return `<span class="cosmetic-border" aria-hidden="true">${edgeHtml}${pieces}</span>`;
  }

  function titleAttributes(title, baseClass = 'cc-title') {
    const original = title.exclusive || unchangedTitles.has(title.id);
    const classes = `${baseClass} title-${title.rarity}${title.id === 'creator' ? ' gm-title' : ''}${original ? '' : ' art-title'}`;
    return `class="${attr(classes)}"${original ? '' : ` data-title="${attr(title.id)}"`}`;
  }

  window.DR_COSMETIC_ART = Object.freeze({ catalog, background, emblem, borderClasses, border, titleAttributes });
})();
