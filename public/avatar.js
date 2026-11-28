// Avatar options + SVG renderer. Shared by the browser and the server.
(function (root) {
  const OPTIONS = {
    skin: ['#f9d7c0', '#f1c09a', '#e0a27a', '#c68456', '#8d5a3b', '#5c3a24'],
    color: ['#e63946', '#f77f00', '#fcbf49', '#2a9d8f', '#06d6a0', '#118ab2',
            '#3a86ff', '#8338ec', '#c77dff', '#ff006e', '#6d6875', '#264653'],
    hair: ['none', 'short', 'spiky', 'long', 'curly'],
    hairColor: ['#1b1b1b', '#5a3825', '#a0522d', '#e8c170', '#d9480f', '#9b9b9b', '#7b2cbf'],
    eyes: ['dots', 'happy', 'wink', 'sleepy', 'cool'],
    mouth: ['smile', 'grin', 'open', 'flat', 'tongue'],
    hat: ['none', 'cap', 'crown', 'beanie', 'party', 'headphones', 'wizard', 'viking', 'ninja', 'halo'],
    pet: ['none', 'cat', 'dog', 'dragon'],
  };

  const LABELS = {
    skin: 'Skin', color: 'Team color', hair: 'Hair', hairColor: 'Hair color',
    eyes: 'Eyes', mouth: 'Mouth', hat: 'Hat', pet: 'Pet',
  };

  function defaults() {
    return { skin: OPTIONS.skin[1], color: OPTIONS.color[6], hair: 'short',
             hairColor: OPTIONS.hairColor[1], eyes: 'dots', mouth: 'smile', hat: 'none', pet: 'none' };
  }

  // allowed(key, value) can hide locked items (e.g. items unlocked by level).
  function random(allowed) {
    const a = {};
    for (const k of Object.keys(OPTIONS)) {
      const vals = OPTIONS[k].filter((v) => !allowed || allowed(k, v));
      a[k] = vals[Math.floor(Math.random() * vals.length)];
    }
    if (Math.random() < 0.5) a.pet = 'none';
    return a;
  }

  // Only allow known values (protects against injected SVG).
  function sanitize(input) {
    const d = defaults();
    const out = {};
    for (const k of Object.keys(OPTIONS)) {
      out[k] = input && OPTIONS[k].includes(input[k]) ? input[k] : d[k];
    }
    return out;
  }

  function shade(hex, amt) {
    const n = parseInt(hex.slice(1), 16);
    const f = (v) => Math.max(0, Math.min(255, v + amt));
    const r = f(n >> 16), g = f((n >> 8) & 255), b = f(n & 255);
    return '#' + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1);
  }

  function eyes(type) {
    const ink = '#222';
    const s = `stroke="${ink}" stroke-width="2.6" stroke-linecap="round" fill="none"`;
    switch (type) {
      case 'happy': return `<path d="M37 44 Q41 38 45 44" ${s}/><path d="M55 44 Q59 38 63 44" ${s}/>`;
      case 'wink': return `<circle cx="41" cy="42" r="3" fill="${ink}"/><path d="M55 43 Q59 39 63 43" ${s}/>`;
      case 'sleepy': return `<path d="M37 43 Q41 46 45 43" ${s}/><path d="M55 43 Q59 46 63 43" ${s}/>`;
      case 'cool': return `<rect x="33" y="37" width="15" height="9" rx="3" fill="#111"/>` +
        `<rect x="52" y="37" width="15" height="9" rx="3" fill="#111"/>` +
        `<path d="M48 40 L52 40" stroke="#111" stroke-width="2.5"/>` +
        `<path d="M36 39 L41 39" stroke="#fff" stroke-width="1.5" opacity=".6"/>`;
      default: return `<circle cx="41" cy="42" r="3.2" fill="${ink}"/><circle cx="59" cy="42" r="3.2" fill="${ink}"/>`;
    }
  }

  function mouth(type) {
    const s = 'stroke="#3b1f1f" stroke-width="2.6" stroke-linecap="round"';
    switch (type) {
      case 'grin': return `<path d="M40 52 Q50 64 60 52 Z" fill="#fff" ${s} stroke-linejoin="round"/>`;
      case 'open': return `<ellipse cx="50" cy="56" rx="5" ry="6" fill="#6b1d1d"/>`;
      case 'flat': return `<path d="M43 55 L57 55" ${s}/>`;
      case 'tongue': return `<path d="M42 53 Q50 60 58 53" fill="none" ${s}/><ellipse cx="53" cy="58" rx="3.5" ry="4" fill="#ff7b9c"/>`;
      default: return `<path d="M42 53 Q50 60 58 53" fill="none" ${s}/>`;
    }
  }

  function hairBack(a) {
    if (a.hair === 'long') return `<path d="M25 42 Q22 78 30 84 L70 84 Q78 78 75 42 Z" fill="${a.hairColor}"/>`;
    return '';
  }

  function hairTop(a) {
    const c = a.hairColor;
    switch (a.hair) {
      case 'short':
      case 'long': return `<path d="M25 42 Q26 17 50 17 Q74 17 75 42 Q68 29 50 28 Q33 29 25 42 Z" fill="${c}"/>`;
      case 'spiky': return `<path d="M25 40 L28 22 L35 28 L39 15 L46 25 L52 12 L57 25 L64 16 L66 28 L73 22 L75 40 Q66 29 50 29 Q34 29 25 40 Z" fill="${c}"/>`;
      case 'curly': return [[29, 33], [35, 24], [44, 19], [55, 19], [64, 24], [71, 33], [50, 25], [39, 28], [61, 28]]
        .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="8" fill="${c}"/>`).join('');
      default: return '';
    }
  }

  function hat(a) {
    const c = a.color, dark = shade(a.color, -40);
    switch (a.hat) {
      case 'cap': return `<path d="M25 36 Q26 13 50 13 Q74 13 75 36 Z" fill="${c}"/>` +
        `<path d="M50 32 L88 33 Q88 39 74 38 L50 37 Z" fill="${dark}"/><circle cx="50" cy="14" r="2.5" fill="${dark}"/>`;
      case 'crown': return `<path d="M29 31 L28 11 L38 21 L50 6 L62 21 L72 11 L71 31 Z" fill="#f5c518" stroke="#c99a06" stroke-width="2" stroke-linejoin="round"/>` +
        `<circle cx="50" cy="22" r="3" fill="#e63946"/><circle cx="38" cy="26" r="2" fill="#118ab2"/><circle cx="62" cy="26" r="2" fill="#118ab2"/>`;
      case 'beanie': return `<path d="M25 34 Q25 10 50 10 Q75 10 75 34 Z" fill="${c}"/>` +
        `<rect x="23" y="29" width="54" height="9" rx="4" fill="${dark}"/><circle cx="50" cy="8" r="6" fill="#fff"/>`;
      case 'party': return `<path d="M38 26 L50 0 L62 26 Z" fill="${c}"/>` +
        `<path d="M44 13 L56 13 M41 20 L59 20" stroke="#fff" stroke-width="2.5"/><circle cx="50" cy="1" r="4" fill="#fcbf49"/>`;
      case 'headphones': return `<path d="M24 44 Q24 14 50 14 Q76 14 76 44" fill="none" stroke="#222" stroke-width="5"/>` +
        `<rect x="18" y="38" width="11" height="17" rx="5" fill="${c}"/><rect x="71" y="38" width="11" height="17" rx="5" fill="${c}"/>`;
      case 'wizard': return `<path d="M30 30 L52 -4 L70 30 Z" fill="#5a3e9b"/>` +
        `<ellipse cx="50" cy="30" rx="27" ry="6" fill="#47307d"/>` +
        `<path d="M48 10 l2 -5 l2 5 l5 0 l-4 3 l2 5 l-5 -3 l-5 3 l2 -5 l-4 -3 Z" fill="#fcbf49"/><circle cx="60" cy="22" r="2" fill="#fcbf49"/>`;
      case 'viking': return `<path d="M17 32 Q8 20 12 6 Q18 22 27 26 Z" fill="#f4ecd8" stroke="#b9ab8c" stroke-width="1.5"/>` +
        `<path d="M83 32 Q92 20 88 6 Q82 22 73 26 Z" fill="#f4ecd8" stroke="#b9ab8c" stroke-width="1.5"/>` +
        `<path d="M24 36 Q24 12 50 12 Q76 12 76 36 Z" fill="#8d99ae"/><rect x="23" y="31" width="54" height="7" rx="3" fill="#5c677d"/>` +
        `<rect x="47" y="12" width="6" height="24" fill="#5c677d"/>`;
      case 'ninja': return `<rect x="24" y="27" width="52" height="9" rx="3" fill="${c}"/>` +
        `<path d="M74 30 Q86 26 90 34 Q84 33 80 38 Z" fill="${dark}"/><path d="M74 33 Q84 38 86 46 Q80 42 75 40 Z" fill="${c}"/>`;
      case 'halo': return `<ellipse cx="50" cy="12" rx="17" ry="5" fill="none" stroke="#ffd60a" stroke-width="3.5"/>` +
        `<ellipse cx="50" cy="12" rx="17" ry="5" fill="none" stroke="#fff3a6" stroke-width="1" opacity=".8"/>`;
      default: return '';
    }
  }

  // A little pet sitting in the bottom-right corner.
  function pet(a) {
    switch (a.pet) {
      case 'cat': return `<g transform="translate(58 64)">` +
        `<path d="M3 8 L5 -2 L11 5 Z M25 8 L23 -2 L17 5 Z" fill="#f28c28"/><circle cx="14" cy="13" r="11" fill="#f4a259"/>` +
        `<circle cx="10" cy="12" r="1.8" fill="#222"/><circle cx="18" cy="12" r="1.8" fill="#222"/><path d="M12 17 Q14 19 16 17" stroke="#222" stroke-width="1.3" fill="none"/>` +
        `<path d="M2 15 L8 15 M20 15 L26 15" stroke="#7a4a1d" stroke-width="1"/></g>`;
      case 'dog': return `<g transform="translate(58 64)">` +
        `<circle cx="14" cy="13" r="11" fill="#c08552"/><ellipse cx="4" cy="12" rx="4" ry="8" fill="#7a4a2a"/><ellipse cx="24" cy="12" rx="4" ry="8" fill="#7a4a2a"/>` +
        `<circle cx="10" cy="11" r="1.8" fill="#222"/><circle cx="18" cy="11" r="1.8" fill="#222"/><ellipse cx="14" cy="16" rx="3" ry="2.2" fill="#222"/>` +
        `<path d="M14 18 L14 21" stroke="#222" stroke-width="1.2"/></g>`;
      case 'dragon': return `<g transform="translate(56 62)">` +
        `<path d="M6 6 L9 -3 L12 5 L16 -4 L19 5 L23 -2 L24 8 Z" fill="#2a9d8f"/><circle cx="16" cy="15" r="12" fill="#52b788"/>` +
        `<ellipse cx="16" cy="21" rx="8" ry="4" fill="#b7e4c7"/><circle cx="11" cy="13" r="2.4" fill="#fff"/><circle cx="21" cy="13" r="2.4" fill="#fff"/>` +
        `<circle cx="11.5" cy="13.5" r="1.3" fill="#222"/><circle cx="21.5" cy="13.5" r="1.3" fill="#222"/><circle cx="13" cy="20" r="1" fill="#2d6a4f"/><circle cx="19" cy="20" r="1" fill="#2d6a4f"/></g>`;
      default: return '';
    }
  }

  function svg(input, size) {
    const a = sanitize(input);
    const px = size || 100;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="${px}" height="${px}">` +
      hairBack(a) +
      `<path d="M16 100 Q19 71 50 69 Q81 71 84 100 Z" fill="${a.color}"/>` +
      `<path d="M42 70 L50 79 L58 70" fill="${shade(a.color, -35)}"/>` +
      `<circle cx="50" cy="44" r="24" fill="${a.skin}"/>` +
      `<circle cx="36" cy="51" r="4" fill="#ff8fa3" opacity=".35"/><circle cx="64" cy="51" r="4" fill="#ff8fa3" opacity=".35"/>` +
      eyes(a.eyes) + mouth(a.mouth) + hairTop(a) + hat(a) + pet(a) +
      `</svg>`;
  }

  const Avatar = { OPTIONS, LABELS, defaults, random, sanitize, svg, shade };
  if (typeof module !== 'undefined' && module.exports) module.exports = Avatar;
  else root.Avatar = Avatar;
})(this);
