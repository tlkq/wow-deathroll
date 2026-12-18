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

  // WebKit may draw a missing-image tile for a failed SVG image. Start the
  // optional rig only after its assets load; otherwise keep the original still.
  const artRequested = new Set();
  function prepareCosmeticArt(key, ...files) {
    if (artRequested.has(key)) return;
    artRequested.add(key);
    Promise.all(files.map((file) => new Promise((resolve, reject) => {
      const asset = new Image();
      asset.onload = resolve;
      asset.onerror = reject;
      asset.src = url(file);
    }))).then(() => document.documentElement.classList.add('cosmetic-ready-' + key), () => {});
  }

  const paintedStill = 'backgrounds/karazhan/painted-complete.webp';
  let paintedRequested = false;
  let paintedId = 0;
  function preloadPaintedArt(src) {
    return new Promise((resolve, reject) => {
      const asset = new Image();
      asset.onerror = reject;
      asset.onload = () => {
        if (asset.decode) asset.decode().then(resolve, reject);
        else resolve();
      };
      asset.src = src;
    });
  }
  function karazhanPainted(art) {
    const folder = 'backgrounds/karazhan/';
    const open = url(folder + 'painted-open.webp');
    const cels = url(folder + 'painted-cels.webp');
    if (!paintedRequested) {
      paintedRequested = true;
      // A failed or pending motion dependency never obscures the complete
      // painted still. If even the new still fails, keep the original art.
      const still = preloadPaintedArt(url(art.base)).then(() => {
        document.documentElement.style.setProperty('--karazhan-painted-still-visible', 'visible');
      });
      Promise.all([still, preloadPaintedArt(open), preloadPaintedArt(cels)])
        .then(() => document.documentElement.classList.add('cosmetic-ready-karazhan-painted'))
        .catch(() => {});
    }
    const focus = 'object-position:' + art.focus;
    const fallback = image({ src: folder + 'base.webp' }, focus)
      + image({ src: folder + 'nightwatch.webp' }, focus);
    const assembled = image({ src: art.base, class: 'fx-karazhan-painted-still' },
      focus + ';visibility:var(--karazhan-painted-still-visible,hidden)');
    const crop = 'karazhan-painted-' + (++paintedId);
    return `<div class="cosmetic-bg-stack">${fallback}${assembled}
      <svg class="fx-karazhan-painted-rig" viewBox="0 0 1280 256" visibility="hidden" aria-hidden="true" focusable="false">
        <image href="${attr(open)}" width="1280" height="256"/>
        <defs><clipPath id="${crop}"><rect x="512" y="143" width="266" height="113"/></clipPath></defs>
        <g clip-path="url(#${crop})">
          <image class="fx-karazhan-painted-cels" href="${attr(cels)}" x="510" y="141" width="2430" height="1053"/>
        </g>
      </svg>
    </div>`;
  }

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

  // Animate the authored material in plate coordinates, not the crucible or
  // its old cutout. The fixed aperture shows exactly one 114 × 124 drawing.
  let blackrockIndex = 0;
  function blackrockPour() {
    prepareCosmeticArt('blackrock', 'backgrounds/blackrock/flow-cels.webp');
    const clip = 'blackrock-flow-' + (++blackrockIndex);
    const cels = attr(url('backgrounds/blackrock/flow-cels.webp'));
    return `<svg class="fx-blackrock-pour" viewBox="0 0 1280 256" visibility="hidden" aria-hidden="true" focusable="false">
      <defs><clipPath id="${clip}"><rect x="714" y="116" width="114" height="124"/></clipPath></defs>
      <g clip-path="url(#${clip})">
        <image class="fx-blackrock-flow-cels" href="${cels}" x="714" y="116" width="114" height="5952"/>
      </g>
    </svg>`;
  }

  // Trace the actual west skyline in plate coordinates. Bats pass behind
  // the painted stone; the smaller ones fly and stroke on separate phases.
  let bloodcastleIndex = 0;
  function bloodcastleFlight() {
    prepareCosmeticArt('bloodcastle', 'backgrounds/bloodcastle/bat-cels.webp');
    const id = 'bloodcastle-bat-' + (++bloodcastleIndex);
    const cels = attr(url('backgrounds/bloodcastle/bat-cels.webp'));
    const flock = ['far', 'mid', 'near'].map((distance) => `
      <g class="fx-bloodcastle-bat fx-bloodcastle-${distance}">
        <g clip-path="url(#${id}-cel)">
          <image class="fx-bloodcastle-bat-cels" href="${cels}" x="-48" y="-36" width="1344" height="72"/>
        </g>
      </g>`).join('');
    return `<svg class="fx-bloodcastle-flock" viewBox="0 0 1280 256" visibility="hidden" aria-hidden="true" focusable="false">
      <defs>
        <clipPath id="${id}-sky">
          <path d="M0 0H781L780 31L776 62L771 57L768 46L766 76L759 89L755 88L752 70L751 61L748 77L747 88L744 90L744 103L738 113L735 110L733 97L731 107L729 119L723 127L721 121L718 111L716 96L714 114L712 124L707 127L705 119L703 125L701 129L700 143L692 147L689 141L687 134L685 143L680 146L679 160L672 166L667 167L664 160L662 163L661 169L654 175L650 180L586 182L581 166L572 159L570 144L565 157L561 165L558 180L0 182Z"/>
        </clipPath>
        <clipPath id="${id}-cel"><rect x="-48" y="-36" width="96" height="72"/></clipPath>
      </defs>
      <g clip-path="url(#${id}-sky)">${flock}</g>
    </svg>`;
  }

  // Painted cel rigs from the manifest: each window steps through frames of
  // the painting itself, clipped over the same spot of the still art. The
  // still stays as it is for Motion Off and whenever an atlas fails to load.
  let celIndex = 0;
  function celKey(kind, id) { return `cel-${kind}-${id}`; }
  function celRig(kind, art, size) {
    if (!art.cels || !art.cels.length) return '';
    const key = celKey(kind, art.id);
    prepareCosmeticArt(key, ...art.cels.map((cel) => cel.src));
    const n = ++celIndex;
    const windows = art.cels.map((cel, i) => {
      const clip = `${key}-${n}-${i}`;
      return `<clipPath id="${clip}"><rect x="${cel.x}" y="${cel.y}" width="${cel.w}" height="${cel.h}"/></clipPath>`;
    }).join('');
    const images = art.cels.map((cel, i) => `<g clip-path="url(#${key}-${n}-${i})"><image class="fx-cel fx-cel-${kind}-${attr(art.id)}-${i + 1}" href="${attr(url(cel.src))}" x="${cel.x}" y="${cel.y}" width="${cel.w}" height="${cel.h * cel.frames}" preserveAspectRatio="none"/></g>`).join('');
    const focus = (art.focus || '60% 50%').split(/\s+/).map((v) => parseFloat(v) / 100);
    const style = kind === 'background' ? ` style="--cel-fx:${focus[0]};--cel-fy:${focus[1]}"` : '';
    return `<svg class="fx-cel-rig fx-cel-rig-${kind} fx-cel-rig-${kind}-${attr(art.id)}"${style} viewBox="0 0 ${size[0]} ${size[1]}" visibility="hidden" aria-hidden="true" focusable="false"><defs>${windows}</defs>${images}</svg>`;
  }
  // Border windows sit inside one corner slice, which never stretches, so
  // image pixels map to CSS pixels by that corner's width/slice ratio.
  function borderCels(art) {
    if (!art.cels || !art.cels.length || !art.edge) return '';
    const key = celKey('border', art.id);
    prepareCosmeticArt(key, ...art.cels.map((cel) => cel.src));
    const { edge } = art;
    const [sT, sR, sB, sL] = edge.slice, [wT, wR, wB, wL] = edge.width, [oT, oR, oB, oL] = edge.outset || [0, 0, 0, 0];
    return art.cels.map((cel, i) => {
      const [vert, horiz] = cel.corner.split(' ');
      const sx = horiz === 'left' ? wL / sL : wR / sR, sy = vert === 'top' ? wT / sT : wB / sB;
      const w = cel.iw * sx, h = cel.ih * sy;
      const x = horiz === 'left' ? -oL + cel.ix * sx : -oR + (art.edgeSize[0] - cel.ix - cel.iw) * sx;
      const y = vert === 'top' ? -oT + cel.iy * sy : -oB + (art.edgeSize[1] - cel.iy - cel.ih) * sy;
      const box = `width:${w}px;height:${h}px;${vert}:${y}px;${horiz}:${x}px`;
      return `<span class="fx-cel-window fx-cel-window-border-${attr(art.id)}" style="${attr(box)}"><img class="fx-cel fx-cel-border-${attr(art.id)}-${i + 1}" src="${attr(url(cel.src))}" alt="" decoding="async" style="height:${cel.frames * 100}%"></span>`;
    }).join('');
  }

  function background(id) {
    if (id === 'creator') return '<span class="gm-horizon" aria-hidden="true"></span>';
    const art = backgrounds.get(id);
    if (!art) return '';
    if (id === 'karazhan' && art.base === paintedStill) return karazhanPainted(art);
    const layers = [{ src: art.base }, ...(art.layers || [])];
    const gaze = id === 'nyalotha' && layers.find((layer) => layer.class === 'fx-background-nyalotha-2');
    const rig = gaze ? nyalothaEye(art, gaze) : '';
    const artLayers = layers.map((layer) => image(layer, 'object-position:' + (layer.focus || art.focus || '60% 50%')));
    if (rig) artLayers.splice(1, 0, rig);  // The lower spires paint in front of the eye.
    if (id === 'blackrock') artLayers.push(blackrockPour());
    if (id === 'bloodcastle') artLayers.push(bloodcastleFlight());
    if (art.cels) artLayers.push(celRig('background', art, [1280, 256]));
    return `<div class="cosmetic-bg-stack">${artLayers.join('')}</div>`;
  }

  // The cavity changes shape and heat; the stone frame is still the
  // unmodified emblem under it. Each crop is aligned to 256px emblem art.
  let ragnarosIndex = 0;
  function ragnarosCore() {
    prepareCosmeticArt('ragnaros-core', 'emblems/m_combustion/core-cels.webp');
    const clip = 'ragnaros-core-cel-' + (++ragnarosIndex);
    const cels = attr(url('emblems/m_combustion/core-cels.webp'));
    return `<svg class="fx-ragnaros-core" viewBox="0 0 256 256" visibility="hidden" aria-hidden="true" focusable="false">
      <defs><clipPath id="${clip}"><rect x="43" y="70" width="162" height="132"/></clipPath></defs>
      <g clip-path="url(#${clip})">
        <image class="fx-ragnaros-core-cels" href="${cels}" x="43" y="70" width="162" height="6336"/>
      </g>
    </svg>`;
  }

  // The new folds replace the cloth in silk.webp, not its overlapping
  // staff tips. Their original pixels are painted over the new cloth.
  let marshalIndex = 0;
  function marshalBanners() {
    prepareCosmeticArt('marshal-banners', 'emblems/m_warlord/banner-cels.webp', 'emblems/m_warlord/banner-shafts.webp');
    const clip = 'marshal-cloth-cel-' + (++marshalIndex);
    const cels = attr(url('emblems/m_warlord/banner-cels.webp'));
    const shafts = attr(url('emblems/m_warlord/banner-shafts.webp'));
    return `<svg class="fx-grand-marshal-banners" viewBox="0 0 256 256" visibility="hidden" aria-hidden="true" focusable="false">
      <defs><clipPath id="${clip}"><rect x="0" y="26" width="256" height="182"/></clipPath></defs>
      <g clip-path="url(#${clip})">
        <image class="fx-grand-marshal-cels" href="${cels}" x="0" y="26" width="256" height="7280"/>
      </g>
      <image href="${shafts}" width="256" height="256"/>
    </svg>`;
  }

  function emblem(id) {
    if (id === 'creator') return '<span class="gm-jewel" aria-hidden="true">' + image({src: new URL(window.DR_CATALOG.EMBLEMS.creator.img, document.baseURI).href}) + '</span>';
    const art = emblems.get(id);
    if (!art) return '';
    const layers = [{ src: art.base }, ...(art.layers || [])];
    const rig = id === 'm_combustion' ? ragnarosCore() : id === 'm_warlord' ? marshalBanners() : celRig('emblem', art, [256, 256]);
    return `<span class="cosmetic-emblem-stack" data-tier="${attr(art.tier)}" aria-hidden="true">${layers.map((layer) => image(layer)).join('')}${rig}</span>`;
  }

  function borderClasses(id) {
    if (id === 'creator') return ' has-cosmetic-border cosmetic-border-mythic';
    const art = borders.get(id);
    return art ? ` has-cosmetic-border cosmetic-border-${art.tier}` : '';
  }

  // The two wisps share a clock, not a shape. Clip each half of the atlas
  // to its own root and paint the existing claw above both of them.
  function amethystCurls() {
    prepareCosmeticArt('amethyst', 'borders/epic/talon-cels.webp');
    const atlas = attr(url('borders/epic/talon-cels.webp'));
    return [['left', 0], ['right', 144]].map(([side, x]) => `
      <svg class="fx-amethyst-curl-clip fx-amethyst-curl-${side}" viewBox="${x} 0 144 72" preserveAspectRatio="none" visibility="hidden" aria-hidden="true" focusable="false">
        <image class="fx-amethyst-curl-cels" href="${atlas}" width="288" height="3456"/>
      </svg>`).join('');
  }

  // A nine-slice corner and rail scale differently. Both sections sample
  // the same authored heat cel in native border-image coordinates.
  function darkironHeat() {
    prepareCosmeticArt('darkiron', 'borders/darkiron/seam-cels.webp');
    const atlas = attr(url('borders/darkiron/seam-cels.webp'));
    return [['corner', 0, 111], ['rail', 111, 369]].map(([part, x, w]) => `
      <svg class="fx-darkiron-heat-clip fx-darkiron-heat-${part}" viewBox="${x} 0 ${w} 57" preserveAspectRatio="none" visibility="hidden" aria-hidden="true" focusable="false">
        <image class="fx-darkiron-heat-cels" href="${atlas}" width="480" height="2736"/>
      </svg>`).join('');
  }

  function border(id) {
    if (id === 'creator') return '<span class="cosmetic-border gm-ravens" aria-hidden="true"><span class="cosmetic-edge"></span><span class="gm-current"></span></span>';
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
    const curls = id === 'epic' ? amethystCurls() : '';
    const heat = id === 'darkiron' ? darkironHeat() : '';
    return `<span class="cosmetic-border" aria-hidden="true">${curls}${edgeHtml}${pieces}${heat}${borderCels(art)}</span>`;
  }

  function titleAttributes(title, baseClass = 'cc-title') {
    const original = title.exclusive || unchangedTitles.has(title.id);
    const classes = `${baseClass} title-${title.rarity}${title.id === 'creator' ? ' gm-title' : title.id === 'dawn' ? ' dawn-title' : title.id === 'ebon' ? ' ebon-title' : ''}${original ? '' : ' art-title'}`;
    return `class="${attr(classes)}"${original ? '' : ` data-title="${attr(title.id)}"`}`;
  }

  window.DR_COSMETIC_ART = Object.freeze({ catalog, background, emblem, borderClasses, border, titleAttributes });
})();
