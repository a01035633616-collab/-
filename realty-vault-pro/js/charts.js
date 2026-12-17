/* REALTY VAULT PRO — SVG 차트 (외부 라이브러리 없음)
 * 모든 마크에 data-tip 속성 → 전역 툴팁, 범례 클릭으로 계열 숨김/표시 */
(function (root) {
  'use strict';
  const PAL = ['#4C8DFF', '#2BB3A3', '#E0A93B', '#A3AFC2', '#8E7CF0', '#E5675C', '#53B96A', '#C77DBA'];
  const esc = (s) => String(s === null || s === undefined ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  let seq = 0;

  function niceTicks(min, max, n) {
    if (!isFinite(min) || !isFinite(max)) { min = 0; max = 1; }
    if (min === max) { if (min === 0) { max = 1; } else { const d = Math.abs(min) * 0.1; min -= d; max += d; } }
    const span = max - min, step0 = span / (n || 5);
    const mag = Math.pow(10, Math.floor(Math.log10(step0)));
    const err = step0 / mag;
    const step = (err >= 7.5 ? 10 : err >= 3.5 ? 5 : err >= 1.5 ? 2 : 1) * mag;
    const lo = Math.floor(min / step) * step, hi = Math.ceil(max / step) * step;
    const ticks = [];
    for (let v = lo; v <= hi + step * 0.5; v += step) ticks.push(Math.abs(v) < step * 1e-9 ? 0 : v);
    return { lo, hi, ticks };
  }

  function legend(id, series) {
    if (series.length < 2) return '';
    return `<div class="ch-legend">` + series.map((s, i) => `<button type="button" class="lg" data-chart="${id}" data-ser="${i}"><i style="background:${s.color || PAL[i % PAL.length]}"></i>${esc(s.name)}</button>`).join('') + '</div>';
  }

  /** 막대/선 혼합 차트
   * o = {labels, series:[{name, values, type:'bar'|'line', color, axis:1|2, dash}], stacked, fmt, fmt2, height, title, yLabel}
   */
  function xy(o) {
    const id = o.id || 'ch' + ++seq;
    const W = o.W || 820, H = o.height || 300, padL = 74, padR = o.series.some((s) => s.axis === 2) ? 74 : 18, padT = o.yLabel ? 30 : 14, padB = 46;
    const iw = W - padL - padR, ih = H - padT - padB;
    const labels = o.labels || [];
    const n = labels.length;
    if (!n) return `<div class="ch-empty">표시할 데이터가 없습니다</div>`;
    const fmt = o.fmt || ((v) => v.toLocaleString());
    const fmt2 = o.fmt2 || fmt;
    const bars = o.series.filter((s) => (s.type || 'bar') === 'bar' && s.axis !== 2);
    const lines1 = o.series.filter((s) => s.type === 'line' && s.axis !== 2);
    const lines2 = o.series.filter((s) => s.axis === 2);
    let mn = 0, mx = 0;
    if (o.stacked) {
      for (let i = 0; i < n; i++) { let p = 0, q = 0; bars.forEach((s) => { const v = +s.values[i] || 0; if (v >= 0) p += v; else q += v; }); mx = Math.max(mx, p); mn = Math.min(mn, q); }
    } else bars.forEach((s) => s.values.forEach((v) => { if (isFinite(v) && v !== null) { mx = Math.max(mx, v); mn = Math.min(mn, v); } }));
    lines1.forEach((s) => s.values.forEach((v) => { if (v !== null && isFinite(v)) { mx = Math.max(mx, v); mn = Math.min(mn, v); } }));
    if (!bars.length && lines1.length && !o.zero) { mn = Math.min(...lines1.flatMap((s) => s.values.filter((v) => v !== null && isFinite(v)))); mx = Math.max(...lines1.flatMap((s) => s.values.filter((v) => v !== null && isFinite(v)))); }
    const t1 = niceTicks(mn, mx, 5);
    const y = (v) => padT + ih - ((v - t1.lo) / (t1.hi - t1.lo)) * ih;
    let t2, y2;
    if (lines2.length) {
      const vals = lines2.flatMap((s) => s.values.filter((v) => v !== null && isFinite(v)));
      t2 = niceTicks(Math.min(0, ...vals), Math.max(0, ...vals), 5);
      y2 = (v) => padT + ih - ((v - t2.lo) / (t2.hi - t2.lo)) * ih;
    }
    const bw = iw / n;
    const x = (i) => padL + bw * i + bw / 2;
    let g = `<svg class="chart" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="${esc(o.title || '차트')}">`;
    t1.ticks.forEach((tv) => { g += `<line class="grid${tv === 0 ? ' zero' : ''}" x1="${padL}" x2="${W - padR}" y1="${y(tv)}" y2="${y(tv)}"/><text class="ax" x="${padL - 8}" y="${y(tv) + 4}" text-anchor="end">${esc(fmt(tv, true))}</text>`; });
    if (t2) t2.ticks.forEach((tv) => { g += `<text class="ax" x="${W - padR + 8}" y="${y2(tv) + 4}">${esc(fmt2(tv, true))}</text>`; });
    const every = Math.max(1, Math.ceil(n / Math.max(2, Math.min(14, Math.floor(iw / 58)))));
    labels.forEach((l, i) => { if (i % every === 0 || i === n - 1) g += `<text class="ax" x="${x(i)}" y="${H - padB + 18}" text-anchor="middle">${esc(l)}</text>`; });
    if (o.yLabel) g += `<text class="ax ttl" x="12" y="14">${esc(o.yLabel)}</text>`;
    // bars
    const gw = bw * 0.72;
    if (o.stacked) {
      const pos = Array(n).fill(0), neg = Array(n).fill(0);
      bars.forEach((s) => {
        const si = o.series.indexOf(s), col = s.color || PAL[si % PAL.length];
        g += `<g class="ser ser-${si}">`;
        s.values.forEach((v, i) => {
          v = +v || 0; if (!v) return;
          const base = v >= 0 ? pos[i] : neg[i];
          const y0 = y(base), y1 = y(base + v);
          if (v >= 0) pos[i] += v; else neg[i] += v;
          g += `<rect x="${x(i) - gw / 2}" y="${Math.min(y0, y1)}" width="${gw}" height="${Math.max(0.5, Math.abs(y1 - y0))}" fill="${col}" data-tip="${esc(labels[i] + ' · ' + s.name + ': ' + fmt(v))}"/>`;
        });
        g += '</g>';
      });
    } else if (bars.length) {
      const k = bars.length, w = gw / k;
      bars.forEach((s, bi) => {
        const si = o.series.indexOf(s), col = s.color || PAL[si % PAL.length];
        g += `<g class="ser ser-${si}">`;
        s.values.forEach((v, i) => {
          if (v === null || !isFinite(v)) return;
          const y0 = y(0), y1 = y(v);
          const c = s.colorFn ? s.colorFn(v, i) : col;
          g += `<rect x="${x(i) - gw / 2 + w * bi}" y="${Math.min(y0, y1)}" width="${Math.max(1, w - 1)}" height="${Math.max(0.5, Math.abs(y1 - y0))}" fill="${c}" rx="1.5" data-tip="${esc(labels[i] + ' · ' + s.name + ': ' + fmt(v))}"/>`;
        });
        g += '</g>';
      });
    }
    const drawLine = (s, yy, f) => {
      const si = o.series.indexOf(s), col = s.color || PAL[si % PAL.length];
      let d = '', pts = '';
      s.values.forEach((v, i) => { if (v === null || !isFinite(v)) return; d += (d ? 'L' : 'M') + x(i).toFixed(1) + ',' + yy(v).toFixed(1); pts += `<circle cx="${x(i)}" cy="${yy(v)}" r="${n > 40 ? 2 : 3.2}" fill="${col}" data-tip="${esc(labels[i] + ' · ' + s.name + ': ' + f(v))}"/>`; });
      return `<g class="ser ser-${si}"><path d="${d}" fill="none" stroke="${col}" stroke-width="2.2"${s.dash ? ' stroke-dasharray="6 4"' : ''}/>${pts}</g>`;
    };
    lines1.forEach((s) => (g += drawLine(s, y, fmt)));
    lines2.forEach((s) => (g += drawLine(s, y2, fmt2)));
    if (o.markX !== undefined && o.markX !== null) g += `<line class="mark" x1="${x(o.markX)}" x2="${x(o.markX)}" y1="${padT}" y2="${padT + ih}"/>`;
    g += '</svg>';
    return `<div class="chart-wrap" id="${id}">${o.title ? `<div class="ch-title">${esc(o.title)}</div>` : ''}${g}${legend(id, o.series)}</div>`;
  }

  function donut(o) {
    const id = 'ch' + ++seq;
    const items = (o.items || []).filter((x) => x.value > 0);
    const tot = items.reduce((s, x) => s + x.value, 0);
    if (!tot) return `<div class="ch-empty">표시할 데이터가 없습니다</div>`;
    const fmt = o.fmt || ((v) => v.toLocaleString());
    const R = 80, r = 50, cx = 100, cy = 100;
    let a0 = -Math.PI / 2, g = '';
    items.forEach((it, i) => {
      const a1 = a0 + (it.value / tot) * Math.PI * 2;
      const large = a1 - a0 > Math.PI ? 1 : 0;
      const p = (a, rr) => `${cx + rr * Math.cos(a)},${cy + rr * Math.sin(a)}`;
      const col = it.color || PAL[i % PAL.length];
      const tip = `${it.label}: ${fmt(it.value)} (${((it.value / tot) * 100).toFixed(1)}%)`;
      if (items.length === 1) g += `<circle cx="${cx}" cy="${cy}" r="${(R + r) / 2}" fill="none" stroke="${col}" stroke-width="${R - r}" data-tip="${esc(tip)}"/>`;
      else g += `<path d="M${p(a0, R)} A${R},${R} 0 ${large} 1 ${p(a1, R)} L${p(a1, r)} A${r},${r} 0 ${large} 0 ${p(a0, r)} Z" fill="${col}" data-tip="${esc(tip)}"/>`;
      a0 = a1;
    });
    const center = o.center ? `<text x="100" y="98" text-anchor="middle" class="dn-c">${esc(o.center)}</text><text x="100" y="116" text-anchor="middle" class="ax">${esc(o.centerSub || '')}</text>` : '';
    return `<div class="chart-wrap donut" id="${id}">${o.title ? `<div class="ch-title">${esc(o.title)}</div>` : ''}<div class="dn-row"><svg viewBox="0 0 200 200" class="chart dn">${g}${center}</svg><ul class="dn-leg">${items.map((it, i) => `<li><i style="background:${it.color || PAL[i % PAL.length]}"></i><span>${esc(it.label)}</span><b>${((it.value / tot) * 100).toFixed(1)}%</b></li>`).join('')}</ul></div></div>`;
  }

  /** 토네이도 (기준 대비 저/고 변화) rows: [{l, lo, hi, base, rg}] */
  function tornado(o) {
    const rows = o.rows.filter((r) => r.lo !== null && r.hi !== null && isFinite(r.lo) && isFinite(r.hi));
    if (!rows.length) return `<div class="ch-empty">표시할 데이터가 없습니다</div>`;
    const base = rows[0].base;
    const fmt = o.fmt || ((v) => v.toLocaleString());
    const W = o.W || 820, rowH = 30, padL = W < 520 ? 130 : 170, padR = 30, padT = 24, H = padT + rows.length * rowH + 30;
    let mn = base, mx = base;
    rows.forEach((r) => { mn = Math.min(mn, r.lo, r.hi); mx = Math.max(mx, r.lo, r.hi); });
    const t = niceTicks(mn, mx, W < 640 ? 4 : 6);
    const x = (v) => padL + ((v - t.lo) / (t.hi - t.lo)) * (W - padL - padR);
    let g = `<svg class="chart" viewBox="0 0 ${W} ${H}">`;
    t.ticks.forEach((tv) => (g += `<line class="grid" x1="${x(tv)}" x2="${x(tv)}" y1="${padT - 6}" y2="${H - 24}"/><text class="ax" x="${x(tv)}" y="${H - 8}" text-anchor="middle">${esc(fmt(tv, true))}</text>`));
    rows.forEach((r, i) => {
      const yy = padT + i * rowH;
      g += `<text class="ax lbl" x="${padL - 10}" y="${yy + 18}" text-anchor="end">${esc(r.l)} (±${r.rg}${r.kind === 'pct' ? '%' : r.kind === 'pp' ? '%p' : '개월'})</text>`;
      const seg = (v, cls, sign) => { const x0 = x(base), x1 = x(v); return `<rect class="${cls}" x="${Math.min(x0, x1)}" y="${yy + 5}" width="${Math.max(1, Math.abs(x1 - x0))}" height="${rowH - 10}" data-tip="${esc(r.l + ' ' + sign + r.rg + ': ' + fmt(v))}"/>`; };
      g += seg(r.lo, r.lo < base ? 'neg' : 'pos', '−') + seg(r.hi, r.hi < base ? 'neg' : 'pos', '+');
    });
    g += `<line class="mark" x1="${x(base)}" x2="${x(base)}" y1="${padT - 6}" y2="${H - 24}"/><text class="ax" x="${x(base)}" y="${padT - 10}" text-anchor="middle">기준 ${esc(fmt(base))}</text></svg>`;
    return `<div class="chart-wrap">${o.title ? `<div class="ch-title">${esc(o.title)}</div>` : ''}${g}</div>`;
  }

  /* 화면 실제 너비에 맞춰 다시 그리기 — 축 글자가 항상 같은 크기(px)로 보이도록 */
  const specs = new Map(); let fitSeq = 0;
  function fitted(fn, o) {
    const k = 'f' + ++fitSeq;
    o = Object.assign({}, o, { id: o.id || 'ch' + ++seq });
    specs.set(k, { fn, o });
    if (specs.size > 400) specs.delete(specs.keys().next().value);
    return `<div class="chart-fit" data-cfit="${k}">${fn(o)}</div>`;
  }
  function fit(rootEl) {
    (rootEl || document).querySelectorAll('.chart-fit').forEach((el) => {
      const sp = specs.get(el.dataset.cfit); if (!sp) return;
      const w = Math.round(el.clientWidth);
      if (!w || Math.abs((sp.w || 820) - w) < 8) return;
      sp.w = w;
      const old = el.firstElementChild, cls = old ? old.className : '';
      el.innerHTML = sp.fn(Object.assign({}, sp.o, { W: Math.max(280, w) }));
      if (el.firstElementChild && cls) el.firstElementChild.className = cls;
    });
  }
  root.Charts = { xy: (o) => fitted(xy, o), tornado: (o) => fitted(tornado, o), donut, PAL, niceTicks, fit };
})(typeof self !== 'undefined' ? self : this);
