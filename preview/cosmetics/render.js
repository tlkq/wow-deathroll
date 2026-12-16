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

  // Work in the painting's 1280 × 256 space. The iris and pupil share a rig;
  // ten individually painted poses redraw the rim and cheek around that axis.
  // Unique fragment IDs allow more than one copy at the same table.
  let eyeIndex = 0;
  function nyalothaEye(art, gaze) {
    const id = 'ny-eye-' + (++eyeIndex);
    const ref = (name) => `url(#${id}-${name})`;
    const base = attr(url(art.base)), paintedGaze = attr(url(gaze.src));
    const blinkCels = attr(url('backgrounds/nyalotha/blink-cels.webp'));
    const field = 'M632 56 C659 49 679 22 711 15 C739 8 768 13 792 27 C816 40 826 47 850 48 C824 54 806 75 783 85 C767 93 747 93 735 93 C702 94 678 85 661 73 C646 63 637 59 632 56 Z';
    return `<svg class="fx-nyalotha-rig" viewBox="0 0 1280 256" visibility="hidden" aria-hidden="true" focusable="false">
      <defs>
        <clipPath id="${id}-socket"><path d="${field} M735.8 65 L732 94 L740.5 94 Z" clip-rule="evenodd"/></clipPath>
        <clipPath id="${id}-pupil"><ellipse cx="736" cy="50" rx="19" ry="18.5"/></clipPath>
        <clipPath id="${id}-iris-repair"><path d="M734.7 63 C734 71 733 83 729.8 98 H742.8 C739.5 86 738.5 72 737 63 Z"/></clipPath>
        <clipPath id="${id}-vapor"><path d="M0 0 H1280 V256 H0 Z M712 26 H761 V75 H712 Z" clip-rule="evenodd"/></clipPath>
        <radialGradient id="${id}-iris-edge">
          <stop offset=".89" stop-color="white"/><stop offset="1" stop-color="white" stop-opacity="0"/>
        </radialGradient>
        <radialGradient id="${id}-white-edge">
          <stop offset=".73" stop-color="white"/><stop offset="1" stop-color="white" stop-opacity="0"/>
        </radialGradient>
        <mask id="${id}-iris" maskUnits="userSpaceOnUse" x="673" y="0" width="126" height="109"><ellipse cx="736" cy="50" rx="55" ry="53" fill="${ref('iris-edge')}"/></mask>
        <mask id="${id}-sclera" maskUnits="userSpaceOnUse" x="652" y="0" width="172" height="106"><ellipse cx="736" cy="51" rx="82" ry="55" fill="${ref('white-edge')}"/></mask>
        <linearGradient id="${id}-white" gradientUnits="userSpaceOnUse" x1="658" y1="45" x2="816" y2="57">
          <stop stop-color="#493047"/><stop offset=".23" stop-color="#784950"/><stop offset=".45" stop-color="#96635c"/>
          <stop offset=".73" stop-color="#87566c"/><stop offset="1" stop-color="#57356c"/>
        </linearGradient>
        <linearGradient id="${id}-falloff" gradientUnits="userSpaceOnUse" x1="736" y1="8" x2="736" y2="92">
          <stop stop-color="#2e1b33" stop-opacity=".92"/><stop offset=".43" stop-color="#4d2a49" stop-opacity=".06"/>
          <stop offset=".67" stop-color="#361d40" stop-opacity="0"/><stop offset="1" stop-color="#47244f" stop-opacity=".48"/>
        </linearGradient>
        <clipPath id="${id}-blink-cel">
          <path d="M600 0 H880 V112 H600 Z M735.8 65 L729.2 112 H743.5 Z" clip-rule="evenodd"/>
        </clipPath>
      </defs>
      <g clip-path="${ref('socket')}">
        <g mask="${ref('sclera')}">
          <path d="${field}" fill="${ref('white')}"/>
          <svg x="652" y="15" style="width:88px;height:81px" viewBox="649 37 31 39" preserveAspectRatio="none" opacity=".50">
            <image href="${base}" width="1280" height="256"/>
          </svg>
          <path d="${field}" fill="${ref('falloff')}"/>
        </g>
        <g class="fx-nyalotha-orb" mask="${ref('iris')}">
          <image href="${base}" width="1280" height="256"/>
          <!-- Replace only the baked spire INSIDE the moving texture. Its true
               silhouette stays untouched below, in the stationary socket. -->
          <g clip-path="${ref('iris-repair')}"><image href="${base}" width="1280" height="256" transform="translate(-13 0)"/></g>
          <image href="${paintedGaze}" width="1280" height="256" clip-path="${ref('pupil')}"/>
        </g>
        <path d="M718 35c2.3-2.1 4.4-2.7 7.8-2.4" fill="none" stroke="#ffe0ad" stroke-width="2.2" stroke-linecap="round" opacity=".66"/>
      </g>
      <g clip-path="${ref('blink-cel')}">
        <image class="fx-nyalotha-blink-cels" href="${blinkCels}" x="600" y="0" width="280" height="1232" visibility="hidden"/>
      </g>
      <image href="${paintedGaze}" width="1280" height="256" clip-path="${ref('vapor')}"/>
    </svg>`;
  }

  function background(id) {
    const art = backgrounds.get(id);
    if (!art) return '';
    const layers = [{ src: art.base }, ...(art.layers || [])];
    const gaze = id === 'nyalotha' && layers.find((layer) => layer.class === 'fx-background-nyalotha-2');
    const rig = gaze ? nyalothaEye(art, gaze) : '';
    const artLayers = layers.map((layer) => image(layer, 'object-position:' + (layer.focus || art.focus || '60% 50%')));
    if (rig) artLayers.splice(1, 0, rig);  // The lower spires paint in front of the eye.
    return `<div class="cosmetic-bg-stack">${artLayers.join('')}</div>`;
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
