// Indicative floor plans in metres: [name, x, y, w, h]
const NS = 'http://www.w3.org/2000/svg';
const LAYOUTS = {
  T2: [['Balcony', 0, 0, 6.2, 1.6], ['Living & dining', 0, 1.6, 6.2, 4.4], ['Kitchen', 6.2, 0, 4.2, 3.0], ['Utility', 6.2, 3.0, 2.0, 1.6], ['Bath 2', 8.2, 3.0, 2.2, 1.6], ['Foyer', 6.2, 4.6, 4.2, 1.4], ['Bedroom 2', 0, 6.0, 3.8, 3.4], ['Bath 1', 3.8, 6.0, 1.9, 3.4], ['Master bedroom', 5.7, 6.0, 4.7, 3.4]],
  T3: [['Balcony', 0, 0, 7.2, 1.6], ['Living & dining', 0, 1.6, 7.2, 4.6], ['Kitchen', 7.2, 0, 6.4, 3.0], ['Utility', 7.2, 3.0, 2.6, 1.6], ['Powder', 9.8, 3.0, 2.0, 1.6], ['Store', 11.8, 3.0, 1.8, 1.6], ['Foyer', 7.2, 4.6, 6.4, 1.6], ['Bedroom 2', 0, 6.2, 3.8, 4.0], ['Bath 2', 3.8, 6.2, 2.0, 2.0], ['Bath 3', 3.8, 8.2, 2.0, 2.0], ['Bedroom 3', 5.8, 6.2, 3.4, 4.0], ['Master bedroom', 9.2, 6.2, 4.4, 4.0], ['Balcony 2', 9.2, 10.2, 4.4, 1.4]],
  T3S: [['Balcony', 0, 0, 8.0, 1.8], ['Living & dining', 0, 1.8, 8.0, 4.8], ['Kitchen', 8.0, 0, 6.6, 3.2], ['Utility', 8.0, 3.2, 2.8, 1.6], ['Powder', 10.8, 3.2, 1.9, 1.6], ['Study', 12.7, 3.2, 1.9, 3.4], ['Foyer', 8.0, 4.8, 4.7, 1.8], ['Bedroom 2', 0, 6.6, 4.0, 4.2], ['Bath 2', 4.0, 6.6, 2.0, 2.1], ['Bath 3', 4.0, 8.7, 2.0, 2.1], ['Bedroom 3', 6.0, 6.6, 3.6, 4.2], ['Master bedroom', 9.6, 6.6, 5.0, 4.2], ['Balcony 2', 9.6, 10.8, 5.0, 1.4]],
  PH: [['Sky terrace & pool', 0, 0, 20, 3.4], ['Living', 0, 3.4, 8.4, 6.0], ['Dining', 8.4, 3.4, 5.2, 6.0], ['Kitchen', 13.6, 3.4, 6.4, 3.6], ['Pantry', 13.6, 7.0, 3.2, 2.4], ['Staff room', 16.8, 7.0, 3.2, 2.4], ['Family lounge', 0, 9.4, 5.6, 4.6], ['Foyer', 5.6, 9.4, 4.0, 2.0], ['Powder', 5.6, 11.4, 2.0, 2.6], ['Bath 4', 7.6, 11.4, 2.0, 2.6], ['Bedroom 4', 9.6, 9.4, 3.6, 4.6], ['Bedroom 3', 13.2, 9.4, 3.4, 4.6], ['Bedroom 2', 16.6, 9.4, 3.4, 4.6], ['Master suite', 0, 14.0, 7.6, 4.6], ['Walk-in wardrobe', 7.6, 14.0, 3.0, 2.3], ['Master bath', 7.6, 16.3, 3.0, 2.3], ['Bath 2', 10.6, 14.0, 2.4, 2.3], ['Bath 3', 10.6, 16.3, 2.4, 2.3], ['Study', 13.0, 14.0, 3.6, 4.6], ['Media room', 16.6, 14.0, 3.4, 4.6]],
};
export const PLAN_TYPES = Object.keys(LAYOUTS);
const s = (tag, attrs, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; };
const txt = (p, x, y, str, attrs = {}) => { const t = s('text', { x, y, ...attrs }, p); t.textContent = str; return t; };
const ftin = (m) => { const inch = Math.round(m * 39.3701); return `${Math.floor(inch / 12)}'${inch % 12}"`; };
const outdoor = (n) => /balcony|terrace/i.test(n);

export function drawPlan(svg, type) {
  const L = LAYOUTS[type]; svg.innerHTML = '';
  const W = Math.max(...L.map((r) => r[1] + r[3])), H = Math.max(...L.map((r) => r[2] + r[4]));
  const sc = Math.min(64, 900 / W), pad = 30;
  svg.setAttribute('viewBox', `0 0 ${W * sc + pad * 2} ${H * sc + pad * 2 + 40}`);
  const defs = s('defs', {}, svg);
  const hp = s('pattern', { id: 'hatch', width: 8, height: 8, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' }, defs);
  s('rect', { width: 8, height: 8, fill: '#f6efe2' }, hp); s('line', { x1: 0, y1: 0, x2: 0, y2: 8, stroke: '#d8c7a6', 'stroke-width': 2 }, hp);
  const X = (m) => pad + m * sc, Y = (m) => pad + m * sc;
  L.forEach(([n, x, y, w, h]) => {
    const g = s('g', { class: 'room' + (outdoor(n) ? ' balcony' : '') }, svg);
    s('rect', { x: X(x), y: Y(y), width: w * sc, height: h * sc, class: 'rf' }, g);
    s('rect', { x: X(x), y: Y(y), width: w * sc, height: h * sc, class: 'iwall' }, g);
    const small = w * sc < 120 || h * sc < 70;
    txt(g, X(x + w / 2), Y(y + h / 2) - (small ? 2 : 4), n, { 'text-anchor': 'middle', class: 'rname', style: small ? 'font-size:11px' : '' });
    txt(g, X(x + w / 2), Y(y + h / 2) + (small ? 12 : 14), `${ftin(w)} × ${ftin(h)}`, { 'text-anchor': 'middle', class: 'rdim', style: small ? 'font-size:10px' : '' });
  });
  const ind = L.filter((r) => !outdoor(r[0]));
  const minX = Math.min(...ind.map((r) => r[1])), minY = Math.min(...ind.map((r) => r[2])), maxX = Math.max(...ind.map((r) => r[1] + r[3])), maxY = Math.max(...ind.map((r) => r[2] + r[4]));
  s('rect', { x: X(minX), y: Y(minY), width: (maxX - minX) * sc, height: (maxY - minY) * sc, class: 'wall' }, svg);
  const by = Y(H) + 26;
  s('rect', { x: pad, y: by, width: sc, height: 5, fill: '#1c1c1f' }, svg); s('rect', { x: pad + sc, y: by, width: sc, height: 5, fill: '#fff', stroke: '#1c1c1f' }, svg);
  txt(svg, pad + sc * 2 + 10, by + 6, '2 m · indicative plan', { class: 'rdim' });
}
