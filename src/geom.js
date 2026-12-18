/* Bauble geometry engine: pure JS, no three.js. Needs globals earcut + ClipperLib. */
(function (root) {
  'use strict';
  const TAU = Math.PI * 2;

  // ---------- auto-sizing: diameter in, everything else out (silk PLA, 0.4 nozzle) ----------
  // Thread flanks at 60° from horizontal: silk droops on 45° overhangs, and the halves print
  // in opposite directions, so both flanks of every ridge must be printable.
  const FLANK = 60 * Math.PI / 180, TA = Math.tan(FLANK), SA = Math.sin(FLANK);
  // fit = clearance measured square to the flank (mm); same feel as the old 0.35/0.45/0.55 radial at 45°
  const FIT = { snug: 0.25, standard: 0.32, loose: 0.39 };
  const snap = (v, s) => Math.round(v / s) * s;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  function auto(S) {
    const D = clamp(S.D, 50, 115);
    const tStd = D <= 60 ? 2.0 : D <= 95 ? 2.4 : 2.8;              // whole nozzle lines: 5 / 6 / 7
    const t = S.wall === 'light' ? (D <= 95 ? 1.6 : 2.0) : tStd;   // light: 4 / 5 lines, about a third less plastic
    // 60° flanks take tan(60°) × depth of axial length each, so pitch and depth go together
    const pitch = D <= 60 ? 3.5 : D <= 95 ? 4.0 : 4.5;
    const depth = pitch === 3.5 ? 0.8 : pitch === 4.0 ? 0.95 : 1.1;
    const L = clamp(snap(D * 0.11, 0.5), 5.5, 12);                   // about 2 to 3 turns
    const tc = D <= 60 ? 1.6 : D <= 95 ? 2.0 : 2.4;
    return {
      D, t, tStd, wall: S.wall === 'light' ? 'light' : 'standard', pitch, depth, L, tc, clear: FIT[S.fit] || FIT.standard,
      hanger: S.hanger !== false,
      flat: S.flat !== false,
      // coupler twist: Auto uses values confirmed by test prints (80 mm: 0°; gift-card size, 4.5 mm pitch: −20°)
      twistMode: S.twistMode === 'manual' ? 'manual' : 'auto',
      twist: S.twistMode === 'manual' ? Math.max(-180, Math.min(180, +S.twist || 0)) : (D > 95 ? -20 : 0),
      band: ['ring', 'dots'].includes(S.band) ? S.band : 'none', bandHalf: S.bandHalf === 'bottom' ? 'bottom' : 'top',
      capR: clamp(snap(D * 0.075, 0.5), 4.5, 8), capH: clamp(snap(D * 0.05, 0.5), 3, 6),
      loopTube: D <= 60 ? 1.6 : D <= 95 ? 1.8 : 2.0, loopMaj: D <= 60 ? 4.2 : D <= 95 ? 4.6 : 5.4,
      slots: S.slots, alignMM: +S.alignMM || 0
    };
  }

  // ---------- derived dimensions ----------
  function derive(P) {
    const R = P.D / 2, Ri = R - P.t;
    const h = P.depth, c = P.clear / SA, L = P.L, p = P.pitch;   // c: radial clearance
    // thread zone keeps the standard wall, so couplers are the same for Standard and Light walls
    const rFmax = Math.sqrt(R * R - L * L) - (P.tStd || P.t);
    // flat base on the bottom half: sized for a 1 mm skin (8 layers) over the standard-wall inner dome.
    // With a thinner wall the inner dome is cut flat 1 mm under the base (a small hidden bridge), so the base stays the same size.
    const tB = P.tStd || P.t;
    const rFlat = P.flat ? Math.sqrt(R * R - (R - tB + 1) * (R - tB + 1)) : 0, zFlat = Math.sqrt(R * R - rFlat * rFlat);
    const rRoot = rFmax - h - c;
    const rb = rRoot - P.tc;
    const rLip = rRoot - 0.8;
    const zl = L + 0.3 + (rFmax - rLip) * TA;          // stop lip, same 60° slope as the flanks
    const seat = L + 0.3 + (h + c) * TA - 0.2;         // coupler end, just short of the stop lip
    const Hc = 2 * seat - 1.0;                         // coupler height
    const errors = [];
    if (p < 2 * h * TA + 0.5) errors.push('Pitch is too small for that thread depth.');
    if (Ri <= 0) errors.push('Wall is thicker than the radius.');
    const ledge = Ri * Ri - zl * zl > 0 ? Math.sqrt(Ri * Ri - zl * zl) - rLip : -1;
    if (ledge < 0.6) errors.push('Thread is too long for this diameter. Shorten the thread or make the bauble bigger.');
    if (P.hanger && Math.sqrt(R * R - P.capR * P.capR) - Ri < 0.4) errors.push('Cap is too wide for this wall. Make the cap smaller or the wall thicker.');
    if (rb < 5) errors.push('Opening would be tiny. Make the bauble bigger or the walls thinner.');
    return { R, Ri, h, c, L, p, rFmax, rRoot, rb, rLip, zl, seat, Hc, rFlat, zFlat, errors };
  }

  // trapezoid thread profile, 60° flanks. 0 = root, 1 = crest
  function prof(u, p, h) {
    const f = h * TA, w = (p - 2 * f) / 2;   // each flank spans h·tan(60°) along the axis
    const s = (u - Math.floor(u)) * p;
    if (s < w) return 0;
    if (s < w + f) return (s - w) / f;
    if (s < 2 * w + f) return 1;
    return 1 - (s - 2 * w - f) / f;
  }

  // ---------- revolve a closed (r,z) profile; r may depend on theta ----------
  // rows: [{r:number|fn(theta), z:number}] ; r===0 means on axis
  function revolve(rows, N) {
    const pos = [], idx = [], ring = [];
    for (const row of rows) {
      const axis = typeof row.r === 'number' && row.r === 0;
      if (axis) { ring.push({ axis: true, i: pos.length / 3 }); pos.push(0, 0, row.z); continue; }
      const start = pos.length / 3;
      for (let j = 0; j < N; j++) {
        const th = (j / N) * TAU;
        const r = typeof row.r === 'function' ? row.r(th) : row.r;
        pos.push(r * Math.cos(th), r * Math.sin(th), row.z);
      }
      ring.push({ axis: false, i: start });
    }
    const M = ring.length;
    for (let k = 0; k < M; k++) {
      const A = ring[k], B = ring[(k + 1) % M];
      if (A.axis && B.axis) continue;
      for (let j = 0; j < N; j++) {
        const j2 = (j + 1) % N;
        if (A.axis) idx.push(A.i, B.i + j2, B.i + j);
        else if (B.axis) idx.push(A.i + j, A.i + j2, B.i);
        else {
          const a = A.i + j, b = A.i + j2, c = B.i + j2, d = B.i + j;
          idx.push(a, b, c, a, c, d);
        }
      }
    }
    return orient({ pos, idx });
  }

  function signedVolume(m) {
    const p = m.pos, t = m.idx; let v = 0;
    for (let i = 0; i < t.length; i += 3) {
      const a = t[i] * 3, b = t[i + 1] * 3, c = t[i + 2] * 3;
      v += p[a] * (p[b + 1] * p[c + 2] - p[b + 2] * p[c + 1])
         - p[a + 1] * (p[b] * p[c + 2] - p[b + 2] * p[c])
         + p[a + 2] * (p[b] * p[c + 1] - p[b + 1] * p[c]);
    }
    return v / 6;
  }
  function orient(m) {
    if (signedVolume(m) < 0) for (let i = 0; i < m.idx.length; i += 3) { const t = m.idx[i + 1]; m.idx[i + 1] = m.idx[i + 2]; m.idx[i + 2] = t; }
    return m;
  }
  function merge(list) {
    const pos = [], idx = [];
    for (const m of list) { const o = pos.length / 3; for (const v of m.pos) pos.push(v); for (const i of m.idx) idx.push(i + o); }
    return { pos, idx };
  }
  function transform(m, fn) {
    const p = m.pos.slice();
    for (let i = 0; i < p.length; i += 3) { const r = fn(p[i], p[i + 1], p[i + 2]); p[i] = r[0]; p[i + 1] = r[1]; p[i + 2] = r[2]; }
    return { pos: p, idx: m.idx.slice() };
  }
  function bounds(m) {
    const b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
    for (let i = 0; i < m.pos.length; i += 3) for (let k = 0; k < 3; k++) { b[k] = Math.min(b[k], m.pos[i + k]); b[k + 3] = Math.max(b[k + 3], m.pos[i + k]); }
    return b;
  }

  function steps(a, b, maxStep) { const n = Math.max(1, Math.ceil(Math.abs(b - a) / maxStep)); const out = []; for (let i = 0; i <= n; i++) out.push(a + (b - a) * i / n); return out; }

  // Tightening takes up the thread play (about one clearance per joint along the axis), so the
  // top half ends up turned past nominal. Rotate its thread back by that much, plus the
  // user's measured correction, so the lettering on both halves lines up when hand-tight.
  function topPhase(P, d) {
    const overshoot = 2 * d.c * TA / d.p * TAU;   // axial play per joint = radial clearance × tan(flank)
    const corr = (P.alignMM || 0) / d.p * TAU;
    return -(overshoot + corr);
  }
  const overshootDeg = (d) => 2 * d.c * TA / d.p * 360;

  // ---------- half shell (sign = +1 top, -1 bottom) ----------
  function half(P, d, sign, opts) {
    const { R, Ri, L, h, c, p, rFmax, rRoot, rLip, zl } = d;
    const dz = opts.dz, dA = opts.dA;
    const rows = [];
    const ph = sign > 0 ? topPhase(P, d) : 0;
    const fem = (z) => (th) => rRoot + c + h * prof(z / p - (th - ph) / TAU, p, h);
    // outer sphere from equator to the pole (cap / tip are separate parts)
    const ch = 0.45; // small 45° chamfer on the outer rim: hides first-layer squish, gives a neat seam
    rows.push({ r: R - ch, z: 0 });
    // bottom half: sphere stops at the flat base (prints as the last, flat top surface)
    const fTop = sign < 0 && d.rFlat > 0 ? Math.acos(d.rFlat / R) : Math.PI / 2;
    for (const f of steps(Math.asin(ch / R), fTop, dA)) { if (f > Math.PI / 2 - 1e-6) break; rows.push({ r: R * Math.cos(f), z: R * Math.sin(f) }); }
    rows.push({ r: 0, z: fTop < Math.PI / 2 ? d.zFlat : R });
    // inner sphere from pole down to ledge
    const phiL = Math.asin(zl / Ri);
    const zCeil = fTop < Math.PI / 2 ? d.zFlat - 1 : Ri;
    const fIn = zCeil < Ri ? Math.asin(zCeil / Ri) : Math.PI / 2;
    rows.push({ r: 0, z: Math.min(zCeil, Ri) });
    for (const f of steps(fIn, phiL, dA)) { if (f > Math.PI / 2 - 1e-6) continue; rows.push({ r: Ri * Math.cos(f), z: Ri * Math.sin(f) }); }
    rows.push({ r: rLip, z: zl }, { r: rFmax, z: L + 0.3 });
    // female thread rows, from L down to 0
    // lead-in chamfer at the mouth so the coupler starts easily even with first-layer squish
    for (const z of steps(L, 0, dz)) { const f = fem(sign * z), lead = rFmax + 0.45 - z; rows.push({ r: z < 0.45 ? (th) => Math.max(f(th), lead) : f, z }); }
    // rim closes back to (R,0) = first row
    const m = revolve(rows.map(r => ({ r: r.r, z: sign * r.z })), opts.N);
    return m;
  }

  // short ring = just the threaded rim of a half, for the alignment test
  function band(P, d, sign, opts) {
    const { R, L, h, c, p, rFmax, rRoot, rLip, zl } = d;
    const ph = sign > 0 ? topPhase(P, d) : 0;
    const fem = (z) => (th) => rRoot + c + h * prof(z / p - (th - ph) / TAU, p, h);
    const zc = zl + 1.2, ch = 0.45, rows = [{ r: R - ch, z: 0 }];
    for (const f of steps(Math.asin(ch / R), Math.asin(zc / R), opts.dA)) rows.push({ r: R * Math.cos(f), z: R * Math.sin(f) });
    rows.push({ r: rLip, z: zc }, { r: rLip, z: zl }, { r: rFmax, z: L + 0.3 });
    for (const z of steps(L, 0, opts.dz)) { const f = fem(sign * z), lead = rFmax + 0.45 - z; rows.push({ r: z < 0.45 ? (th) => Math.max(f(th), lead) : f, z }); }
    return revolve(rows.map(r => ({ r: r.r, z: sign * r.z })), opts.N);
  }

  function calibration(P, rubik, quality) {
    const d = derive(P);
    if (d.errors.length) return { d, errors: d.errors };
    const opts = quality === 'export' ? { N: 200, dz: 0.08, dA: 1.5 * Math.PI / 180 } : { N: 112, dz: 0.16, dA: 3 * Math.PI / 180 };
    const sl = Object.assign({ topShell: 1, botShell: 1, coupler: 3 }, P.slots || {});
    const zc = d.zl + 1.2, latMax = Math.asin(zc / d.R) * 180 / Math.PI;
    const tickLat = latMax * 0.38, numLat = latMax * 0.78, tsz = Math.min(5, zc * 0.4), nsz = Math.min(3.6, zc * 0.28);
    const marks = [];
    for (let a = -170; a <= 180; a += 10) {
      marks.push({ text: '|', size: a % 30 === 0 ? tsz : tsz * 0.6, half: 'bottom', lat: tickLat, angle: a, depth: 0.8, bold: 0.15, spacing: 0 });
      if (a % 30 === 0) marks.push({ text: String(a > 0 ? '+' + a : a), size: nsz, half: 'bottom', lat: numLat, angle: a, depth: 0.8, bold: 0.12, spacing: 0 });
    }
    const pointer = [{ text: '|', size: tsz * 1.3, half: 'top', lat: latMax * 0.45, angle: 0, depth: 1, bold: 0.25, spacing: 0 },
      { text: 'v', size: nsz * 1.2, half: 'top', lat: latMax * 0.82, angle: 0, depth: 1, bold: 0.25, spacing: 0 }];
    const mesh = (list) => merge(list.map(t => textMesh(t, rubik, P, d).mesh).filter(Boolean));
    return {
      d, errors: [], infos: [],
      parts: [
        { half: 'top', name: 'Top ring', mesh: band(P, d, 1, opts), slot: sl.topShell },
        { half: 'top', name: 'Pointer', mesh: mesh(pointer), slot: 2 },
        { half: 'bottom', name: 'Bottom ring', mesh: band(P, d, -1, opts), slot: sl.botShell },
        { half: 'bottom', name: 'Degree scale', mesh: mesh(marks), slot: 2 },
        { half: 'coupler', name: 'Coupler', mesh: coupler(P, d, opts), slot: sl.coupler }
      ]
    };
  }

  // ---------- finish test: just the band of each half that carries lettering ----------
  // Same geometry, orientation, seam side and colour swaps as the real halves at those heights,
  // so colour bleed, stringing and the seam can be judged in a fraction of the print time.
  function shellBand(P, d, sign, z0, z1, opts) {
    const { R, Ri, L, h, c, p, rFmax, rRoot, rLip, zl } = d;
    const rows = [];
    if (z0 <= 0) {
      // starts at the rim: keep the chamfer, lip and female thread exactly as on the half
      const ph = sign > 0 ? topPhase(P, d) : 0;
      const fem = (z) => (th) => rRoot + c + h * prof(z / p - (th - ph) / TAU, p, h);
      const ch = 0.45;
      rows.push({ r: R - ch, z: 0 });
      for (const f of steps(Math.asin(ch / R), Math.asin(z1 / R), opts.dA)) rows.push({ r: R * Math.cos(f), z: R * Math.sin(f) });
      for (const f of steps(Math.asin(z1 / Ri), Math.asin(zl / Ri), opts.dA)) rows.push({ r: Ri * Math.cos(f), z: Ri * Math.sin(f) });
      rows.push({ r: rLip, z: zl }, { r: rFmax, z: L + 0.3 });
      for (const z of steps(L, 0, opts.dz)) { const f = fem(sign * z), lead = rFmax + 0.45 - z; rows.push({ r: z < 0.45 ? (th) => Math.max(f(th), lead) : f, z }); }
    } else {
      // plain ring of shell between two heights, flat bottom on the bed
      for (const f of steps(Math.asin(z0 / R), Math.asin(z1 / R), opts.dA)) rows.push({ r: R * Math.cos(f), z: R * Math.sin(f) });
      for (const f of steps(Math.asin(z1 / Ri), Math.asin(z0 / Ri), opts.dA)) rows.push({ r: Ri * Math.cos(f), z: Ri * Math.sin(f) });
    }
    return orient(revolve(rows.map(r => ({ r: r.r, z: sign * r.z })), opts.N));
  }

  function finishTest(P, texts, fontSets, quality) {
    const res = build(P, texts, fontSets, quality);
    if (res.errors.length) return res;
    const d = res.d, opts = quality === 'export' ? { N: 200, dz: 0.08, dA: 1.5 * Math.PI / 180 } : { N: 112, dz: 0.16, dA: 3 * Math.PI / 180 };
    const sl = Object.assign({ topShell: 1, botShell: 1 }, P.slots || {});
    const groups = [], bands = [];
    for (const [half, sign] of [['top', 1], ['bottom', -1]]) {
      const lett = res.parts.filter(pt => pt.half === half && pt.name.includes('lettering'));
      if (!lett.length) continue;
      let lo = Infinity, hi = -Infinity;
      for (const pt of lett) { const b = bounds(pt.mesh); lo = Math.min(lo, sign > 0 ? b[2] : -b[5]); hi = Math.max(hi, sign > 0 ? b[5] : -b[2]); }
      let z0 = lo - 3, z1 = Math.min(hi + 3, d.Ri - 1.5);
      if (z0 < d.zl + 1.5) { z0 = 0; z1 = Math.max(z1, d.zl + 1.5); }
      const shell = shellBand(P, d, sign, z0, z1, opts);
      const toPrint = seamFns(res.seamDeg)[half];
      const parts = [{ name: (half === 'top' ? 'Top' : 'Bottom') + ' shell band', mesh: shell, slot: half === 'top' ? sl.topShell : sl.botShell }, ...lett]
        .map(pt => Object.assign({}, pt, { mesh: transform(pt.mesh, (x, y, z) => { const q = toPrint(x, y, z); return [q[0], q[1], q[2] - z0]; }) }));
      groups.push({ name: (half === 'top' ? 'Top' : 'Bottom') + ' finish test', parts });
      bands.push({ half, height: z1 - z0, fromRim: z0 === 0 });
    }
    if (!groups.length) return { d, errors: ['Add some lettering first — the finish test is the band of the bauble that carries the text.'] };
    const m = 10, gap = 8, C = 130, R = d.R;
    if (groups.length === 1) groups[0].place = [C, m + R];
    else { groups[0].place = [C - R - gap / 2, m + R]; groups[1].place = [C + R + gap / 2, m + R]; }
    return { d, errors: [], groups, bands };
  }

  // cap (top) or pointed tip (bottom), sunk into the wall so it fuses with the shell
  function tipPiece(P, d, kind, opts) {
    const { R, Ri } = d;
    const rt = kind === 'cap' ? P.capR : 5;
    const z0 = Math.sqrt(R * R - rt * rt), zb = (Ri + z0) / 2;
    let rows;
    if (kind === 'cap') { const top = z0 + P.capH; rows = [{ r: 0, z: zb }, { r: rt, z: zb }, { r: rt, z: top - 0.6 }, { r: rt - 0.6, z: top }, { r: 0, z: top }]; }
    else rows = [{ r: 0, z: zb }, { r: rt, z: zb }, { r: rt, z: z0 }, { r: rt * 0.55, z: z0 + 4 }, { r: 0, z: z0 + 9 }];
    const m = revolve(rows, opts.N);
    return kind === 'cap' ? m : orient(transform(m, (x, y, z) => [x, y, -z]));
  }

  function coupler(P, d, opts) {
    const { rRoot, rb, h, p, seat, Hc } = d;
    const zb = -seat, zt = zb + Hc;
    // thread run-out at both ends: the ridge is capped by a 60° cone, so no surface overhangs more than the flanks
    // twist: the upper thread is turned by this many degrees, which turns the top half the same way when closed
    // (fixes lettering alignment by reprinting only the coupler). With a twist the thread pauses for 0.6 mm at the
    // joint plane and runs back in through the same 60° cone as at the ends.
    const tw = (P.twist || 0) * Math.PI / 180, gapH = tw ? 0.3 : -1;
    const male = (z) => {
      const cap = Math.max(0, Math.min(z - zb, zt - z, tw ? Math.abs(z) - gapH : Infinity)) / TA, ph = z > 0 ? tw : 0;
      return (th) => rRoot + Math.min(h * prof(z / p - (th - ph) / TAU, p, h), cap);
    };
    const rows = [{ r: rb, z: zb }, { r: rb, z: zt }, { r: rRoot - 0.5, z: zt }];
    for (const z of steps(zt - 0.5, zb + 0.5, opts.dz)) rows.push({ r: male(z), z });
    rows.push({ r: rRoot - 0.5, z: zb });
    return revolve(rows, opts.N);
  }

  function torus(cx, cy, cz, Rmaj, rmin, nu, nv) {
    const pos = [], idx = [];
    for (let i = 0; i < nu; i++) {
      const u = i / nu * TAU, cu = Math.cos(u), su = Math.sin(u);
      for (let j = 0; j < nv; j++) {
        const v = j / nv * TAU;
        const rr = Rmaj + rmin * Math.cos(v);
        pos.push(cx + rmin * Math.sin(v), cy + rr * cu, cz + rr * su);
      }
    }
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
      const a = i * nv + j, b = ((i + 1) % nu) * nv + j, c = ((i + 1) % nu) * nv + (j + 1) % nv, e = i * nv + (j + 1) % nv;
      idx.push(a, b, c, a, c, e);
    }
    return orient({ pos, idx });
  }

  // ---------- text ----------
  function flattenPath(cmds, tol) {
    const out = []; let cur = null, x = 0, y = 0;
    const seg = (x0, y0, x1, y1) => Math.max(2, Math.min(24, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / tol)));
    for (const c of cmds) {
      if (c.type === 'M') { if (cur && cur.length > 2) out.push(cur); cur = [[c.x, -c.y]]; x = c.x; y = c.y; }
      else if (c.type === 'L') { cur.push([c.x, -c.y]); x = c.x; y = c.y; }
      else if (c.type === 'Q') {
        const n = seg(x, y, c.x, c.y);
        for (let i = 1; i <= n; i++) { const t = i / n, a = (1 - t) * (1 - t), b = 2 * (1 - t) * t, e = t * t; cur.push([a * x + b * c.x1 + e * c.x, -(a * y + b * c.y1 + e * c.y)]); }
        x = c.x; y = c.y;
      } else if (c.type === 'C') {
        const n = seg(x, y, c.x, c.y) + 2;
        for (let i = 1; i <= n; i++) { const t = i / n, a = (1 - t) ** 3, b = 3 * (1 - t) ** 2 * t, e = 3 * (1 - t) * t * t, f = t ** 3; cur.push([a * x + b * c.x1 + e * c.x2 + f * c.x, -(a * y + b * c.y1 + e * c.y2 + f * c.y)]); }
        x = c.x; y = c.y;
      } else if (c.type === 'Z') { if (cur && cur.length > 2) out.push(cur); cur = null; }
    }
    if (cur && cur.length > 2) out.push(cur);
    return out;
  }

  // ---------- art: vector ornaments, unit size (height ≈ 1), counter-clockwise contours ----------
  const ccw = (r) => { let a = 0; for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length]; a += p[0] * q[1] - q[0] * p[1]; } return a < 0 ? r.slice().reverse() : r; };
  const rot = (r, a) => r.map(([x, y]) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)]);
  const bar = (x0, y0, x1, y1, w) => { const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy), nx = -dy / L * w / 2, ny = dx / L * w / 2; return ccw([[x0 + nx, y0 + ny], [x1 + nx, y1 + ny], [x1 - nx, y1 - ny], [x0 - nx, y0 - ny]]); };
  const starPoly = (n, ro, ri, a0) => { const r = []; for (let i = 0; i < 2 * n; i++) { const a = a0 + i * Math.PI / n, rr = i % 2 ? ri : ro; r.push([rr * Math.cos(a), rr * Math.sin(a)]); } return ccw(r); };
  const disc = (cx, cy, rr, n) => { const r = []; for (let i = 0; i < (n || 32); i++) { const a = i / (n || 32) * TAU; r.push([cx + rr * Math.cos(a), cy + rr * Math.sin(a)]); } return r; };
  const ART = {
    snowflake: () => {
      const out = [starPoly(6, 0.13, 0.09, Math.PI / 2)];
      for (let k = 0; k < 6; k++) {
        const a = Math.PI / 2 + k * Math.PI / 3, arm = [bar(0, 0, 0.5, 0, 0.075), bar(0.27, 0, 0.42, 0.11, 0.065), bar(0.27, 0, 0.42, -0.11, 0.065), bar(0.12, 0, 0.21, 0.07, 0.06), bar(0.12, 0, 0.21, -0.07, 0.06)];
        for (const r of arm) out.push(rot(r, a));
      }
      return out;
    },
    star: () => [starPoly(5, 0.52, 0.21, Math.PI / 2)],
    sparkle: () => [starPoly(4, 0.5, 0.11, Math.PI / 2), rot(starPoly(4, 0.24, 0.07, Math.PI / 2), Math.PI / 4)],
    tree: () => [
      ccw([[-0.36, -0.22], [0.36, -0.22], [0, 0.18]]), ccw([[-0.29, 0.0], [0.29, 0.0], [0, 0.34]]), ccw([[-0.21, 0.18], [0.21, 0.18], [0, 0.5]]),
      ccw([[-0.07, -0.36], [0.07, -0.36], [0.07, -0.2], [-0.07, -0.2]])
    ],
    dot: () => [disc(0, 0, 0.5, 24)],
    heart: () => { const r = []; for (let i = 0; i < 64; i++) { const t = i / 64 * TAU; r.push([16 * Math.sin(t) ** 3 / 34, (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 34]); } return [ccw(r)]; },
    bell: () => {
      const r = [];
      for (let i = 0; i <= 24; i++) { const u = i / 24, y = 0.38 - u * 0.7, w = 0.11 + 0.24 * Math.pow(u, 1.6); r.push([w, y]); }
      r.push([0.36, -0.36], [-0.36, -0.36]);
      for (let i = 24; i >= 0; i--) { const u = i / 24, y = 0.38 - u * 0.7, w = 0.11 + 0.24 * Math.pow(u, 1.6); r.push([-w, y]); }
      return [ccw(r), disc(0, 0.41, 0.09, 20), disc(0, -0.41, 0.08, 20)];
    },
    gift: () => [ccw([[-0.36, -0.5], [0.36, -0.5], [0.36, 0.12], [-0.36, 0.12]]), ccw([[-0.42, 0.12], [0.42, 0.12], [0.42, 0.28], [-0.42, 0.28]]),
      ccw([[-0.1, 0.28], [-0.32, 0.48], [-0.38, 0.4], [-0.2, 0.28]]), ccw([[0.1, 0.28], [0.2, 0.28], [0.38, 0.4], [0.32, 0.48]])],
    holly: () => {
      const leaf = (a) => { const r = []; for (let i = 0; i <= 20; i++) { const u = i / 20, x = u * 0.5, w = 0.13 * Math.sin(Math.PI * u) * (1 + 0.25 * Math.cos(u * 6 * Math.PI)); r.push([x, w]); } for (let i = 19; i > 0; i--) { const u = i / 20, x = u * 0.5, w = 0.13 * Math.sin(Math.PI * u) * (1 + 0.25 * Math.cos(u * 6 * Math.PI)); r.push([x, -w]); } return ccw(rot(r, a)); };
      return [leaf(Math.PI * 0.2), leaf(Math.PI * 0.8), leaf(Math.PI * 0.5), disc(-0.08, -0.03, 0.08, 20), disc(0.08, -0.03, 0.08, 20), disc(0, -0.13, 0.08, 20)];
    }
  };
  const ART_LIST = [['snowflake', 'Snowflake'], ['star', 'Star'], ['sparkle', 'Sparkle'], ['tree', 'Tree'], ['bell', 'Bell'], ['gift', 'Gift'], ['holly', 'Holly'], ['heart', 'Heart']];
  function artLayout(item) {
    const make = ART[item.art] || ART.snowflake, size = item.size;
    const raw = make();
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const c of raw) for (const [x, y] of c) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    // size = the art's larger dimension
    const k = size / Math.max(x1 - x0, y1 - y0), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    const cs = raw.map(c => c.map(([x, y]) => [(x - cx) * k, (y - cy) * k]));
    return { contours: cs, width: (x1 - x0) * k, height: (y1 - y0) * k, missing: [] };
  }

  // returns flat 2D outline contours (mm) of the text, centered at 0,0
  function layoutText(item, fontSet) {
    if (item.art) return artLayout(item);
    const lines = String(item.text || '').split('\n');
    const size = item.size, gap = size * (item.lineGap || 1.1);
    const contours = []; let missing = new Set();
    const lineData = [];
    lines.forEach((line, li) => {
      let x = 0, prev = null, prevFont = null; const cs = [];
      for (const ch of Array.from(line)) {
        const font = fontSet.find(f => f.charToGlyphIndex(ch) > 0) || null;
        if (!font) { if (ch.trim()) missing.add(ch); x += size * 0.3; prev = null; continue; }
        const g = font.charToGlyph(ch), sc = size / font.unitsPerEm;
        if (prev && prevFont === font) x += font.getKerningValue(prev, g) * sc;
        const path = g.getPath(x, 0, size);
        for (const c of flattenPath(path.commands, 0.25)) cs.push(c);
        x += g.advanceWidth * sc + (item.spacing || 0);
        prev = g; prevFont = font;
      }
      lineData.push({ cs, w: x - (item.spacing || 0), y: -li * gap });
    });
    let maxW = 0;
    for (const l of lineData) {
      maxW = Math.max(maxW, l.w);
      for (const c of l.cs) contours.push(c.map(([px, py]) => [px - l.w / 2, py + l.y]));
    }
    // vertical centering on actual ink
    let y0 = Infinity, y1 = -Infinity;
    for (const c of contours) for (const q of c) { y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); }
    const cy = isFinite(y0) ? (y0 + y1) / 2 : 0;
    for (const c of contours) for (const q of c) q[1] -= cy;
    return { contours, width: maxW, height: isFinite(y0) ? y1 - y0 : 0, missing: [...missing] };
  }

  function cleanPolys(contours, bold) {
    const CL = root.ClipperLib, S = 1000;
    const paths = contours.map(c => c.map(([x, y]) => ({ X: Math.round(x * S), Y: Math.round(y * S) })));
    const cp = new CL.Clipper();
    cp.AddPaths(paths, CL.PolyType.ptSubject, true);
    const uni = new CL.Paths();
    cp.Execute(CL.ClipType.ctUnion, uni, CL.PolyFillType.pftNonZero, CL.PolyFillType.pftNonZero);
    const tree = new CL.PolyTree();
    const off = new CL.ClipperOffset(2, 0.02 * S);
    off.AddPaths(uni, CL.JoinType.jtRound, CL.EndType.etClosedPolygon);
    off.Execute(tree, bold * S);
    const polys = [];
    const walk = (node) => {
      for (const ch of node.Childs()) {
        if (!ch.IsHole()) {
          const holes = ch.Childs().map(hn => hn.Contour());
          polys.push({ outer: ch.Contour(), holes });
          for (const hn of ch.Childs()) walk(hn);
        }
      }
    };
    walk(tree);
    const area = (r) => { let a = 0; for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length]; a += p[0] * q[1] - q[0] * p[1]; } return a / 2; };
    const conv = (r) => r.map(p => [p.X / S, p.Y / S]);
    return polys.map(pl => {
      let o = conv(pl.outer); if (area(o) < 0) o.reverse();
      const hs = pl.holes.map(conv).map(hh => { if (area(hh) > 0) hh.reverse(); return hh; });
      return { outer: o, holes: hs };
    }).filter(pl => Math.abs(area(pl.outer)) > 0.05);
  }

  function densify(ring, maxLen) {
    const out = [];
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i], b = ring[(i + 1) % ring.length];
      const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / maxLen));
      for (let k = 0; k < n; k++) out.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]);
    }
    return out;
  }

  // Split long interior edges of a flat triangulation (outline edges stay as they are, so the side walls
  // still match). Without this the top face of large letters/art is a few big flat triangles, which,
  // wrapped onto the sphere, sag between their corners and print as faceted, dented areas.
  function refine(flat, tris, maxLen) {
    tris = Array.from(tris);
    for (let pass = 0; pass < 10; pass++) {
      const key = (a, b) => a < b ? a + ',' + b : b + ',' + a;
      const use = new Map();
      for (let i = 0; i < tris.length; i += 3) for (let e = 0; e < 3; e++) { const k = key(tris[i + e], tris[i + (e + 1) % 3]); use.set(k, (use.get(k) || 0) + 1); }
      const len = (a, b) => Math.hypot(flat[2 * a] - flat[2 * b], flat[2 * a + 1] - flat[2 * b + 1]);
      const mid = new Map();
      for (const [k, u] of use) { if (u !== 2) continue; const [a, b] = k.split(',').map(Number); if (len(a, b) > maxLen) mid.set(k, -1); }
      if (!mid.size) break;
      // a midpoint that lands on (or within 5 µm of) an existing point means that edge runs through a vertex:
      // leave it unsplit, or the 3MF's rounded coordinates would merge the two points
      const cell = (x, y) => Math.round(x / 0.01) + ',' + Math.round(y / 0.01), grid = new Map();
      const addPt = (x, y) => { const c = cell(x, y); if (!grid.has(c)) grid.set(c, []); grid.get(c).push([x, y]); };
      const near = (x, y) => { const cx = Math.round(x / 0.01), cy = Math.round(y / 0.01);
        for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const [px, py] of grid.get((cx + i) + ',' + (cy + j)) || []) if (Math.hypot(px - x, py - y) < 0.005) return true;
        return false; };
      for (let i = 0; i < flat.length; i += 2) addPt(flat[i], flat[i + 1]);
      for (const k of [...mid.keys()]) {
        const [a, b] = k.split(',').map(Number), x = (flat[2 * a] + flat[2 * b]) / 2, y = (flat[2 * a + 1] + flat[2 * b + 1]) / 2;
        if (near(x, y)) { mid.delete(k); continue; }
        addPt(x, y); mid.set(k, flat.length / 2); flat.push(x, y);
      }
      if (!mid.size) break;
      const out = [];
      for (let i = 0; i < tris.length; i += 3) {
        const v = [tris[i], tris[i + 1], tris[i + 2]], m = [0, 1, 2].map(e => mid.has(key(v[e], v[(e + 1) % 3])) ? mid.get(key(v[e], v[(e + 1) % 3])) : -1);
        if (m.every(x => x < 0)) { out.push(...v); continue; }
        if (m.every(x => x >= 0)) { out.push(v[0], m[0], m[2], m[0], v[1], m[1], m[2], m[1], v[2], m[0], m[1], m[2]); continue; }
        const poly = []; for (let e = 0; e < 3; e++) { poly.push(v[e]); if (m[e] >= 0) poly.push(m[e]); }
        const f = poly.findIndex((p, j) => j > 0 && m.includes(p) && p >= 0), o = poly[f];   // fan from a midpoint
        for (let j = 1; j < poly.length - 1; j++) out.push(o, poly[(f + j) % poly.length], poly[(f + j + 1) % poly.length]);
      }
      tris = [];
      for (let i = 0; i < out.length; i += 3) if (out[i] !== out[i + 1] && out[i + 1] !== out[i + 2] && out[i] !== out[i + 2]) tris.push(out[i], out[i + 1], out[i + 2]);
    }
    return tris;
  }

  // hFn(x, y) optional: height of the top face at that point (for sloped undersides); default z1 everywhere
  function extrude(polys, z0, z1, hFn) {
    const pos = [], idx = [];
    for (const pl of polys) {
      const rings = [densify(pl.outer, 0.8), ...pl.holes.map(h => densify(h, 0.8))];
      const flat = [], holeIdx = []; let n = 0;
      rings.forEach((r, i) => { if (i) holeIdx.push(n); for (const q of r) { flat.push(q[0], q[1]); n++; } });
      // triangulate without the points densify put on straight runs (they make zero-area slivers),
      // put them back by fanning each affected triangle from its centroid, then refine the interior
      const keep = [], between = new Map(); let off0 = 0;
      const kflat = [], kHole = [], kIdx = [];
      rings.forEach((r, ri) => {
        const L = r.length, k = [];
        for (let i = 0; i < L; i++) {
          const a = r[(i - 1 + L) % L], b = r[i], c = r[(i + 1) % L];
          const cr = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
          if (Math.abs(cr) > 1e-7 || L < 4) k.push(off0 + i);
        }
        if (ri) kHole.push(kIdx.length);
        for (let j = 0; j < k.length; j++) {
          const u = k[j], v = k[(j + 1) % k.length], mids = [];
          for (let w = u + 1; ; w++) { const ww = off0 + ((w - off0) % L); if (ww === v) break; mids.push(ww); }
          if (mids.length) { between.set(u + ',' + v, mids); between.set(v + ',' + u, mids.slice().reverse()); }
          kIdx.push(u); kflat.push(flat[2 * u], flat[2 * u + 1]);
        }
        off0 += L;
      });
      const kt = root.earcut(kflat, kHole.length ? kHole : null, 2), base0 = [];
      for (let i = 0; i < kt.length; i += 3) {
        const v = [kIdx[kt[i]], kIdx[kt[i + 1]], kIdx[kt[i + 2]]], poly = [];
        for (let e = 0; e < 3; e++) { poly.push(v[e]); const m = between.get(v[e] + ',' + v[(e + 1) % 3]); if (m) poly.push(...m); }
        if (poly.length === 3) { base0.push(...v); continue; }
        const cI = flat.length / 2; flat.push((flat[2 * v[0]] + flat[2 * v[1]] + flat[2 * v[2]]) / 3, (flat[2 * v[0] + 1] + flat[2 * v[1] + 1] + flat[2 * v[2] + 1]) / 3);
        for (let j = 0; j < poly.length; j++) base0.push(cI, poly[j], poly[(j + 1) % poly.length]);
      }
      const tris = refine(flat, base0, 1.2);
      const N = flat.length / 2;
      const base = pos.length / 3;
      for (let i = 0; i < N; i++) pos.push(flat[2 * i], flat[2 * i + 1], z0);
      for (let i = 0; i < N; i++) pos.push(flat[2 * i], flat[2 * i + 1], hFn ? hFn(flat[2 * i], flat[2 * i + 1]) : z1);
      for (let i = 0; i < tris.length; i += 3) {
        const a = tris[i], b = tris[i + 1], c = tris[i + 2];
        const cr = (flat[2 * b] - flat[2 * a]) * (flat[2 * c + 1] - flat[2 * a + 1]) - (flat[2 * b + 1] - flat[2 * a + 1]) * (flat[2 * c] - flat[2 * a]);
        if (cr >= 0) { idx.push(base + N + a, base + N + b, base + N + c, base + a, base + c, base + b); }
        else { idx.push(base + N + a, base + N + c, base + N + b, base + a, base + b, base + c); }
      }
      let off = 0;
      for (const r of rings) {
        for (let i = 0; i < r.length; i++) {
          const a = base + off + i, b = base + off + (i + 1) % r.length;
          idx.push(a, b, b + N, a, b + N, a + N);
        }
        off += r.length;
      }
    }
    return { pos, idx };
  }

  // wrap flat text onto the sphere. returns {mesh, info}
  function textMesh(item, fontSet, P, d) {
    const lay = layoutText(item, fontSet);
    const info = { missing: lay.missing, warn: [] };
    if (!lay.contours.length) return { mesh: null, info };
    const polys = cleanPolys(lay.contours, item.bold || 0);
    const sink = Math.min(0.6, P.t * 0.4);
    const R = d.R, sign = item.half === 'bottom' ? -1 : 1;
    const phi0 = sign * item.lat * Math.PI / 180, lam0 = item.angle * Math.PI / 180;
    // Sloped undersides. Both halves print rim-down, so the edge of a letter that faces the joint is printed
    // first and sticks straight out from a near-vertical wall: a little shelf in thin air (the slicer's
    // "floating cantilever"), which curls, gets clipped by the nozzle and can knock the half off the bed.
    // So the raised height grows from 0 at those edges at a slope that keeps every underside at ≤45° from
    // vertical in print (steeper wall = gentler ramp); away from the edge it's the full depth.
    const rings = []; for (const pl of polys) { rings.push(pl.outer); for (const h of pl.holes) rings.push(h); }
    const down = -sign;                                   // layout y direction that points toward the joint
    const inside = (x, y) => {
      let c = false; x += 1e-7;
      for (const r of rings) for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
        const [x1, y1] = r[i], [x2, y2] = r[j];
        if ((x1 > x) !== (x2 > x) && y < y1 + (x - x1) / (x2 - x1) * (y2 - y1)) c = !c;
      }
      return c;
    };
    // edges whose outside lies toward the joint: the ones that get printed in mid-air
    const segs = [];
    for (const r of rings) for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
      const [x1, y1] = r[j], [x2, y2] = r[i], L = Math.hypot(x2 - x1, y2 - y1); if (L < 1e-6) continue;
      const nyAbs = Math.abs(x2 - x1) / L; if (nyAbs < 0.3) continue;     // near-vertical edge: prints as a wall, fine
      const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
      if (!inside(mx, my + down * 0.02) && inside(mx, my - down * 0.02)) segs.push([x1, y1, x2, y2]);
    }
    const distSeg = (x, y) => {
      let best = Infinity;
      for (const [x1, y1, x2, y2] of segs) {
        const dx = x2 - x1, dy = y2 - y1, t = Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy)));
        best = Math.min(best, Math.hypot(x - x1 - t * dx, y - y1 - t * dy));
      }
      return best;
    };
    const OV = 38 * Math.PI / 180;                        // target: undersides no steeper than 38° from vertical
    const hFn = (x, y) => {
      const a = OV + Math.abs(phi0 + y / R);              // the wall leans back by the latitude, so the ramp may be steeper higher up
      if (a >= Math.PI / 2 - 0.01 || !segs.length) return item.depth;
      return Math.max(0, Math.min(item.depth, distSeg(x, y) * Math.tan(a)));
    };
    const flat = extrude(polys, -sink, item.depth, hFn);
    const cph = Math.cos(phi0);
    const mesh = transform(flat, (x, y, z) => {
      const ph = phi0 + y / R, la = lam0 + x / (R * cph), rr = R + z;
      return [rr * Math.cos(ph) * Math.cos(la), rr * Math.cos(ph) * Math.sin(la), rr * Math.sin(ph)];
    });
    // placement checks
    const spanDeg = (lay.width + 2 * (item.bold || 0)) / (R * cph) * 180 / Math.PI;
    if (spanDeg > 340) info.warn.push('wraps all the way round — shrink the size or the text');
    const yHalf = lay.height / 2 + (item.bold || 0);
    const phLo = item.lat * Math.PI / 180 - yHalf / R, phHi = item.lat * Math.PI / 180 + yHalf / R;
    if (phLo < 1.0 / R) info.warn.push('crosses the joint between the halves');
    const tipR = sign > 0 ? (P.hanger ? P.capR : 0) : d.rFlat;
    const phTip = tipR ? Math.acos(tipR / R) : Math.PI / 2;
    if (phHi > phTip - 0.02) info.warn.push('runs too close to the ' + (sign > 0 ? 'cap' : 'bottom') + ' — lower it (Height)');
    info.span = spanDeg;
    return { mesh, info };
  }

  // ---------- assemble everything ----------
  // parts: [{half:'top'|'bottom'|'coupler', name, mesh, slot}]
  // only: undefined = everything, or 'top' | 'bottom' | 'coupler' to build just that piece
  function build(P, texts, fontSets, quality, only) {
    const d = derive(P);
    if (d.errors.length) return { d, errors: d.errors };
    const opts = quality === 'export' ? { N: 200, dz: 0.08, dA: 1.5 * Math.PI / 180 } : quality === 'draft' ? { N: 48, dz: 0.5, dA: 8 * Math.PI / 180 } : { N: 112, dz: 0.16, dA: 3 * Math.PI / 180 };
    const sl = Object.assign({ topShell: 1, botShell: 1, cap: 3, coupler: 3, band: 4 }, P.slots || {});
    const want = (h) => !only || only === h;
    const parts = [];
    if (want('top')) parts.push({ half: 'top', name: 'Top shell', mesh: half(P, d, 1, opts), slot: sl.topShell });
    if (want('bottom')) parts.push({ half: 'bottom', name: 'Bottom shell', mesh: half(P, d, -1, opts), slot: sl.botShell });
    if (want('coupler')) parts.push({ half: 'coupler', name: 'Coupler', mesh: coupler(P, d, opts), slot: sl.coupler });
    if (P.hanger && want('top')) {
      const z0 = Math.sqrt(d.R * d.R - P.capR * P.capR) + P.capH;
      const tube = P.loopTube || 1.8, maj = P.loopMaj || 4.6;
      const loop = torus(0, 0, z0 - 1.6 + maj + tube, maj, tube, quality === 'export' ? 64 : 32, quality === 'export' ? 20 : 12);
      parts.push({ half: 'top', name: 'Cap and loop', mesh: merge([tipPiece(P, d, 'cap', opts), loop]), slot: sl.cap });
    }
    const groups = {}, infos = [];
    // joint band: a raised ring or a row of dots just beside the joint, on one half only (needs no alignment)
    let bandTop = 0;
    if (P.band && P.band !== 'none' && want(P.bandHalf)) {
      const sign = P.bandHalf === 'bottom' ? -1 : 1, R = d.R, slot = sl.band || 4, sink = Math.min(0.6, P.t * 0.4), dep = 1;
      let mesh;
      if (P.band === 'ring') {
        const z0 = 2.2, z1 = z0 + dep + Math.max(1.6, R * 0.045);
        const rows = [{ r: Math.sqrt(R * R - z0 * z0) - sink, z: z0 }, { r: Math.sqrt((R + dep) ** 2 - (z0 + dep) ** 2), z: z0 + dep }, { r: Math.sqrt((R + dep) ** 2 - z1 * z1), z: z1 }, { r: Math.sqrt(R * R - z1 * z1) - sink, z: z1 }];
        mesh = orient(revolve(rows.map(r => ({ r: r.r, z: sign * r.z })), opts.N)); bandTop = z1;
      } else {
        const dia = Math.max(2.2, R * 0.065), zc = 2.2 + dia / 2, lat = Math.asin(zc / R) * 180 / Math.PI;
        bandTop = zc + dia / 2;
        const n = Math.max(12, Math.round(TAU * R * Math.cos(zc / R) / (dia * 3.2)));
        mesh = merge(Array.from({ length: n }, (_, k) => textMesh({ art: 'dot', size: dia, half: P.bandHalf, lat, angle: (k + 0.5) * 360 / n, depth: dep, bold: 0 }, [], P, d).mesh));
      }
      parts.push({ half: P.bandHalf, name: (P.bandHalf === 'top' ? 'Top' : 'Bottom') + ' joint band', mesh, slot });
    }
    const items = [];
    texts.forEach((t, i) => {
      if (!((t.art) || (t.text && t.text.trim())) || !want(t.half === 'bottom' ? 'bottom' : 'top')) { infos.push(null); return; }
      // Keep every piece on its own half: lettering that crosses the joint ends up below the print plate,
      // the slicer lifts the whole half to put it on the bed, and the rim prints in mid-air (spaghetti).
      // So nudge the Height until the piece clears the joint (and the band / flat base), whatever was typed.
      const bottom = t.half === 'bottom', onBand = P.band && P.band !== 'none' && (bottom ? 'bottom' : 'top') === P.bandHalf;
      const EDGE = 2.5;                                  // keep every piece at least 2.5 mm from the rim, band and flat base
      const zMin = onBand ? bandTop + EDGE : EDGE, zMax = bottom && d.rFlat > 0 ? d.zFlat - EDGE : Infinity;
      const span = (m) => { const b = bounds(m); return bottom ? [-b[5], -b[2]] : [b[2], b[5]]; };
      let tt = t, r = textMesh(tt, fontSets[i] || [], P, d), moved = 0;
      for (let k = 0; r.mesh && k < 160; k++) {
        const [lo, hi] = span(r.mesh), dir = lo < zMin ? 1 : hi > zMax ? -1 : 0;
        if (!dir || (dir < 0 && lo - 0.5 < zMin)) break;            // fits (or too tall to fit both: keep it off the joint)
        tt = Object.assign({}, tt, { lat: tt.lat + 0.5 * dir }); moved += 0.5 * dir;
        if (tt.lat < 1 || tt.lat > 85) break;
        r = textMesh(tt, fontSets[i] || [], P, d);
      }
      if (moved) r.info.lat = tt.lat;
      if (r.mesh && span(r.mesh)[0] < zMin - 0.01) { r.info.warn.push('is too tall for this half — make it smaller'); r.mesh = null; }
      infos.push(r.info);
      if (!r.mesh) return;
      items[i] = r.mesh;
      const half = t.half === 'bottom' ? 'bottom' : 'top', slot = t.slot || 2, k = half + slot;
      (groups[k] = groups[k] || { half, slot, list: [] }).list.push(r.mesh);
    });
    for (const g of Object.values(groups)) parts.push({ half: g.half, name: (g.half === 'top' ? 'Top' : 'Bottom') + ' lettering', mesh: merge(g.list), slot: g.slot });
    // seam always at the back (180°, directly behind text at Around 0°) — through any art there, so it's in the same place on every bauble
    return { d, errors: [], infos, parts, items, seamDeg: SEAM_DEG };
  }

  // ---------- 3MF ----------
  function fmt(v) { return (Math.round(v * 10000) / 10000).toString(); }
  const xattr = (v) => String(v).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  // yields the object XML in chunks so big plates never become one giant string
  function* meshXML(id, name, m, pindex) {
    yield `<object id="${id}" type="model" name="${xattr(name)}" pid="1" pindex="${pindex}"><mesh><vertices>`;
    const p = m.pos, t = m.idx, CH = 30000;
    for (let s0 = 0; s0 < p.length; s0 += CH * 3) {
      const out = [];
      for (let i = s0; i < Math.min(p.length, s0 + CH * 3); i += 3) out.push(`<vertex x="${fmt(p[i])}" y="${fmt(p[i + 1])}" z="${fmt(p[i + 2])}"/>`);
      yield out.join('');
    }
    yield '</vertices><triangles>';
    for (let s0 = 0; s0 < t.length; s0 += CH * 3) {
      const out = [];
      for (let i = s0; i < Math.min(t.length, s0 + CH * 3); i += 3) out.push(`<triangle v1="${t[i]}" v2="${t[i + 1]}" v3="${t[i + 2]}"/>`);
      yield out.join('');
    }
    yield '</triangles></mesh></object>';
  }
  // Print orientation. The slicer's "Back" seam goes to +Y on the plate. Both halves are turned so the
  // side of the bauble at 180° (directly behind lettering placed at Around = 0°) faces +Y: the seam
  // then runs as one vertical line on the back, opposite the text, on both halves.
  // Bottom half prints rim-down: turned over 180° about Y, then a quarter turn.
  // seamDeg = the side of the bauble that faces +Y (the slicer's "Back" seam). 180 = directly behind text at 0°.
  const SEAM_DEG = 180;
  const seamFns = (seamDeg) => {
    const a = (90 - (seamDeg == null ? SEAM_DEG : seamDeg)) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
    // top: rotate so seamDeg → +Y.  bottom: turn over about Y (angle a → 180 − a), then rotate the other way.
    return { top: (x, y, z) => [x * c - y * s, x * s + y * c, z], bottom: (x, y, z) => { const X = -x, Y = y; return [X * c + Y * s, -X * s + Y * c, -z]; } };
  };
  // pick the seam side: 180° unless lettering/art sits there, then the nearest clear gap (both halves share one seam line)
  function chooseSeam(texts, infos) {
    const items = [];
    texts.forEach((t, i) => { const inf = infos[i]; if (inf && inf.span != null) items.push([t.angle, inf.span / 2 + 3]); });
    const gap = (a, b) => { const x = Math.abs(((a - b) % 360 + 360) % 360); return Math.min(x, 360 - x); };
    const clear = (a) => items.reduce((m, [ang, hs]) => Math.min(m, gap(a, ang) - hs), Infinity);
    if (clear(SEAM_DEG) >= 4) return SEAM_DEG;
    // aim for 6° (about 4 mm on an 80 mm bauble) of bare shell either side, or the widest gap there is, as close to the back as possible
    const cands = []; for (let a = 0; a < 360; a += 2.5) cands.push([a, clear(a)]);
    const target = Math.min(6, Math.max(...cands.map(c => c[1]))) - 1e-6;
    let best = null;
    for (const [a, c] of cands) if (c >= target && (best == null || gap(a, SEAM_DEG) < gap(best, SEAM_DEG))) best = a;
    return best;
  }

  // groups: [{name, parts:[{name, mesh, slot}], place:[x,y]}] ; colors: 4 hex strings
  function to3MF(groups, colors, title, names) {
    const F = root.fflate, chunks = [];
    const zip = new F.Zip((err, dat) => { if (err) throw err; chunks.push(dat); });
    const file = (name, str) => { const f = new F.ZipDeflate(name, { level: 6 }); zip.add(f); f.push(F.strToU8(str), true); };
    file('[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/><Default Extension="config" ContentType="text/xml"/></Types>');
    file('_rels/.rels', '<?xml version="1.0" encoding="UTF-8"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>');
    const model = new F.ZipDeflate('3D/3dmodel.model', { level: 6 }); zip.add(model);
    const put = (str) => model.push(F.strToU8(str), false);
    put(`<?xml version="1.0" encoding="UTF-8"?>\n<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02"><metadata name="Title">${xattr(title)}</metadata><metadata name="Application">Bauble Maker</metadata><resources>`);
    put(`<basematerials id="1">${colors.map((c, i) => `<base name="${xattr((names && names[i]) || 'Filament ' + (i + 1))}" displaycolor="${c.toUpperCase()}FF"/>`).join('')}</basematerials>`);
    let id = 2; const items = [], cfg = [];
    for (const g of groups) {
      const ids = [], partsCfg = [];
      for (const pt of g.parts) {
        const nm = `F${pt.slot} - ${pt.name}`;
        for (const ch of meshXML(id, nm, pt.mesh, pt.slot - 1)) put(ch);
        ids.push(id);
        partsCfg.push(`<part id="${id}" subtype="normal_part"><metadata key="name" value="${xattr(nm)}"/><metadata key="extruder" value="${pt.slot}"/></part>`);
        id++;
      }
      put(`<object id="${id}" type="model" name="${xattr(g.name)}"><components>${ids.map(i => `<component objectid="${i}"/>`).join('')}</components></object>`);
      // OrcaSlicer / Anycubic Slicer Next read this file for any 3MF: per-part filament assignment
      cfg.push(`<object id="${id}"><metadata key="name" value="${xattr(g.name)}"/><metadata key="extruder" value="${g.parts[0].slot}"/>${partsCfg.join('')}</object>`);
      items.push(`<item objectid="${id}" transform="1 0 0 0 1 0 0 0 1 ${fmt(g.place[0])} ${fmt(g.place[1])} 0"/>`);
      id++;
    }
    put(`</resources><build>${items.join('')}</build></model>`);
    model.push(new Uint8Array(0), true);
    file('Metadata/model_settings.config', `<?xml version="1.0" encoding="UTF-8"?>\n<config>${cfg.join('')}</config>`);
    zip.end();
    let n = 0; for (const c of chunks) n += c.length;
    const out = new Uint8Array(n); let o = 0; for (const c of chunks) { out.set(c, o); o += c.length; }
    return out;
  }

  // print-oriented groups. which: 'all'|'top'|'bottom'|'coupler'
  function printGroups(res, which) {
    const d = res.d, R = d.R, cz = d.seat;
    const pick = (h) => res.parts.filter(p => p.half === h);
    const order = (a, b) => (a.name.includes('shell') || a.name === 'Coupler' ? -1 : 0) - (b.name.includes('shell') || b.name === 'Coupler' ? -1 : 0);
    const sf = seamFns(res.seamDeg);
    const top = { name: 'Bauble top half', parts: pick('top').sort(order).map(p => Object.assign({}, p, { mesh: transform(p.mesh, sf.top) })) };
    const bot = { name: 'Bauble bottom half', parts: pick('bottom').sort(order).map(p => Object.assign({}, p, { mesh: transform(p.mesh, sf.bottom) })) };
    const cp = { name: 'Thread coupler', parts: pick('coupler').map(p => Object.assign({}, p, { mesh: transform(p.mesh, (x, y, z) => [x, y, z + cz]) })) };
    const bed = 260, m = 10, gap = 8, C = bed / 2, rc = d.rRoot + d.h;
    top.place = [m + R, m + R]; bot.place = [m + 3 * R + gap, m + R]; cp.place = [bed - m - rc, m + 2 * R + gap + rc];
    if (which === 'top') { top.place = [C, C]; return [top]; }
    if (which === 'bottom') { bot.place = [C, C]; return [bot]; }
    if (which === 'coupler') { cp.place = [C, C]; return [cp]; }
    return [top, bot, cp];
  }

  // does the full set fit a 260 mm bed with room left for the prime tower?
  // halves side by side must fit, and the back-left corner (slicer's default prime tower spot, ~x15 y220) must stay clear
  function plateFit(d) {
    const need = 10 + 4 * d.R + 8 + 10, rc = d.rRoot + d.h;
    const towerClear = 10 + 2 * d.R + 8 + 2 * rc <= 260 && (260 - 10 - 2 * rc) > 55;
    return { fits: need <= 260 && towerClear, need };
  }

  // rough count of filament swaps: per layer, (filaments present - 1)
  function swapEstimate(res, layer) {
    const spans = [];
    for (const g of printGroups(res, 'all')) for (const p of g.parts) { const b = bounds(p.mesh); spans.push([b[2], b[5], p.slot]); }
    const top = Math.max(...spans.map(s => s[1]));
    let swaps = 0, layers = 0;
    for (let z = layer / 2; z < top; z += layer) {
      const k = new Set(spans.filter(s => z >= s[0] && z <= s[1]).map(s => s[2])).size;
      if (k > 1) { swaps += k - 1; layers++; }
    }
    return { swaps, layers, total: Math.ceil(top / layer) };
  }

  // ---------- batch plates ----------
  // Kobra X bed; the slicer's default prime tower sits at the back-left (x≈15, y≈220), keep that corner empty.
  const BED = { size: 260, m: 8, gap: 6, zone: { x1: 75, y0: 185 } };
  // items: [{key, r, sort}] -> plates: [[{key, r, sort, x, y}]]
  // Items with the same sort key (colour scheme) are kept together; each goes to the first free spot
  // scanning front-to-back, left-to-right, which settles into a staggered (hex-like) layout.
  function packPlates(items, bed) {
    bed = bed || BED;
    const W = bed.size, m = bed.m, g = bed.gap, Z = bed.zone, step = 1;
    const sorted = items.slice().sort((a, b) => String(a.sort || '').localeCompare(String(b.sort || '')) || b.r - a.r);
    const fits = (pl, r, x, y) => {
      if (x - r < m || y - r < m || x + r > W - m || y + r > W - m) return false;
      // keep clear of the prime tower corner (rectangle x < Z.x1, y > Z.y0)
      const dx = Math.max(0, x - Z.x1), dy = Math.max(0, Z.y0 - y);
      if (Math.hypot(dx, dy) < r + g) return false;
      for (const q of pl) if (Math.hypot(q.x - x, q.y - y) < q.r + r + g) return false;
      return true;
    };
    const place = (pl, it) => {
      for (let y = m + it.r; y <= W - m - it.r; y += step)
        for (let x = m + it.r; x <= W - m - it.r; x += step)
          if (fits(pl, it.r, x, y)) { pl.push(Object.assign({}, it, { x, y })); return true; }
      return false;
    };
    const plates = [];
    for (const it of sorted) {
      if (2 * it.r > W - 2 * m) throw new Error('A part is too wide for the bed.');
      const cur = plates[plates.length - 1];
      if (cur && place(cur, it)) continue;
      const fresh = [];
      if (!place(fresh, it)) throw new Error('A part does not fit the bed.');
      plates.push(fresh);
    }
    return plates;
  }
  // spans: [[z0, z1, slot]] in print orientation, already for every part on the plate
  function swapsFor(spans, layer) {
    if (!spans.length) return { swaps: 0, layers: 0 };
    const top = Math.max(...spans.map(s => s[1]));
    let swaps = 0, layers = 0;
    for (let z = layer / 2; z < top; z += layer) {
      const k = new Set(spans.filter(s => z >= s[0] && z <= s[1]).map(s => s[2])).size;
      if (k > 1) { swaps += k - 1; layers++; }
    }
    return { swaps, layers };
  }
  // print-oriented z spans of each part of one piece of a design
  function spansOf(res, piece) {
    const g = printGroups(res, piece)[0];
    return g.parts.map(p => { const b = bounds(p.mesh); return [b[2], b[5], p.slot]; });
  }

  root.BaubleGeom = { ART_LIST, finishTest, SEAM_DEG, packPlates, swapsFor, spansOf, BED, auto, FIT, calibration, overshootDeg, plateFit, swapEstimate, derive, build, to3MF, printGroups, transform, bounds, signedVolume, merge, layoutText };
})(typeof window !== 'undefined' ? window : globalThis);
