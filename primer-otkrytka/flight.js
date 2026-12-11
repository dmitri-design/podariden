/* kit/proto/ny-card/flight.js — the night of the code screen and the flight into the room, on one canvas (v4, 06.12.2026).
   Paper flats stand one behind another, like a pop-up book or a shadow box, nearest first. Each flat is two or three sheets
   a little apart, so that things slide past each other on the way:
     0  the lace frame of the code screen: a fir bough with cones and glass ornaments on threads, a paper moon, a doily snowdrift, a snowman
     1  the forest: firs, spruces, pines and birches in snow, an owl, a hare, a rowan with two bullfinches that fly off as we come close
     2  the village: hills, log houses with smoke, fences, a well with a crane, a haystack and a fox, a troika crossing with its bells
     3  the town: gabled houses with shop windows, a clock tower, a gold dome, the square's tree, a stall, lamps, garlands across the street
     4  the yard: the candle arch (a Schwibbogen from the Ore Mountains) with seven flames, a gate with lanterns, firs in lights
     5  Katya's house: a log wall, a carved white window frame (nalichnik) with shutters, icicles, frost on the glass; it opens and we fly into the room
   When the code is right the far flats stand up from the floor one after another, then the camera flies through them.
   Snow falls in the same space the camera flies through: far flakes drift, near ones grow, go soft and rush past the edges;
   a bough we pass shakes off a puff of it.
   How it is drawn. Everything that stands still is cut once into sprites (an atlas, with smaller copies for when it is far),
   each with its paper craft baked in: a soft shadow under the sheet, a lighter cut edge, grain. A frame is then a few hundred
   drawImage calls. Only what the camera flies right up to stays vector: the snow bands, the arch, the house and its window.
   Plain 2D canvas: no CSS filter, mask, blend or 3D, no ctx.filter (the iPhone rule in the knowledge base).
   Flight.init(o)   o.canvas, o.focus() → [x, y] px of the room's zoom centre, o.pad() → { top, bottom } px the code screen's text needs,
                    o.sound(name), o.room(k, x, y) sets the room's zoom (1 = in place) and its shift in px, o.reduce,
                    o.box() → { l, t, r, b, open } px: where the room lies when in place (see roomPath)
   Flight.go(onLand) the code was right;  Flight.skip();  Flight.stop() hides it at once;  Flight.resize()
   Flight._at(ms, hold) for checks: jump to a moment of the flight; hold = 1 freezes every clock there, 0 lets it run again;
   Flight._stat() the sheets, the things and the heights of the atlas pages */
(function (W) {
  'use strict';
  var o, cv, g, dpr = 1, VW = 0, VH = 0, B = 1, FH = 800, AX = 200, AY = 430, SX = 0, SY = 0, EL = 200, ER = 200, ET = 430, EB = 340;
  var SH = [], sky = null, glow = {}, panes = [], stars = [], AT = [], key = '', nsh = 0;
  var state = 'off', born = 0, goAt = 0, c = 0, raf = 0, onLand = null, said = {}, ex = 0, ey = 0, roll = 0, open = 0, hold = null, storm = 0, U = -1;
  var ZH = 5.4, ZR = 6.4, END = 5.1, F = 1.3, HW = 100, HH = 182, RISE0 = 260, RISE_GAP = 100, RISE_DUR = 700, FLY0 = 1500, FLY = 6400;
  var FOG = [58, 76, 126], INK = 'rgba(6,10,28,';
  var BULBS = ['#ff5b4d', '#ffcf4d', '#6be09a', '#71b9ff'];
  // the paper stock
  var SNOW = '#eef2f7', CREAM = '#f2eee6', LIT = '#ffc964', RED = '#c63a2f', GOLD = '#e3ad3f', NIGHT = '#1d2542', BARK = '#33231f',
    G1 = '#1b3d31', G2 = '#235041', G3 = '#2d6350', GB = '#22505c', GD = '#16332b';

  // ------------------------------------------------------------------ small helpers
  function hex(h) { return [parseInt(h.substr(1, 2), 16), parseInt(h.substr(3, 2), 16), parseInt(h.substr(5, 2), 16)]; }
  function tint(rgb, f) { return 'rgb(' + Math.round(rgb[0] + (FOG[0] - rgb[0]) * f) + ',' + Math.round(rgb[1] + (FOG[1] - rgb[1]) * f) + ',' + Math.round(rgb[2] + (FOG[2] - rgb[2]) * f) + ')'; }
  // a colour moved towards white (f > 0) or towards the night (f < 0)
  function mix(h, f) { var a = hex(h), b = f > 0 ? [255, 255, 255] : [10, 14, 34], k = Math.abs(f); return 'rgb(' + Math.round(a[0] + (b[0] - a[0]) * k) + ',' + Math.round(a[1] + (b[1] - a[1]) * k) + ',' + Math.round(a[2] + (b[2] - a[2]) * k) + ')'; }
  function clamp(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  function sm(x) { x = clamp(x); return x * x * (3 - 2 * x); }
  function mod(a, n) { return a - n * Math.floor(a / n); }
  function backOut(x) { x = clamp(x); var a = 1.6, b = a + 1; return 1 + b * Math.pow(x - 1, 3) + a * Math.pow(x - 1, 2); }
  function seeded(s) { return function () { s = s * 16807 % 2147483647; return (s - 1) / 2147483646; }; }
  function canvas(w, h) { var s = document.createElement('canvas'); s.width = Math.max(1, Math.ceil(w)); s.height = Math.max(1, Math.ceil(h)); return s; }

  // a path that remembers how much room it takes, so that a sprite can be cut to its size
  function Pth() { this.p = new Path2D(); this.a = this.b = 1e9; this.c = this.d = -1e9; }
  var PP = Pth.prototype;
  PP.e = function (x, y) { if (x < this.a) this.a = x; if (x > this.c) this.c = x; if (y < this.b) this.b = y; if (y > this.d) this.d = y; };
  PP.moveTo = function (x, y) { this.p.moveTo(x, y); this.e(x, y); };
  PP.lineTo = function (x, y) { this.p.lineTo(x, y); this.e(x, y); };
  PP.quadraticCurveTo = function (a, b, x, y) { this.p.quadraticCurveTo(a, b, x, y); this.e(a, b); this.e(x, y); };
  PP.bezierCurveTo = function (a, b, a2, b2, x, y) { this.p.bezierCurveTo(a, b, a2, b2, x, y); this.e(a, b); this.e(a2, b2); this.e(x, y); };
  PP.arc = function (x, y, r, s, e2, ccw) { this.p.arc(x, y, r, s, e2, !!ccw); this.e(x - r, y - r); this.e(x + r, y + r); };
  PP.ellipse = function (x, y, rx, ry, rot, s, e2, ccw) { this.p.ellipse(x, y, rx, ry, rot, s, e2, !!ccw); var m = Math.max(rx, ry); this.e(x - m, y - m); this.e(x + m, y + m); };
  PP.rect = function (x, y, w, h) { this.p.rect(x, y, w, h); this.e(x, y); this.e(x + w, y + h); };
  PP.closePath = function () { this.p.closePath(); };
  function P() { return new Pth(); }

  // shapes. Everything in one path winds the same way (clockwise), so that overlapping parts add up; a hole winds back
  function oval(p, x, y, rx, ry, rot) { rot = rot || 0; p.moveTo(x + rx * Math.cos(rot), y + rx * Math.sin(rot)); p.ellipse(x, y, rx, ry, rot, 0, 6.2832); }
  function hole(p, x, y, r) { p.moveTo(x + r, y); p.arc(x, y, r, 0, 6.2832, true); }
  function dot(p, x, y, r) { p.moveTo(x + r, y); p.arc(x, y, r, 0, 6.2832); }
  function poly(p, a, back) {
    var n = a.length / 2, s = 0, i, j;
    for (i = 0; i < n; i++) { j = (i + 1) % n; s += a[i * 2] * a[j * 2 + 1] - a[j * 2] * a[i * 2 + 1]; }
    if ((s < 0) !== !!back) { for (i = n - 1; i >= 0; i--) p[i === n - 1 ? 'moveTo' : 'lineTo'](a[i * 2], a[i * 2 + 1]); }
    else for (i = 0; i < n; i++) p[i ? 'lineTo' : 'moveTo'](a[i * 2], a[i * 2 + 1]);
    p.closePath();
  }
  // a closed soft curve around the corners of a polygon given in a figure's own units: at x, y, scaled, mirrored when m = -1
  function blob(p, a, x, y, s, m) {
    var n = a.length / 2, q = [], i, ar = 0, j;
    for (i = 0; i < n; i++) q.push(x + a[i * 2] * s * (m || 1), y + a[i * 2 + 1] * s);
    for (i = 0; i < n; i++) { j = (i + 1) % n; ar += q[i * 2] * q[j * 2 + 1] - q[j * 2] * q[i * 2 + 1]; }
    if (ar < 0) { var q2 = []; for (i = n - 1; i >= 0; i--) q2.push(q[i * 2], q[i * 2 + 1]); q = q2; }
    function X(i) { return q[(i % n) * 2]; } function Y(i) { return q[(i % n) * 2 + 1]; }
    p.moveTo((X(0) + X(1)) / 2, (Y(0) + Y(1)) / 2);
    for (i = 1; i <= n; i++) p.quadraticCurveTo(X(i), Y(i), (X(i) + X(i + 1)) / 2, (Y(i) + Y(i + 1)) / 2);
    p.closePath();
  }
  function fig(p, a, x, y, s, m, back) { var q = [], i; for (i = 0; i < a.length; i += 2) q.push(x + a[i] * s * (m || 1), y + a[i + 1] * s); poly(p, q, back); }
  function diamond(p, x, y, w, h, back) { poly(p, [x, y - h, x + w, y, x, y + h, x - w, y], back); }
  function star(p, x, y, R, n, k, back) { var a = [], i; for (i = 0; i < n * 2; i++) { var an = i * Math.PI / n, rr = i % 2 ? R * k : R; a.push(x + Math.sin(an) * rr, y - Math.cos(an) * rr); } poly(p, a, back); }

  // ------------------------------------------------------------------ sheets, things and their sprites
  // a sheet of the pop-up: z its depth, gy the fold it stands up from, flat which of the six it belongs to, sub its place in that flat.
  // Its list is drawn back to front: things (sprites) and vector shapes
  function sheet(z, gy, flat, sub, o2) {
    var s = { z: z, gy: gy, dy: 0, rise: z > 1 ? 0 : 1, list: [], lights: [], dyn: null, flat: flat, sub: sub || 0, i: nsh++, cut: 1e9 }, k;
    if (o2) for (k in o2) s[k] = o2[k];
    SH.push(s); return s;
  }
  // a thing cut from paper: pieces glued one on another. free: not in the sheet's list, stamped by hand (it sways or hangs)
  function thing(s, o2) {
    var t = { s: [], a: 1e9, b: 1e9, c: -1e9, d: -1e9, sheet: s, at: AT[s.z > 1 ? 1 : 0], minD: 0, free: 0 }, k;
    if (o2) for (k in o2) t[k] = o2[k];
    t.at.t.push(t); if (!t.free) s.list.push(t); return t;
  }
  // sh: false, it casts no shadow; edge: false, no light on its cut; raw: it is a light, the fog does not dim it; w: a stroke of that width
  function put(t, p, col, o2) {
    o2 = o2 || {}; var w = o2.w || 0, h = w / 2;
    t.s.push({ p: p, c: col, w: w, rule: o2.rule || 'nonzero', sh: o2.sh !== false && !o2.raw, edge: o2.edge !== false && !w && !o2.raw, raw: !!o2.raw });
    if (p.a - h < t.a) t.a = p.a - h; if (p.b - h < t.b) t.b = p.b - h; if (p.c + h > t.c) t.c = p.c + h; if (p.d + h > t.d) t.d = p.d + h;
    return p;
  }
  // a vector shape of a sheet, drawn every frame: for what the camera flies right up to
  function vec(s, p, col, o2) {
    o2 = o2 || {};
    s.list.push({ v: 1, p: p.p, c: hex(col), css: col, w: o2.w || 0, rule: o2.rule || 'nonzero', sh: o2.sh !== false, edge: o2.edge !== false && !o2.w, raw: !!o2.raw });
    return p;
  }

  // An atlas holds the sprites: n sizes of every page, each half the one before, and the same pages in the colour of the fog
  // (a far thing is its sprite with its fog laid over it; lights are cut out of the fog, so they stay bright)
  var QK = .9, DCAP = .72, RMAX = 2.6, PAGE = 2048, grainPat = null;
  function Atlas(n, fog) { this.n = n; this.fog = fog; this.t = []; this.pg = []; }
  function freeAtlas(a) { if (!a) return; a.pg.forEach(function (pg) { pg.A.concat(pg.F).forEach(function (s) { if (s) s.width = s.height = 0; }); }); a.pg = []; a.t = []; }
  // how fine a thing must be cut, in atlas px per unit: as it is seen a little before it leaves the view (after that it rushes past and may go soft,
  // as near things do to the eye), and no finer than DCAP lets us afford. The frame of the code screen is looked at for long: it is cut 1 : 1
  function res(t) {
    var z = t.sheet.z, x0 = t.a - AX, x1 = t.c - AX, y0 = t.b - AY, y1 = t.d - AY;
    var dx = t.minD || Math.max(x1 < 0 ? -x1 / EL : 0, x0 > 0 ? x0 / ER : 0, y1 < 0 ? -y1 / ET : 0, y0 > 0 ? y0 / EB : 0);
    // RMAX: on a tablet or a desktop the sprites stay phone-sized and are stretched, or their memory would grow with the screen
    return (z > 1 ? QK : 1) * Math.min(B * dpr, RMAX) / Math.min(z, Math.max(dx * 1.4, z > 1 ? DCAP : .62, z > 1 ? z - END : 0));   // the camera stops at END
  }
  function ink(q, s) { if (typeof s.c === 'string') return s.c; var gr = q.createLinearGradient(0, s.p.b, 0, s.p.d); gr.addColorStop(0, s.c[0]); gr.addColorStop(1, s.c[1]); return gr; }
  function paintTo(q, s) { if (s.w) { q.lineWidth = s.w; q.stroke(s.p.p); } else q.fill(s.p.p, s.rule); }
  function grainTile() {
    var n = 128, s = canvas(n, n), q = s.getContext('2d'), d = q.createImageData(n, n), i, v, r = seeded(7);
    for (i = 0; i < d.data.length; i += 4) { v = r(); d.data[i] = d.data[i + 1] = d.data[i + 2] = v < .5 ? 0 : 255; d.data[i + 3] = Math.abs(v - .5) * 52; }
    q.putImageData(d, 0, 0);
    q.strokeStyle = 'rgba(255,255,255,.1)'; q.lineWidth = .7;   // a few fibres
    for (i = 0; i < 26; i++) { var x = r() * n, y = r() * n, a = r() * 6.28; q.beginPath(); q.moveTo(x, y); q.lineTo(x + Math.cos(a) * 9, y + Math.sin(a) * 9); q.stroke(); }
    return s;
  }
  function bake(q, t, tmp, tq) {
    var R = t.R, i, s, n = t.s.length, tw = t.w / 4, th = t.h / 4;
    q.save(); q.beginPath(); q.rect(t.ax, t.ay, t.w, t.h); q.clip();
    if (!t.flat) {
      // the soft shadow of the whole thing: its silhouette drawn small, then laid back under it a little down and to the right; smoothing blurs it
      tq.setTransform(1, 0, 0, 1, 0, 0); tq.clearRect(0, 0, tw + 2, th + 2); tq.setTransform(R / 4, 0, 0, R / 4, -t.wx * R / 4, -t.wy * R / 4);
      tq.fillStyle = tq.strokeStyle = '#060a1c'; tq.lineCap = tq.lineJoin = 'round';
      for (i = 0; i < n; i++) if (t.s[i].sh) paintTo(tq, t.s[i]);
      q.globalAlpha = .36; q.drawImage(tmp, 0, 0, tw, th, t.ax + 2.4 * R, t.ay + 3.6 * R, t.w, t.h); q.globalAlpha = 1;
    }
    q.setTransform(R, 0, 0, R, t.ax - t.wx * R, t.ay - t.wy * R); q.lineCap = q.lineJoin = 'round';
    for (i = 0; i < n; i++) {
      s = t.s[i];
      // a piece lies on the ones under it: its small shadow on them, its cut edge catching the light, then the paper itself
      if (s.sh && i) { q.globalCompositeOperation = 'source-atop'; q.fillStyle = q.strokeStyle = INK + '.26)'; q.translate(1, 1.5); paintTo(q, s); q.translate(-1, -1.5); q.globalCompositeOperation = 'source-over'; }
      if (s.edge) { q.fillStyle = mix(typeof s.c === 'string' ? s.c : s.c[0], .42); q.translate(-.55, -.75); q.fill(s.p.p, s.rule); q.translate(.55, .75); }
      q.fillStyle = q.strokeStyle = ink(q, s); paintTo(q, s);
    }
    // the grain of the paper, on the paper only
    q.setTransform(2, 0, 0, 2, 0, 0); q.globalCompositeOperation = 'source-atop'; q.fillStyle = grainPat; q.fillRect(t.ax / 2, t.ay / 2, t.w / 2, t.h / 2);
    q.restore();
  }
  // lights shine through the fog: cut them out of the fog's copy, and put back what lies over them
  function unfog(a, t) {
    var first = -1, i, lv, s, q, k;
    for (i = 0; i < t.s.length; i++) if (t.s[i].raw) { first = i; break; }
    if (first < 0) return;
    for (lv = 1; lv < a.n; lv++) {
      q = a.pg[t.pg].F[lv].getContext('2d'); k = t.R / (1 << lv);
      q.save(); q.beginPath(); q.rect(t.ax >> lv, t.ay >> lv, t.w >> lv, t.h >> lv); q.clip();
      q.setTransform(k, 0, 0, k, (t.ax >> lv) - t.wx * k, (t.ay >> lv) - t.wy * k); q.lineCap = q.lineJoin = 'round';
      for (i = first; i < t.s.length; i++) { s = t.s[i]; q.globalCompositeOperation = s.raw ? 'destination-out' : 'source-over'; q.fillStyle = q.strokeStyle = s.raw ? '#000' : 'rgb(' + FOG + ')'; paintTo(q, s); }
      q.restore();
    }
  }
  // lay the things out on pages (shelves, tallest first) and cut them
  function pack(a) {
    var S = PAGE, M0 = 2, M1 = 7, x = 0, y = 0, rh = 0, pg = 0, hs = [], i;
    a.t.forEach(function (t) {
      var ww = t.c - t.a + M0 + M1, wh = t.d - t.b + M0 + M1, R = Math.min(res(t), (S - 8) / ww, (S - 8) / wh);
      t.R = R; t.wx = t.a - M0; t.wy = t.b - M0; t.w = Math.ceil(ww * R / 8) * 8; t.h = Math.ceil(wh * R / 8) * 8; t.ww = t.w / R; t.wh = t.h / R;
    });
    a.t.sort(function (p, q) { return q.h - p.h; });
    a.t.forEach(function (t) {
      if (x + t.w > S) { x = 0; y += rh + 8; rh = 0; }
      if (y + t.h > S) { hs.push(y); pg++; x = y = rh = 0; }
      t.pg = pg; t.ax = x; t.ay = y; x += t.w + 8; if (t.h > rh) rh = t.h;
    });
    hs.push(y + rh);
    a.pg = hs.map(function (h) {
      var A = [canvas(S, h)], Fg = [null];
      for (i = 1; i < a.n; i++) { A.push(canvas(S >> i, h >> i)); Fg.push(a.fog ? canvas(S >> i, h >> i) : null); }
      return { A: A, F: Fg, q: A[0].getContext('2d') };
    });
    if (!grainPat) grainPat = g.createPattern(grainTile(), 'repeat');
    var tmp = canvas(S / 4 + 8, S / 4 + 8), tq = tmp.getContext('2d');
    a.t.forEach(function (t) { bake(a.pg[t.pg].q, t, tmp, tq); });
    a.pg.forEach(function (pg) {
      for (i = 1; i < a.n; i++) {
        var q = pg.A[i].getContext('2d'), src = pg.A[i - 1];
        q.drawImage(src, 0, 0, src.width, src.height, 0, 0, src.width / 2, src.height / 2);
        if (a.fog) { q = pg.F[i].getContext('2d'); q.drawImage(pg.A[i], 0, 0); q.globalCompositeOperation = 'source-in'; q.fillStyle = 'rgb(' + FOG + ')'; q.fillRect(0, 0, src.width, src.height); q.globalCompositeOperation = 'source-over'; }
      }
    });
    if (a.fog) a.t.forEach(function (t) { unfog(a, t); });
    a.t.forEach(function (t) { t.s = 0; });   // the paths have done their work
    tmp.width = tmp.height = 0;
  }
  // a thing's sprite into the current transform: need is how many canvas px a unit takes now, it picks the copy
  function stamp(t, need, fog, alpha) {
    var a = t.at, lv = need > t.R * .62 ? 0 : need > t.R * .31 ? 1 : need > t.R * .155 ? 2 : 3, pg = a.pg[t.pg];
    if (lv >= a.n) lv = a.n - 1;
    g.drawImage(pg.A[lv], t.ax >> lv, t.ay >> lv, t.w >> lv, t.h >> lv, t.wx, t.wy, t.ww, t.wh);
    if (fog > .03 && a.fog) { if (!lv) lv = 1; g.globalAlpha = alpha * fog; g.drawImage(pg.F[lv], t.ax >> lv, t.ay >> lv, t.w >> lv, t.h >> lv, t.wx, t.wy, t.ww, t.wh); g.globalAlpha = alpha; }
  }

  // a glow, drawn once per colour and stamped wherever a light is
  function sprite(col) {
    var s = canvas(64, 64), q = s.getContext('2d'), rgb = hex(col), gr;
    gr = q.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(' + rgb + ',1)'); gr.addColorStop(.25, 'rgba(' + rgb + ',.55)'); gr.addColorStop(.6, 'rgba(' + rgb + ',.14)'); gr.addColorStop(1, 'rgba(' + rgb + ',0)');
    q.fillStyle = gr; q.fillRect(0, 0, 64, 64); return s;
  }
  function shine(x, y, r, col, a) { var s = glow[col] || (glow[col] = sprite(col)); g.globalAlpha = a; g.drawImage(s, x - r, y - r, r * 2, r * 2); }

  // ------------------------------------------------------------------ the forest's stock: trees, bushes, beasts
  // points of a curve, for shapes that must come out the same whichever way they face
  function q2(a, x0, y0, cx, cy, x1, y1, n, skip) { for (var j = skip ? 1 : 0; j <= n; j++) { var f = j / n, g1 = (1 - f) * (1 - f), g2 = 2 * f * (1 - f), g3 = f * f; a.push(g1 * x0 + g2 * cx + g3 * x1, g1 * y0 + g2 * cy + g3 * y1); } }
  // snow on a tier of a fir: down both slopes from the tip, with a scalloped hem
  function cap(sn, x, ty, hw, dy, so, sl) {
    sn.moveTo(x, ty - .6);
    sn.quadraticCurveTo(x + hw * .3 * so, ty + dy * .5 * so, x + hw * (.6 * so + .4 * so * so), ty + dy * so);
    sn.quadraticCurveTo(x + hw * .34, ty + dy * so * .66, x + hw * .12, ty + dy * so * .92);
    sn.quadraticCurveTo(x, ty + dy * so * .6, x - hw * .14, ty + dy * sl * .9);
    sn.quadraticCurveTo(x - hw * .34, ty + dy * sl * .64, x - hw * (.6 * sl + .4 * sl * sl), ty + dy * sl);
    sn.quadraticCurveTo(x - hw * .3 * sl, ty + dy * .5 * sl, x, ty - .6); sn.closePath();
  }
  // a fir of paper skirts, the lowest laid first: each tier has a sawtooth hem and snow lying on it. Returns the tiers (for garlands)
  function fir(t, x, yb, w, ht, r, o2) {
    o2 = o2 || {}; var n = o2.n || (ht > 300 ? 6 : ht > 150 ? 5 : ht > 70 ? 4 : 3), tr = ht * .07, top = yb - ht, ca = o2.c || G1, cb = o2.c2 || G2, i, j, p, sn, tiers = [];
    p = P(); p.rect(x - w * .045, yb - tr - 3, w * .09, tr + 5); put(t, p, BARK);
    for (i = n - 1; i >= 0; i--) {
      var ty = top + (ht - tr) * Math.pow(i / n, 1.08) * .9, by = top + (ht - tr) * (i + 1) / n, hw = w / 2 * (.3 + .7 * (i + 1) / n), dy = by - ty, m = 4 + i;
      p = P(); p.moveTo(x, ty); p.quadraticCurveTo(x + hw * .3, ty + dy * .5, x + hw, by);
      for (j = 1; j <= m; j++) { p.lineTo(x + hw - 2 * hw * (j - .5) / m, by - dy * (.12 + r() * .08)); p.lineTo(x + hw - 2 * hw * j / m, by + (j < m ? dy * .05 * (r() - .4) : 0)); }
      p.quadraticCurveTo(x - hw * .3, ty + dy * .5, x, ty); p.closePath(); put(t, p, i % 2 ? cb : ca);
      tiers.push([ty, by, hw]);
      if (o2.bare) continue;
      sn = P(); cap(sn, x, ty, hw, dy, (o2.snow || .5) + r() * .2, (o2.snow || .5) + r() * .2); put(t, sn, SNOW);
    }
    return tiers;
  }
  // a spruce with heavy paws: boughs droop from the trunk, each under its own snow
  function spruce(t, x, yb, w, ht, r, o2) {
    o2 = o2 || {}; var n = o2.n || Math.max(4, Math.round(ht / 54)), top = yb - ht, ca = o2.c || GD, cb = o2.c2 || G1, i, j, s, p, sn, f;
    p = P(); p.rect(x - w * .035, top + ht * .2, w * .07, ht * .8 + 3); put(t, p, BARK);
    for (i = n - 1; i >= 0; i--) {
      var u = (i + 1) / n, y = top + ht * (.05 + .8 * i / n), L = w / 2 * (.2 + .8 * u) * (.9 + r() * .2), D = ht / n * (.8 + .5 * u), m = 3 + Math.round(u * 3);
      p = P(); sn = P();
      for (s = -1; s <= 1; s += 2) {
        var tx = x + s * L, ty = y + D, a = [], b = [], e = .78 + r() * .12, e1 = 1 - e;
        q2(a, x, y - D * .14, x + s * L * .55, y - D * .12, tx, ty, 7);
        for (j = 1; j <= m; j++) {   // the fringe of needles back to the trunk
          f = (j - .5) / m; a.push((1 - f) * (1 - f) * tx + 2 * f * (1 - f) * (x + s * L * .45) + f * f * x, (1 - f) * (1 - f) * ty + 2 * f * (1 - f) * (y + D * 1.18) + f * f * (y + D * .78) - D * (.2 + r() * .08));
          f = j / m; a.push((1 - f) * (1 - f) * tx + 2 * f * (1 - f) * (x + s * L * .45) + f * f * x, (1 - f) * (1 - f) * ty + 2 * f * (1 - f) * (y + D * 1.18) + f * f * (y + D * .78) + (j < m ? D * .06 * r() : 0));
        }
        poly(p, a);
        // snow along the top of the paw, not quite to its tip
        var ux = e1 * e1 * x + 2 * e * e1 * (x + s * L * .55) + e * e * tx, uy = e1 * e1 * (y - D * .14) + 2 * e * e1 * (y - D * .12) + e * e * ty;
        q2(b, x, y - D * .2, x + s * L * .55 * e, y - D * .2, ux, uy - 1, 6);
        q2(b, ux, uy - 1, x + s * L * .5 * e, y + D * .46 * e, x + s * L * .34 * e, y + D * .2 * e + D * .06, 4, 1);
        q2(b, x + s * L * .34 * e, y + D * .2 * e + D * .06, x + s * L * .14, y + D * .42, x, y + D * .14, 4, 1);
        poly(sn, b);
      }
      put(t, p, i % 2 ? cb : ca); put(t, sn, SNOW);
    }
    p = P(); poly(p, [x, top - ht * .03, x + w * .05, top + ht * .1, x - w * .05, top + ht * .1]); put(t, p, ca);
  }
  // a flat cloud of needles, as on a pine: bumps above, a ragged fringe below, snow on top
  function tuft(t, x, y, w, r, col) {
    var h = w * .42, p = P(), sn = P(), i, m = 5;
    p.moveTo(x - w, y); p.bezierCurveTo(x - w * 1.04, y - h * .9, x - w * .5, y - h * 1.15, x - w * .3, y - h * .8);
    p.bezierCurveTo(x - w * .2, y - h * 1.55, x + w * .35, y - h * 1.5, x + w * .42, y - h * .78);
    p.bezierCurveTo(x + w * .62, y - h * 1.1, x + w * 1.05, y - h * .8, x + w, y);
    for (i = 1; i <= m; i++) { p.lineTo(x + w - 2 * w * (i - .5) / m, y + h * (.24 + r() * .16)); p.lineTo(x + w - 2 * w * i / m, y - (i < m ? h * .05 : 0)); }
    p.closePath(); put(t, p, col);
    sn.moveTo(x - w * .93, y - h * .22); sn.bezierCurveTo(x - w * 1.0, y - h * .92, x - w * .5, y - h * 1.17, x - w * .3, y - h * .83);
    sn.bezierCurveTo(x - w * .2, y - h * 1.58, x + w * .35, y - h * 1.53, x + w * .42, y - h * .81);
    sn.bezierCurveTo(x + w * .62, y - h * 1.12, x + w * 1.0, y - h * .84, x + w * .93, y - h * .24);
    sn.quadraticCurveTo(x + w * .64, y - h * .62, x + w * .4, y - h * .32); sn.quadraticCurveTo(x + w * .1, y - h * .95, x - w * .22, y - h * .44); sn.quadraticCurveTo(x - w * .58, y - h * .78, x - w * .93, y - h * .22); sn.closePath();
    put(t, sn, SNOW);
  }
  // a pine: a tall bare trunk, warm where the bark is thin, and a crown of needle clouds high up
  function pine(t, x, yb, ht, r, lean) {
    var tw = 3.4 + ht * .011, hx = x + lean, top = yb - ht, p = P(), mk = P(), br = P(), i, u, a = [];
    function cx(u) { return x + lean * (.6 * u + .4 * u * u); }
    for (i = 0; i <= 10; i++) { u = i / 10 * .9; a.push(cx(u) - tw * (1 - .6 * u), yb + 3 - (ht + 3) * u); }
    for (i = 10; i >= 0; i--) { u = i / 10 * .9; a.push(cx(u) + tw * (1 - .6 * u), yb + 3 - (ht + 3) * u); }
    poly(p, a); put(t, p, ['#7d4d35', '#47302a']);
    for (i = 0; i < ht / 20; i++) { u = .04 + r() * .8; var bx = cx(u) + (r() - .5) * tw * (1 - .6 * u), by = yb - ht * u, l = 1.6 + r() * 2; mk.moveTo(bx - l, by); mk.quadraticCurveTo(bx, by - 1.5, bx + l, by); mk.quadraticCurveTo(bx, by + 1.5, bx - l, by); }
    put(t, mk, '#93654a', { sh: false, edge: false });
    var cw = 16 + ht * .075, cl = [[-.95, .62, .8], [.9, .5, .86], [-.3, 1.2, .62], [.42, 1.32, .55], [0, 0, 1]];
    cl.forEach(function (q) { var ax = hx + q[0] * cw * 1.15, ay = top + ht * .1 + q[1] * cw; br.moveTo(cx(.86 - q[1] * .1), top + ht * .14 + q[1] * cw * .9 + cw * .3); br.quadraticCurveTo((hx + ax) / 2, ay + cw * .5, ax, ay + cw * .05); });
    put(t, br, '#47302a', { w: 2.2 });
    cl.forEach(function (q) { tuft(t, hx + q[0] * cw * 1.15, top + ht * .1 + q[1] * cw, cw * q[2] * 1.25, r, q[1] > 1 ? GD : G1); });
  }
  // a birch: a white trunk with its black marks, branches that rise from it and then hang
  function birch(t, x, yb, ht, r, lean) {
    var tw = 3.2 + ht * .009, p = P(), mk = P(), br = P(), tg = P(), sn = P(), i, k, u, a = [];
    function cx(u) { return x + lean * (.5 * u + .5 * u * u) + Math.sin(u * 5 + x) * 2.2; }
    for (i = 0; i <= 12; i++) { u = i / 12 * .9; a.push(cx(u) - tw * (1 - u * .85), yb + 3 - (ht + 3) * u); }
    for (i = 12; i >= 0; i--) { u = i / 12 * .9; a.push(cx(u) + tw * (1 - u * .85), yb + 3 - (ht + 3) * u); }
    poly(p, a); put(t, p, ['#f1eee6', '#d9d7d0']);
    for (i = 0; i < ht / 12; i++) {
      u = .03 + r() * .8; var w2 = tw * (1 - u * .85), s = r() < .5 ? -1 : 1, bx = cx(u) + s * w2, by = yb - ht * u, l = w2 * (.7 + r() * .9);
      poly(mk, [bx, by - 1.3, bx - s * l, by + (r() - .5), bx, by + 1.3 + r()]);
    }
    put(t, mk, '#23242e', { sh: false, edge: false });
    for (i = 0; i < 9; i++) {
      u = .34 + i * .066; var s2 = i % 2 ? 1 : -1, L = ht * (.1 + r() * .07) * (1.25 - u * .6), x0 = cx(u), y0 = yb - ht * u, x1 = x0 + s2 * L, y1 = y0 - L * (.5 + r() * .3), mx = x0 + s2 * L * .4, my = y0 - L * .7;
      br.moveTo(x0, y0); br.quadraticCurveTo(mx, my, x1, y1);
      for (k = 0; k < 4; k++) {
        var f = .4 + k * .2, px = (1 - f) * (1 - f) * x0 + 2 * f * (1 - f) * mx + f * f * x1, py = (1 - f) * (1 - f) * y0 + 2 * f * (1 - f) * my + f * f * y1, dl = L * (.3 + r() * .3);
        tg.moveTo(px, py); tg.quadraticCurveTo(px + s2 * dl * .35, py + dl * .25, px + s2 * dl * .3 + (r() - .5) * 4, py + dl);
        if (r() < .3) oval(sn, px, py - 1.4, 3 + r() * 3, 1.3 + r(), (r() - .5) * .5);
      }
    }
    br.moveTo(cx(.88), yb - ht * .88); br.quadraticCurveTo(cx(.95) + 2, yb - ht * .95, cx(.9) + lean * .16, yb - ht * 1.04);
    put(t, br, '#bdb9b6', { w: 1.7, sh: false }); put(t, tg, '#8882a0', { w: 1, sh: false }); put(t, sn, SNOW, { sh: false });
  }
  // a bare bush under snow, red berries at the tips of its twigs
  function bush(t, x, yb, w, h, r, berry) {
    var tw = P(), sn = P(), be = P(), bh = P(), i, k, n = 8, bx, by;
    for (i = 0; i < n; i++) {
      var a = -1.571 + (i / (n - 1) - .5) * 2 + (r() - .5) * .2, L = h * (.7 + r() * .4), x1 = x + Math.cos(a) * L * w / h * .6, y1 = yb + Math.sin(a) * L, mx = x + (x1 - x) * .45 + (r() - .5) * 5, my = yb + (y1 - yb) * .6;
      tw.moveTo(x + (i - n / 2) * 1.1, yb + 2); tw.quadraticCurveTo(mx, my, x1, y1);
      tw.moveTo(mx, my); tw.lineTo(mx + (x1 - x) * .3 + (r() - .5) * 8, my - L * .3);
      if (berry && r() < .85) for (k = 0; k < 5; k++) { bx = x1 + (r() - .5) * 6; by = y1 + r() * 5 - 1; dot(be, bx, by, 1.9); dot(bh, bx - .6, by - .6, .7); }
      if (r() < .7) oval(sn, mx, my - 2.2, 4 + r() * 5, 1.8 + r(), a + 1.571);
    }
    put(t, tw, '#3a2924', { w: 1.5 }); put(t, be, '#c93527', { sh: false }); put(t, bh, '#f08a72', { sh: false, edge: false }); put(t, sn, SNOW, { sh: false });
    sn = P(); blob(sn, [-.55, .08, -.4, -.14, 0, -.2, .42, -.12, .55, .08], x, yb, w, 1); put(t, sn, SNOW);
  }
  // a snowdrift: a soft hump, lighter on its crest
  function mound(t, x, yb, w, h, r) {
    var p = P(), k = .2 + r() * .5; t.flat = 1;
    p.moveTo(x - w, yb + 4); p.bezierCurveTo(x - w * .55, yb - h * .2, x - w * k, yb - h, x + w * (k - .35), yb - h); p.bezierCurveTo(x + w * .45, yb - h, x + w * .7, yb - h * .15, x + w, yb + 4); p.closePath();
    put(t, p, ['#f6f8fc', '#d9e2ef']);
  }
  function stump(t, x, yb, w, h) {
    var p = P(), tp = P(), sn = P(), k = P();
    poly(p, [x - w / 2, yb + 2, x - w * .42, yb - h, x + w * .42, yb - h, x + w / 2, yb + 2]); put(t, p, '#4a3026');
    oval(tp, x, yb - h, w * .42, w * .13, 0); put(t, tp, '#c9a36a');
    k.moveTo(x + w * .2, yb - h); k.ellipse(x, yb - h, w * .2, w * .06, 0, 0, 6.2832); put(t, k, '#9a7748', { w: .7, sh: false });
    blob(sn, [-.46, -.1, -.3, -.5, .1, -.6, .45, -.3, .44, 0, 0, .12, -.44, .04], x, yb - h - w * .06, w, 1); put(t, sn, SNOW);
  }
  // the rowan by the road: a thin trunk, berries in clusters, snow on the forks. Returns where its two bullfinches sit
  function rowan(t, RX, yb) {
    var trunk = P(), rw = P(), tg = P(), rb = P(), rh = P(), rs = P(), y = yb - 190;
    trunk.moveTo(RX - 6, yb + 10); trunk.quadraticCurveTo(RX - 2, y + 40, RX + 8, y - 128);
    rw.moveTo(RX + 2, y - 60); rw.quadraticCurveTo(RX + 30, y - 118, RX + 58, y - 172);
    rw.moveTo(RX + 4, y - 88); rw.quadraticCurveTo(RX - 20, y - 126, RX - 46, y - 146);
    rw.moveTo(RX + 8, y - 128); rw.quadraticCurveTo(RX + 12, y - 168, RX + 4, y - 212);
    rw.moveTo(RX, y - 20); rw.quadraticCurveTo(RX - 26, y - 50, RX - 54, y - 62);
    rw.moveTo(RX + 1, y + 10); rw.quadraticCurveTo(RX + 26, y - 16, RX + 50, y - 26);
    tg.moveTo(RX + 40, y - 138); tg.lineTo(RX + 64, y - 146); tg.moveTo(RX - 24, y - 128); tg.lineTo(RX - 32, y - 104); tg.moveTo(RX + 10, y - 176); tg.lineTo(RX + 28, y - 196);
    tg.moveTo(RX - 34, y - 54); tg.lineTo(RX - 40, y - 78); tg.moveTo(RX + 30, y - 18); tg.lineTo(RX + 42, y - 44); tg.moveTo(RX + 18, y - 96); tg.lineTo(RX + 2, y - 112);
    [[RX + 58, y - 166], [RX - 46, y - 140], [RX + 4, y - 206], [RX + 64, y - 141], [RX - 32, y - 99], [RX + 28, y - 191], [RX - 54, y - 56], [RX - 40, y - 73], [RX + 50, y - 20], [RX + 42, y - 39]].forEach(function (b) {
      for (var k = 0; k < 8; k++) { var bx = b[0] + (k % 3) * 4.6 - 4.6, by = b[1] + Math.floor(k / 3) * 4.2 + (k % 2) * 1.2; dot(rb, bx, by, 2.9); dot(rh, bx - .9, by - .9, 1); } });
    [[RX + 30, y - 122, 10, -.9], [RX - 22, y - 128, 9, .6], [RX + 10, y - 172, 7, -1.2], [RX - 26, y - 49, 9, .5], [RX + 24, y - 12, 9, -.6]].forEach(function (s) { oval(rs, s[0], s[1] - 3, s[2], 3.2, s[3]); });
    put(t, trunk, '#3a2823', { w: 7.5 }); put(t, rw, '#3a2924', { w: 3.4 }); put(t, tg, '#3a2924', { w: 2 }); put(t, rb, '#c93527', { sh: false }); put(t, rh, '#f08a72', { sh: false, edge: false }); put(t, rs, SNOW, { sh: false });
    return [[RX + 44, y - 154, -1], [RX - 28, y - 139, 1]];
  }
  // a hare sitting up, ears high. m = -1 turns it to look left
  function hare(t, x, yb, s, m) {
    var e = P(), b = P(), e2 = P(), w = P(), d = P();
    function X(v) { return x + v * s * m; } function Y(v) { return yb + v * s; }
    blob(e, [5, -33, 0, -48, 2, -58, 8, -50, 10, -34], x, yb, s, m); put(t, e, '#a59687');
    oval(b, X(-5), Y(-12), 13 * s, 12 * s, 0); oval(b, X(5), Y(-18), 9 * s, 12.5 * s, .25 * m); oval(b, X(11), Y(-31), 7.8 * s, 6.5 * s, -.2 * m);
    fig(b, [7, -10, 12.5, -10, 13.5, 0, 7.5, 0], x, yb, s, m); fig(b, [-15, -4, 2, -4, 5, 0, -15, 0], x, yb, s, m); put(t, b, '#c4b7a6');
    blob(e2, [10, -34, 7, -50, 11, -60, 17, -50, 15, -35], x, yb, s, m); put(t, e2, '#c4b7a6');
    oval(w, X(-18), Y(-9), 4.8 * s, 4.8 * s, 0); oval(w, X(9.5), Y(-16), 3.4 * s, 6.5 * s, .2 * m); put(t, w, '#f4f2ec', { sh: false, edge: false });
    dot(d, X(13.5), Y(-32.5), 1.15 * s); dot(d, X(18.4), Y(-30), .8 * s); put(t, d, '#26262f', { sh: false, edge: false });
  }
  // a fox trotting, nose to a trail
  function fox(t, x, yb, s, m) {
    var tl = P(), b = P(), lg = P(), l2 = P(), w = P(), d = P(), FX = '#c8572c';
    function X(v) { return x + v * s * m; } function Y(v) { return yb + v * s; }
    fig(lg, [-16, -12, -12, -12, -16, 0, -19.5, 0], x, yb, s, m); fig(lg, [9, -11, 12.5, -11, 9.5, 0, 6.5, 0], x, yb, s, m); put(t, lg, '#33262a');
    blob(tl, [-14, -19, -30, -25, -46, -18, -48, -9, -36, -6, -18, -11], x, yb, s, m); put(t, tl, FX);
    oval(b, X(-2), Y(-16), 16.5 * s, 7.6 * s, .06 * m); fig(b, [8, -23, 20, -19, 22, -9, 8, -9], x, yb, s, m);
    fig(b, [16, -21, 25, -22, 36, -10.5, 27, -7, 18, -9], x, yb, s, m); fig(b, [18, -21, 20.5, -30, 24, -21], x, yb, s, m); fig(b, [22.5, -20, 26, -28, 28, -19], x, yb, s, m); put(t, b, FX);
    fig(l2, [-11, -11, -7.5, -11, -6.5, 0, -10, 0], x, yb, s, m); fig(l2, [14, -10, 17.5, -10, 18.5, 0, 15, 0], x, yb, s, m); put(t, l2, '#3a2a2c');
    blob(w, [-40, -20, -47, -16, -48, -9, -41, -8], x, yb, s, m); fig(w, [27, -8.4, 35, -10.6, 30, -6.6], x, yb, s, m); oval(w, X(14), Y(-12), 4.5 * s, 3.4 * s, 0); put(t, w, '#f4f2ec', { sh: false, edge: false });
    dot(d, X(27.5), Y(-15), s); dot(d, X(35.6), Y(-10.4), 1.1 * s); fig(d, [19.6, -27, 20.5, -30, 21.6, -27], x, yb, s, m); fig(d, [25.2, -25.4, 26, -28, 27, -25], x, yb, s, m); put(t, d, '#26262f', { sh: false, edge: false });
  }
  // an owl on a branch: y is the branch under its feet
  function owl(t, x, y, s) {
    var b = P(), w = P(), bl = P(), f = P(), d = P(), k = P(), gl = P(), i;
    oval(b, x, y - 13 * s, 9.4 * s, 12.6 * s, 0); poly(b, [x - 8.6 * s, y - 20 * s, x - 7.4 * s, y - 31 * s, x - 1.5 * s, y - 24.5 * s]); poly(b, [x + 8.6 * s, y - 20 * s, x + 7.4 * s, y - 31 * s, x + 1.5 * s, y - 24.5 * s]); put(t, b, '#6f5a4c');
    oval(bl, x, y - 9.5 * s, 6.2 * s, 8.4 * s, 0); put(t, bl, '#b7a48c', { sh: false, edge: false });
    for (i = 0; i < 6; i++) { var fx = x + ((i % 3) - 1) * 3.4 * s + (i > 2 ? 1.7 * s : 0), fy = y - (12 - (i > 2 ? 4.4 : 0)) * s; k.moveTo(fx - 1.3 * s, fy); k.lineTo(fx, fy + 1.6 * s); k.lineTo(fx + 1.3 * s, fy); }
    put(t, k, '#6f5a4c', { w: .7 * s, sh: false });
    oval(w, x - 8 * s, y - 11.5 * s, 3.2 * s, 9 * s, .12); oval(w, x + 8 * s, y - 11.5 * s, 3.2 * s, 9 * s, -.12); put(t, w, '#57463c');
    dot(f, x - 4.1 * s, y - 20.5 * s, 4.5 * s); dot(f, x + 4.1 * s, y - 20.5 * s, 4.5 * s); put(t, f, '#efe6d2');
    dot(d, x - 3.7 * s, y - 20.3 * s, 2.2 * s); dot(d, x + 3.7 * s, y - 20.3 * s, 2.2 * s); put(t, d, '#1c1c24', { sh: false, edge: false });
    dot(gl, x - 4.4 * s, y - 21.2 * s, .75 * s); dot(gl, x + 3 * s, y - 21.2 * s, .75 * s); put(t, gl, '#ffffff', { sh: false, edge: false });
    k = P(); diamond(k, x, y - 16.4 * s, 1.5 * s, 2.3 * s); put(t, k, GOLD, { sh: false });
  }
  // a deer standing, head up: its body into b, the antlers (strokes) into an
  function deer(b, an, x, yb, s, m) {
    function X(v) { return x + v * s * m; } function Y(v) { return yb + v * s; }
    oval(b, X(0), Y(-31), 17 * s, 8.6 * s, -.05 * m);
    fig(b, [8, -37, 16.5, -35, 22.5, -53, 16, -56], x, yb, s, m);
    blob(b, [13.5, -57, 21, -62, 32, -55.5, 31, -52, 21, -50.5], x, yb, s, m);
    fig(b, [14.5, -58, 11, -65, 17.5, -60.5], x, yb, s, m);
    fig(b, [10.5, -27, 14.5, -27, 13.4, 0, 10.8, 0], x, yb, s, m); fig(b, [4.5, -25, 8, -25, 6.4, 0, 3.8, 0], x, yb, s, m);
    fig(b, [-14.5, -28, -9, -28, -11.4, -13, -9.6, 0, -12.4, 0, -15.6, -13], x, yb, s, m); fig(b, [-9, -26, -5, -26, -6.2, 0, -8.8, 0], x, yb, s, m);
    fig(b, [-16, -36, -20.5, -33, -17, -30], x, yb, s, m);
    [0, 3.4].forEach(function (o3) {
      an.moveTo(X(18 + o3), Y(-60)); an.quadraticCurveTo(X(15 + o3), Y(-70), X(18.5 + o3), Y(-79));
      an.moveTo(X(16.6 + o3), Y(-66)); an.lineTo(X(21.5 + o3), Y(-70)); an.moveTo(X(16.4 + o3), Y(-72)); an.lineTo(X(12 + o3), Y(-77));
    });
  }

  // ------------------------------------------------------------------ the village's and the town's stock
  // a lump of snow lying on something w wide
  function lump(p, x, y, w, h) {
    p.moveTo(x - w / 2, y + h * .2); p.bezierCurveTo(x - w * .52, y - h * .7, x - w * .2, y - h, x, y - h); p.bezierCurveTo(x + w * .25, y - h, x + w * .52, y - h * .6, x + w / 2, y + h * .2);
    p.quadraticCurveTo(x, y + h * .55, x - w / 2, y + h * .2); p.closePath();
  }
  // a log house, gable to the street: a carved white window frame with painted shutters, a lit window with curtains,
  // lace under the snow of the roof, icicles, a chimney. Returns the top of its chimney, for the smoke
  function izba(t, x, yb, w, ht, col, r, sc) {
    var body = P(), gab = P(), logs = P(), ends = P(), snow = P(), brg = P(), frame = P(), shut = P(), dm = P(), lit = P(), cu = P(), mul = P(), ch = P(), ice = P(), dr = P();
    var rh = w * .42, y0 = yb - ht, wy = yb - ht * .76, ww = w * .28, wh = ht * .48, i, u, e = w * .62, tk = w * .075;
    body.rect(x - w / 2, y0, w, ht + 4); put(t, body, col);
    for (i = 1; i < ht / 6.5; i++) { logs.moveTo(x - w / 2, yb - i * 6.5); logs.lineTo(x + w / 2, yb - i * 6.5); } put(t, logs, mix(col, -.3), { w: .8, sh: false });
    for (i = 0; i < ht / 6.5 - .5; i++) { dot(ends, x - w / 2 - .5, yb - i * 6.5 - 3.2, 3.1); dot(ends, x + w / 2 + .5, yb - i * 6.5 - 3.2, 3.1); } put(t, ends, mix(col, .16));
    poly(gab, [x - w / 2 - 1, y0 + .5, x, y0 - rh, x + w / 2 + 1, y0 + .5]); put(t, gab, mix(col, .08));
    logs = P(); for (i = -3; i <= 3; i++) if (i) { logs.moveTo(x + i * w * .11, y0); logs.lineTo(x + i * w * .11, y0 - rh * (1 - Math.abs(i) * .22) + 2); } put(t, logs, mix(col, -.25), { w: .7, sh: false });
    ch.rect(x + w * .17, y0 - rh, w * .11, rh * .6); put(t, ch, '#7a4034');
    for (i = 0; i <= 8; i++) { u = i / 8; var bx = x - e + (e - 2) * u, by = y0 + tk * 1.5 - (rh + tk * 1.2) * u; dot(brg, bx, by + 1, 2.6); dot(brg, 2 * x - bx, by + 1, 2.6); } put(t, brg, CREAM);
    for (i = 1; i < 7; i++) { u = i / 7; [-1, 1].forEach(function (sd) { var ix = x + sd * (e - tk * 1.1) * (1 - u), iy = y0 + tk * 1.5 - (rh + tk * .6) * u, il = 2.5 + r() * 4.5; poly(ice, [ix - 1.1, iy, ix + 1.1, iy, ix, iy + il]); }); }
    put(t, ice, '#dfeaf6', { sh: false });
    snow.moveTo(x - e, y0 + tk * .9); snow.lineTo(x, y0 - rh - tk * 1.1); snow.lineTo(x + e, y0 + tk * .9);
    snow.quadraticCurveTo(x + e - tk * .6, y0 + tk * 2.1, x + e - tk * 1.1, y0 + tk * 1.5); snow.lineTo(x, y0 - rh + tk * .9); snow.lineTo(x - e + tk * 1.1, y0 + tk * 1.5);
    snow.quadraticCurveTo(x - e + tk * .6, y0 + tk * 2.1, x - e, y0 + tk * .9); snow.closePath();
    lump(snow, x + w * .225, y0 - rh + 1, w * .15, w * .06); put(t, snow, SNOW);
    shut.rect(x - ww / 2 - w * .05 - ww * .46, wy, ww * .44, wh); shut.rect(x + ww / 2 + w * .05 + ww * .02, wy, ww * .44, wh); put(t, shut, sc || '#3e64a8');
    diamond(dm, x - ww / 2 - w * .05 - ww * .24, wy + wh / 2, ww * .1, wh * .17); diamond(dm, x + ww / 2 + w * .05 + ww * .24, wy + wh / 2, ww * .1, wh * .17); put(t, dm, CREAM, { sh: false, edge: false });
    frame.rect(x - ww / 2 - w * .05, wy - w * .035, ww + w * .1, wh + w * .08);
    poly(frame, [x - ww / 2 - w * .075, wy - w * .03, x, wy - w * .15, x + ww / 2 + w * .075, wy - w * .03]);
    for (i = 0; i < 4; i++) dot(frame, x - ww / 2 + ww * (i + .5) / 4, wy + wh + w * .05, ww / 8 + .6);
    dot(frame, x, y0 - rh * .42, w * .085); put(t, frame, CREAM);
    lit.rect(x - ww / 2, wy, ww, wh); dot(lit, x, y0 - rh * .42, w * .058); put(t, lit, LIT, { raw: true });
    poly(cu, [x - ww / 2, wy, x - ww * .08, wy, x - ww / 2, wy + wh * .62]); poly(cu, [x + ww / 2, wy, x + ww * .08, wy, x + ww / 2, wy + wh * .62]); put(t, cu, '#fff0c4', { raw: true });
    mul.moveTo(x, wy); mul.lineTo(x, wy + wh); mul.moveTo(x - ww / 2, wy + wh * .4); mul.lineTo(x + ww / 2, wy + wh * .4); put(t, mul, CREAM, { w: 1.1, sh: false });
    lump(dr, x, yb + 1, w * 1.25, 5); put(t, dr, SNOW);
    t.sheet.lights.push([x, wy + wh / 2, w * .5, '#ffc861'], [x, y0 - rh * .42, w * .25, '#ffc861']);
    return [x + w * .225, y0 - rh * 1.02];
  }
  // a picket fence along a line of ground: rails, pickets a little uneven, snow on their points, now and then a post
  function fence(t, x0, x1, yf, r, col) {
    var pk = P(), rail = P(), sn = P(), x, i = 0, c2 = col || '#5d4a3c';
    rail.moveTo(x0 - 2, yf(x0) - 8); for (x = x0; x <= x1 + 2; x += 12) rail.lineTo(x, yf(x) - 8);
    rail.moveTo(x0 - 2, yf(x0) - 17); for (x = x0; x <= x1 + 2; x += 12) rail.lineTo(x, yf(x) - 17);
    put(t, rail, mix(c2, -.25), { w: 2.2 });
    for (x = x0; x <= x1; x += 6.4, i++) {
      var post = i % 9 === 0, h = post ? 30 : 21 + r() * 4, y = yf(x) + 2, tl = post ? 0 : (r() - .5) * 1.4, hw = post ? 2.8 : 2.1;
      poly(pk, [x - hw + tl, y - h + 3, x + tl, y - h, x + hw + tl, y - h + 3, x + hw, y, x - hw, y]);
      if (post || r() < .7) poly(sn, [x - hw - .5 + tl, y - h + 3, x - hw * .5 + tl, y - h - .6, x + tl, y - h - 2, x + hw * .5 + tl, y - h - .6, x + hw + .5 + tl, y - h + 3, x + tl, y - h + 1.6]);
    }
    put(t, pk, c2); put(t, sn, SNOW, { sh: false });
  }
  // a village well with a crane: a log box under snow, a post, a long lever with a bucket on its rope
  function well(t, x, yb) {
    var box = P(), ln = P(), en = P(), post = P(), lev = P(), cw = P(), rope = P(), bk = P(), sn = P(), sl = P(), i;
    post.moveTo(x + 24, yb + 3); post.lineTo(x + 24.5, yb - 70); put(t, post, '#3f2a22', { w: 4 });
    lev.moveTo(x + 60, yb - 34); lev.lineTo(x - 8, yb - 102); put(t, lev, '#4d342a', { w: 2.6 });
    sl.moveTo(x + 48, yb - 48); sl.lineTo(x - 2, yb - 98); put(t, sl, SNOW, { w: 1.3, sh: false });
    poly(cw, [x + 53, yb - 38, x + 62, yb - 47, x + 67, yb - 42, x + 58, yb - 33]); put(t, cw, '#3f2a22');
    rope.moveTo(x - 8, yb - 102); rope.lineTo(x - 8, yb - 44); put(t, rope, '#bfb6a8', { w: .8, sh: false });
    poly(bk, [x - 12.5, yb - 44, x - 3.5, yb - 44, x - 4.6, yb - 34, x - 11.4, yb - 34]); put(t, bk, '#8794ad');
    box.rect(x - 15, yb - 17, 30, 20); put(t, box, '#5a3a2c');
    for (i = 1; i < 3; i++) { ln.moveTo(x - 15, yb - i * 6); ln.lineTo(x + 15, yb - i * 6); } put(t, ln, '#3c2419', { w: .8, sh: false });
    for (i = 0; i < 3; i++) { dot(en, x - 15.5, yb - i * 6 - 3, 3); dot(en, x + 15.5, yb - i * 6 - 3, 3); } put(t, en, '#74503c');
    lump(sn, x, yb - 17, 36, 5); lump(sn, x + 24.5, yb - 70, 7, 3); put(t, sn, SNOW);
  }
  // a snowman: three balls, a bucket for a hat, a carrot, twig arms, a red scarf
  function snowman(t, x, yb, s) {
    var hat = P(), d = P(), n = P(), arm = P(), sc = P();
    arm.moveTo(x - 8 * s, yb - 27 * s); arm.lineTo(x - 21 * s, yb - 36 * s); arm.moveTo(x - 17 * s, yb - 33 * s); arm.lineTo(x - 19 * s, yb - 39 * s);
    arm.moveTo(x + 8 * s, yb - 27 * s); arm.lineTo(x + 21 * s, yb - 34 * s); arm.moveTo(x + 17 * s, yb - 32 * s); arm.lineTo(x + 21 * s, yb - 29 * s); put(t, arm, '#3a2924', { w: 1.3 * s });
    [[-11, 12.5], [-27, 9.4], [-40.5, 6.8]].forEach(function (q) { var p = P(); dot(p, x, yb + q[0] * s, q[1] * s); put(t, p, ['#fbfcfe', '#d3deee']); });
    blob(sc, [-7, -36, 0, -33.6, 7, -36, 7.6, -32.6, 0, -30, -7.6, -32.6], x, yb, s, 1); fig(sc, [3, -33, 7, -33, 8.6, -21, 4.6, -21], x, yb, s, 1); put(t, sc, RED);
    fig(hat, [-5.8, -46, 5.8, -46, 4.4, -55.5, -4.4, -55.5], x, yb, s, 1); fig(hat, [-7, -45, 7, -45, 7, -46.8, -7, -46.8], x, yb, s, 1); put(t, hat, '#63728f');
    dot(d, x - 2.5 * s, yb - 42.6 * s, s); dot(d, x + 2.5 * s, yb - 42.6 * s, s); dot(d, x, yb - 28.5 * s, s); dot(d, x, yb - 23.6 * s, s); dot(d, x, yb - 13 * s, 1.1 * s); put(t, d, '#26262f', { sh: false, edge: false });
    fig(n, [.5, -40.8, 9, -39.2, .5, -37.8], x, yb, s, 1); put(t, n, '#e8812c', { sh: false });
  }
  // a wooden sledge
  function sled(t, x, yb, s, m) {
    var rn = P(), sl = P();
    function X(v) { return x + v * s * m; } function Y(v) { return yb + v * s; }
    rn.moveTo(X(-13), Y(0)); rn.lineTo(X(9), Y(0)); rn.quadraticCurveTo(X(15.5), Y(0), X(15), Y(-7));
    rn.moveTo(X(-9), Y(0)); rn.lineTo(X(-9), Y(-6)); rn.moveTo(X(5), Y(0)); rn.lineTo(X(5), Y(-6)); put(t, rn, '#8a5a34', { w: 1.5 * s });
    fig(sl, [-13.5, -8.4, 10, -8.4, 10, -5.8, -13.5, -5.8], x, yb, s, m); put(t, sl, RED);
  }
  // a woodpile: log ends in rows, snow on top
  function woodpile(t, x, yb, cols, rows) {
    var lg = P(), rg = P(), sn = P(), i, j, R = 3.3;
    for (j = 0; j < rows; j++) for (i = 0; i < cols - (j % 2); i++) { var lx = x + (i - (cols - 1 - (j % 2)) / 2) * R * 2.05, ly = yb - R - j * R * 1.78; dot(lg, lx, ly, R); dot(rg, lx, ly, R * .42); }
    put(t, lg, '#c59a62'); put(t, rg, '#8f6a3c', { sh: false, edge: false });
    lump(sn, x, yb - rows * R * 1.78 - 1, cols * R * 2.05 + 4, 5); put(t, sn, SNOW);
  }
  // a haystack under snow, its pole sticking out
  function haystack(t, x, yb, w, h, r) {
    var p = P(), st = P(), sn = P(), pole = P(), i;
    pole.moveTo(x + 2, yb - h * .8); pole.lineTo(x + 5, yb - h * 1.28); put(t, pole, '#3f2a22', { w: 1.6 });
    p.moveTo(x - w / 2, yb + 3); p.bezierCurveTo(x - w * .52, yb - h * .6, x - w * .3, yb - h, x, yb - h); p.bezierCurveTo(x + w * .3, yb - h, x + w * .52, yb - h * .6, x + w / 2, yb + 3); p.closePath(); put(t, p, ['#b89a58', '#8f7745']);
    for (i = 0; i < 16; i++) { var sx = x + (r() - .5) * w * .8, sy = yb - r() * h * .55; st.moveTo(sx, sy); st.lineTo(sx + (r() - .5) * 3, sy + 5 + r() * 4); } put(t, st, '#7c6538', { w: .8, sh: false });
    sn.moveTo(x - w * .41, yb - h * .6); sn.bezierCurveTo(x - w * .3, yb - h * 1.03, x - w * .1, yb - h * 1.04, x, yb - h * 1.03); sn.bezierCurveTo(x + w * .14, yb - h * 1.04, x + w * .32, yb - h, x + w * .41, yb - h * .58);
    sn.quadraticCurveTo(x + w * .22, yb - h * .78, x + w * .1, yb - h * .62); sn.quadraticCurveTo(x - w * .06, yb - h * .86, x - w * .2, yb - h * .66); sn.quadraticCurveTo(x - w * .3, yb - h * .8, x - w * .41, yb - h * .6); sn.closePath(); put(t, sn, SNOW);
  }
  // a starling house on a pole
  function birdhouse(t, x, yb, ht) {
    var pole = P(), box = P(), rf = P(), d = P(), sn = P(), y = yb - ht;
    pole.moveTo(x, yb + 2); pole.lineTo(x + 1.5, y + 10); put(t, pole, '#4d3a30', { w: 1.8 });
    box.rect(x - 3.5, y, 10, 12); put(t, box, '#8a6a4a'); poly(rf, [x - 5.5, y + 1, x + 1.5, y - 5.5, x + 8.5, y + 1]); put(t, rf, '#5d4435');
    dot(d, x + 1.5, y + 5, 1.9); put(t, d, '#26262f', { sh: false, edge: false }); lump(sn, x + 1.5, y - 2.4, 13, 3.6); put(t, sn, SNOW);
  }

  // a town house: its gable pointed (0), stepped (1), a bell (2) or a flat cornice with an attic (3); floors of windows, some lit;
  // at the street a shop (a lit window with things in it under a striped awning) or a door under a fanlight
  function townhouse(t, x, yb, w, ht, col, style, r, o2) {
    o2 = o2 || {}; var body = P(), trim = P(), fr = P(), lit = P(), dark = P(), mul = P(), sn = P(), door = P(), gh = style === 3 ? 12 : w * .55, x0 = x - w / 2, y0 = yb - ht, i, j, k;
    var S = 4, st = w / (2 * S), sh = gh / S;
    body.moveTo(x0, yb + 4); body.lineTo(x0, y0);
    if (style === 1) { for (k = 0; k < S; k++) { body.lineTo(x0 + k * st, y0 - (k + 1) * sh); body.lineTo(x0 + (k + 1) * st, y0 - (k + 1) * sh); } for (k = S - 1; k >= 0; k--) { body.lineTo(x + (S - k) * st, y0 - (k + 1) * sh); body.lineTo(x + (S - k) * st, y0 - k * sh); } }
    else if (style === 2) { body.bezierCurveTo(x0 + w * .03, y0 - gh * .52, x - w * .3, y0 - gh * .42, x - w * .17, y0 - gh * .84); body.quadraticCurveTo(x, y0 - gh * 1.18, x + w * .17, y0 - gh * .84); body.bezierCurveTo(x + w * .3, y0 - gh * .42, x0 + w * .97, y0 - gh * .52, x0 + w, y0); }
    else if (style === 3) { body.lineTo(x0 - 2.5, y0); body.lineTo(x0 - 2.5, y0 - 5); body.lineTo(x0 + w * .3, y0 - 5); body.lineTo(x0 + w * .3, y0 - gh - 6); body.lineTo(x0 + w * .7, y0 - gh - 6); body.lineTo(x0 + w * .7, y0 - 5); body.lineTo(x0 + w + 2.5, y0 - 5); body.lineTo(x0 + w + 2.5, y0); }
    else { body.lineTo(x, y0 - gh); body.lineTo(x0 + w, y0); }
    body.lineTo(x0 + w, yb + 4); body.closePath(); put(t, body, col);
    var cols = w > 84 ? 4 : w > 60 ? 3 : 2, shop = 44, fh = 33, rows = Math.max(1, Math.floor((ht - shop - 6) / fh)), cw = (w - 8) / cols, wwd = cw * .5, wht = fh * .56;
    for (i = 0; i <= rows; i++) trim.rect(x0, yb - shop - i * fh - 1, w, 1.8);
    put(t, trim, mix(col, .2), { sh: false, edge: false });
    for (i = 0; i < rows; i++) for (j = 0; j < cols; j++) {
      var wx = x0 + 4 + cw * (j + .5) - wwd / 2, wy = yb - shop - (i + 1) * fh + (fh - wht) * .55;
      fr.rect(wx - 1.5, wy - 1.5, wwd + 3, wht + 3); (r() < (o2.lit || .5) ? lit : dark).rect(wx, wy, wwd, wht);
      mul.moveTo(wx + wwd / 2, wy); mul.lineTo(wx + wwd / 2, wy + wht); mul.moveTo(wx, wy + wht * .36); mul.lineTo(wx + wwd, wy + wht * .36);
      lump(sn, wx + wwd / 2, wy + wht + 2.4, wwd + 5, 2.2);
    }
    // the attic window
    if (style === 3) { fr.rect(x - 5.5, y0 - gh - 1.5, 11, 11); lit.rect(x - 4, y0 - gh, 8, 8); } else { dot(fr, x, y0 - gh * .42, w * .085 + 1.4); dot(lit, x, y0 - gh * .42, w * .085); }
    var disp = P(), aw = P(), aw2 = P(), sg = P(), sgn = P();
    if (o2.shop) {
      var sw = w * .52, sx = x0 + w * .09, sy = yb - 33, n = 5, a0 = sx - 3, aww = (sw + 6) / n;
      fr.rect(sx - 1.6, sy - 1.6, sw + 3.2, 25.2); lit.rect(sx, sy, sw, 22);
      poly(disp, [sx + sw * .22 - 5, sy + 22, sx + sw * .22, sy + 5, sx + sw * .22 + 5, sy + 22]); disp.rect(sx + sw * .5, sy + 14, 6, 8); disp.rect(sx + sw * .7, sy + 10, 7, 12); dot(disp, sx + sw * .6, sy + 6, 2.2);
      door.rect(x0 + w * .7, yb - 30, w * .19, 34); lit.rect(x0 + w * .7, yb - 37, w * .19, 5);
      for (i = 0; i < n; i++) { var tg = i % 2 ? aw2 : aw, ax = a0 + i * aww; poly(tg, [ax + 1.5, sy - 12, ax + aww + 1.5, sy - 12, ax + aww, sy - 4, ax, sy - 4]); dot(tg, ax + aww / 2, sy - 4, aww / 2); }
      lump(sn, sx + sw / 2 + 1.5, sy - 12, sw + 8, 3.4);
      sg.moveTo(x0 + w, yb - 54); sg.lineTo(x0 + w + 10, yb - 54); sg.moveTo(x0 + w + 7, yb - 54); sg.lineTo(x0 + w + 7, yb - 50);
      dot(sgn, x0 + w + 7, yb - 45.4, 4.6); hole(sgn, x0 + w + 5.3, yb - 45.6, 1.3); hole(sgn, x0 + w + 8.7, yb - 45.6, 1.3);
      t.sheet.lights.push([sx + sw / 2, yb - 20, w * .6, '#ffc861']);
    } else {
      door.rect(x - w * .11, yb - 28, w * .22, 32); lit.moveTo(x + w * .11, yb - 30); lit.arc(x, yb - 30, w * .11, 0, Math.PI, true); lit.closePath();
      [-1, 1].forEach(function (sd) { var gx = x + sd * w * .32 - wwd / 2; fr.rect(gx - 1.5, yb - 33.5, wwd + 3, 21); (r() < .5 ? lit : dark).rect(gx, yb - 32, wwd, 18); lump(sn, gx + wwd / 2, yb - 11.6, wwd + 5, 2.2); });
    }
    put(t, fr, '#e9e4d6'); put(t, dark, NIGHT, { sh: false, edge: false }); put(t, lit, LIT, { raw: true });
    put(t, mul, '#e9e4d6', { w: 1, sh: false }); put(t, disp, '#7c3f2a', { sh: false, edge: false }); put(t, door, '#33262a');
    put(t, aw, RED); put(t, aw2, CREAM, { sh: false }); put(t, sg, '#141a2e', { w: 1.1, sh: false }); put(t, sgn, GOLD);
    // snow on the gable
    if (style === 1) { for (k = 0; k < S; k++) { lump(sn, x0 + (k + .5) * st, y0 - (k + 1) * sh, st + 3, 3.4); if (k < S - 1) lump(sn, x + (S - k - .5) * st, y0 - (k + 1) * sh, st + 3, 3.4); } }
    else if (style === 2) { lump(sn, x, y0 - gh * 1.0, w * .36, 4.6); lump(sn, x0 + w * .1, y0 - gh * .18, w * .2, 3); lump(sn, x0 + w * .9, y0 - gh * .18, w * .2, 3); }
    else if (style === 3) { lump(sn, x, y0 - gh - 6, w * .44, 4); lump(sn, x0 + w * .13, y0 - 5, w * .32, 3.4); lump(sn, x0 + w * .87, y0 - 5, w * .32, 3.4); }
    else poly(sn, [x0 - 3, y0 + 2, x, y0 - gh - 4, x0 + w + 3, y0 + 2, x0 + w - 4, y0 + 3, x, y0 - gh + 4, x0 + 4, y0 + 3]);
    put(t, sn, SNOW);
    // a string of bulbs under the top floor
    if (o2.gar) for (k = 0; k < 4; k++) { var gb = P(); for (i = k; i < w / 7 - 1; i += 4) dot(gb, x0 + 5 + i * 7, yb - shop - rows * fh + 3.4 + (i % 2) * 1.4, 1.5); put(t, gb, BULBS[k], { raw: true }); }
  }
  // the clock tower: five to midnight on its lit face, a belfry, a steep roof under snow with a gold star
  function clocktower(t, x, yb, w, ht) {
    var body = P(), q = P(), fr = P(), face = P(), hand = P(), tick = P(), roof = P(), sn = P(), lv = P(), sp = P(), st = P(), x0 = x - w / 2, y0 = yb - ht, i, cy = y0 + w * .78, R = w * .34;
    body.rect(x0, y0, w, ht + 4); body.rect(x0 - 3, y0 - 4, w + 6, 6); body.rect(x0 - 2, y0 + w * 1.56, w + 4, 3); put(t, body, '#394066');
    for (i = 0; i < ht / 14; i++) { q.rect(x0, yb - i * 14 - 8, i % 2 ? 6 : 4, 6); q.rect(x0 + w - (i % 2 ? 6 : 4), yb - i * 14 - 8, i % 2 ? 6 : 4, 6); } put(t, q, '#4a5282', { sh: false, edge: false });
    for (i = 0; i < 2; i++) { var lx = x - w * .28 + i * w * .34; lv.moveTo(lx, y0 + w * 2.6); lv.lineTo(lx, y0 + w * 2.05); lv.arc(lx + w * .11, y0 + w * 2.05, w * .11, Math.PI, 0); lv.lineTo(lx + w * .22, y0 + w * 2.6); lv.closePath(); } put(t, lv, NIGHT, { sh: false });
    dot(fr, x, cy, R + 2.6); put(t, fr, '#d9c9a0'); dot(face, x, cy, R); put(t, face, '#fff1c9', { raw: true });
    for (i = 0; i < 12; i++) { var a = i * Math.PI / 6; tick.moveTo(x + Math.sin(a) * R * .78, cy - Math.cos(a) * R * .78); tick.lineTo(x + Math.sin(a) * R * .93, cy - Math.cos(a) * R * .93); } put(t, tick, '#5a4630', { w: 1, sh: false });
    hand.moveTo(x, cy); hand.lineTo(x - .5 * R * .78, cy - .866 * R * .78); put(t, hand, '#2a2233', { w: 1.3, sh: false });
    hand = P(); hand.moveTo(x, cy); hand.lineTo(x - .04 * R * .5, cy - R * .5); put(t, hand, '#2a2233', { w: 2, sh: false });
    sp.moveTo(x, y0 - w * 1.5); sp.lineTo(x, y0 - w * 1.5 - 13); put(t, sp, '#27304f', { w: 1.4 });
    poly(roof, [x0 - 4, y0 - 4, x, y0 - w * 1.5, x0 + w + 4, y0 - 4]); put(t, roof, '#27304f');
    poly(sn, [x0 - 5, y0 - 3, x, y0 - w * 1.5 - 3, x0 + w + 5, y0 - 3, x0 + w - 3, y0 - 5, x, y0 - w * 1.5 + 7, x0 + 3, y0 - 5]); put(t, sn, SNOW);
    star(st, x, y0 - w * 1.5 - 17, 6.5, 5, .45); put(t, st, GOLD);
    t.sheet.lights.push([x, cy, R * 2.6, '#ffe3a0']);
  }
  // the church: a white tower with a belfry, a gold onion dome under snow
  function church(t, x, yb) {
    var nave = P(), tower = P(), op = P(), gold = P(), nd = P(), sn = P(), lit = P(), i, y = yb - 300;
    nave.rect(x - 46, yb - 92, 92, 96); poly(nave, [x - 50, yb - 90, x, yb - 124, x + 50, yb - 90]); put(t, nave, '#d8cfbd');
    lit.moveTo(x - 24, yb - 40); lit.lineTo(x - 24, yb - 62); lit.arc(x - 30, yb - 62, 6, 0, Math.PI, true); lit.lineTo(x - 36, yb - 40); lit.closePath();
    lit.moveTo(x + 36, yb - 40); lit.lineTo(x + 36, yb - 62); lit.arc(x + 30, yb - 62, 6, 0, Math.PI, true); lit.lineTo(x + 24, yb - 40); lit.closePath(); put(t, lit, LIT, { raw: true });
    tower.rect(x - 20, y, 40, 304); tower.rect(x - 28, y - 14, 56, 16); tower.rect(x - 24, y + 96, 48, 5); put(t, tower, '#e9e1d1');
    for (i = 0; i < 3; i++) { var lx = x - 14 + i * 10.5; op.moveTo(lx, y + 62); op.lineTo(lx, y + 34); op.arc(lx + 3.5, y + 34, 3.5, Math.PI, 0); op.lineTo(lx + 7, y + 62); op.closePath(); } put(t, op, NIGHT, { sh: false });
    nd.moveTo(x, y - 100); nd.lineTo(x, y - 122); put(t, nd, GOLD, { w: 2 });
    gold.moveTo(x, y - 102); gold.bezierCurveTo(x + 4, y - 76, x + 34, y - 62, x + 26, y - 34); gold.quadraticCurveTo(x + 20, y - 16, x, y - 14);
    gold.quadraticCurveTo(x - 20, y - 16, x - 26, y - 34); gold.bezierCurveTo(x - 34, y - 62, x - 4, y - 76, x, y - 102); gold.closePath(); put(t, gold, ['#f0c665', '#c9973e']);
    sn.moveTo(x - 1, y - 100); sn.bezierCurveTo(x + 3, y - 78, x + 20, y - 68, x + 26, y - 50); sn.quadraticCurveTo(x + 14, y - 58, x + 8, y - 52); sn.quadraticCurveTo(x + 2, y - 66, x - 6, y - 60); sn.quadraticCurveTo(x - 4, y - 84, x - 1, y - 100); sn.closePath();
    lump(sn, x, y - 14, 60, 5); poly(sn, [x - 52, yb - 89, x, yb - 127, x + 52, yb - 89, x + 44, yb - 90, x, yb - 119, x - 44, yb - 90]); put(t, sn, SNOW);
    t.sheet.lights.push([x, y - 56, 50, '#ffcf4d']);
  }
  // dress a fir: garlands sagging from hem to hem, glass balls, a star on top. Returns its bulbs [x, y, colour, phase] to twinkle
  function deck(t, tiers, x, r, star5) {
    var gar = P(), balls = [P(), P(), P(), P()], bulbs = [], cols = [RED, GOLD, '#6fb3f2', CREAM], i, j, n = 0;
    tiers.forEach(function (q, k) {
      var by = q[1], hw = q[2], m = 3 + Math.round(hw / 16);
      gar.moveTo(x - hw * .9, by - 5); gar.quadraticCurveTo(x, by + 4, x + hw * .9, by - 5);
      for (j = 0; j < m; j++) { var u = (j + .5) / m, bx = x - hw * .86 + hw * 1.72 * u, yy = by - 5 + 9 * (1 - (2 * u - 1) * (2 * u - 1)) / 2 - 1 - (j % 2) * (q[1] - q[0]) * .28; dot(balls[n % 4], bx, yy, 2 + r() * .9); if (n % 2 === 0) bulbs.push([bx, yy, BULBS[n % 4], n]); n++; }
    });
    put(t, gar, GOLD, { w: 1.1, sh: false });
    for (i = 0; i < 4; i++) put(t, balls[i], cols[i], { sh: i < 3 });
    if (star5) { var st = P(), top = tiers[tiers.length - 1][0]; star(st, x, top - 5, 8.5, 5, .45); put(t, st, '#f0c24f'); bulbs.push([x, top - 5, '#ffcf4d', 99]); }
    return bulbs;
  }
  // a market stall: a striped awning under snow, a lit back wall, a counter with a samovar and gingerbread
  function stall(t, x, yb, w) {
    var back = P(), posts = P(), cnt = P(), ln = P(), aw = P(), aw2 = P(), sn = P(), gd = P(), sm = P(), jar = P(), bl = P(), i, h = 56, n = 7, tw = (w - 4) / n, bw = (w + 12) / n;
    back.rect(x - w / 2 + 3, yb - h + 4, w - 6, h - 20); put(t, back, '#ffd68a', { raw: true });
    for (i = 0; i < 5; i++) { fig(gd, [0, 2.6, -2.6, -.6, -1.3, -2.4, 0, -1.2, 1.3, -2.4, 2.6, -.6], x - w * .1 + i * 7.5, yb - h + 15 + (i % 2) * 2, 1, 1); }
    put(t, gd, '#b5452f', { sh: false });
    oval(sm, x - w * .27, yb - 30, 5.2, 6.6, 0); sm.rect(x - w * .27 - 3.5, yb - 23.5, 7, 3.5); sm.rect(x - w * .27 - 1.6, yb - 41, 3.2, 5); sm.rect(x - w * .27 - 8.6, yb - 30.6, 4, 1.6); put(t, sm, GOLD, { sh: false });
    jar.rect(x + w * .12, yb - 30, 6, 10); jar.rect(x + w * .25, yb - 27, 7, 7); dot(jar, x + w * .15, yb - 31, 2.4); put(t, jar, '#8a4a36', { sh: false });
    posts.rect(x - w / 2, yb - h, 3.4, h + 3); posts.rect(x + w / 2 - 3.4, yb - h, 3.4, h + 3); put(t, posts, '#4a3026');
    cnt.rect(x - w / 2 - 3, yb - 20, w + 6, 23); put(t, cnt, '#6a4332');
    for (i = 1; i < 3; i++) { ln.moveTo(x - w / 2 - 3, yb - 20 + i * 7.5); ln.lineTo(x + w / 2 + 3, yb - 20 + i * 7.5); } put(t, ln, '#4a2d22', { w: .8, sh: false });
    for (i = 0; i < n; i++) { var tg = i % 2 ? aw2 : aw, tx = x - w / 2 + 2 + i * tw, bx = x - w / 2 - 6 + i * bw; poly(tg, [tx, yb - h - 13, tx + tw, yb - h - 13, bx + bw, yb - h + 3, bx, yb - h + 3]); dot(tg, bx + bw / 2, yb - h + 3, bw / 2); }
    put(t, aw, RED); put(t, aw2, CREAM, { sh: false });
    for (i = 0; i < 6; i++) dot(bl, x - w / 2 + 9 + i * (w - 18) / 5, yb - h + 12.5 + (i % 2), 1.7); put(t, bl, '#fff3c9', { raw: true });
    lump(sn, x, yb - h - 13, w - 2, 5.5); lump(sn, x, yb - 20, w + 10, 3); put(t, sn, SNOW);
    t.sheet.lights.push([x, yb - 34, w * .75, '#ffc861']);
  }
  // a street lamp: an iron post with a collar, a lantern of warm glass, snow on its cap, a red bow
  function lamp(t, x, yb, ht) {
    var post = P(), gl = P(), bars = P(), capp = P(), sn = P(), bow = P(), y = yb - ht;
    post.rect(x - 1.5, y + 14, 3, ht - 12); post.rect(x - 3.2, yb - 9, 6.4, 11); post.rect(x - 2.6, y + 30, 5.2, 2.4); poly(post, [x - 5, y + 16, x + 5, y + 16, x + 2, y + 20, x - 2, y + 20]); put(t, post, '#1c2238');
    poly(gl, [x - 5.2, y + 2, x + 5.2, y + 2, x + 3.6, y + 16, x - 3.6, y + 16]); put(t, gl, '#ffd98a', { raw: true });
    bars.moveTo(x - 5.2, y + 2); bars.lineTo(x - 3.6, y + 16); bars.moveTo(x + 5.2, y + 2); bars.lineTo(x + 3.6, y + 16); bars.moveTo(x, y + 2); bars.lineTo(x, y + 16); put(t, bars, '#1c2238', { w: .9, sh: false });
    poly(capp, [x - 7.5, y + 2.4, x, y - 5.5, x + 7.5, y + 2.4]); dot(capp, x, y - 6.5, 1.5); put(t, capp, '#1c2238');
    lump(sn, x, y - 2.2, 13, 3.6); put(t, sn, SNOW);
    poly(bow, [x, y + 38, x - 6, y + 34.5, x - 6, y + 41.5]); poly(bow, [x, y + 38, x + 6, y + 34.5, x + 6, y + 41.5]); poly(bow, [x - 1, y + 38, x - 3.4, y + 47, x - .6, y + 45]); poly(bow, [x + 1, y + 38, x + 3.4, y + 47, x + .6, y + 45]); put(t, bow, RED);
    t.sheet.lights.push([x, y + 9, 42, '#ffc861']);
  }
  // presents under a tree
  function gifts(t, x, yb, r) {
    [[-14, 12, 10, RED, CREAM], [0, 15, 13, '#2f5d8a', GOLD], [15, 10, 8, GOLD, RED]].forEach(function (q) {
      var b = P(), rb = P(); b.rect(x + q[0] - q[1] / 2, yb - q[2], q[1], q[2] + 1); put(t, b, q[3]);
      rb.rect(x + q[0] - 1.1, yb - q[2], 2.2, q[2] + 1); rb.rect(x + q[0] - q[1] / 2, yb - q[2] * .62, q[1], 2); dot(rb, x + q[0] - 2.2, yb - q[2] - 1.4, 2); dot(rb, x + q[0] + 2.2, yb - q[2] - 1.4, 2); put(t, rb, q[4], { sh: false });
    });
  }
  // a gate post of the yard, a lantern on it
  function gatepost(t, x, yb) {
    var post = P(), capp = P(), gl = P(), fr = P(), sn = P();
    post.rect(x - 6, yb - 58, 12, 61); put(t, post, '#6a4634'); capp.rect(x - 8, yb - 62, 16, 5); put(t, capp, '#7d5540');
    poly(gl, [x - 5, yb - 80, x + 5, yb - 80, x + 4, yb - 64, x - 4, yb - 64]); put(t, gl, '#ffd98a', { raw: true });
    fr.moveTo(x - 5, yb - 80); fr.lineTo(x - 4, yb - 64); fr.moveTo(x + 5, yb - 80); fr.lineTo(x + 4, yb - 64); fr.moveTo(x, yb - 80); fr.lineTo(x, yb - 64); put(t, fr, '#1c2238', { w: 1, sh: false });
    fr = P(); poly(fr, [x - 7.4, yb - 79.6, x, yb - 87, x + 7.4, yb - 79.6]); fr.rect(x - 5, yb - 64.6, 10, 2.6); put(t, fr, '#1c2238');
    lump(sn, x, yb - 84, 13, 3.6); lump(sn, x - 6.6, yb - 62, 5, 2.6); lump(sn, x + 6.6, yb - 62, 5, 2.6); put(t, sn, SNOW);
    t.sheet.lights.push([x, yb - 72, 44, '#ffc861']);
  }
  // a wreath: fir twigs in a ring, berries, a red bow
  function wreath(t, x, y, R, r) {
    var ring = P(), lf = P(), be = P(), bow = P(), i, a;
    dot(ring, x, y, R + R * .2); hole(ring, x, y, R - R * .2); put(t, ring, G1);
    for (i = 0; i < 22; i++) { a = i / 22 * 6.2832; var px = x + Math.cos(a) * R, py = y + Math.sin(a) * R, ta = a + 1.9 + r() * .5; poly(lf, [px, py, px + Math.cos(ta) * R * .42, py + Math.sin(ta) * R * .42, px + Math.cos(ta + 1.2) * R * .14, py + Math.sin(ta + 1.2) * R * .14]); }
    put(t, lf, G3, { sh: false });
    for (i = 0; i < 7; i++) { a = i / 7 * 6.2832 + .5; dot(be, x + Math.cos(a) * R * (.9 + r() * .2), y + Math.sin(a) * R * (.9 + r() * .2), R * .08); } put(t, be, RED, { sh: false });
    poly(bow, [x, y + R, x - R * .42, y + R * .78, x - R * .42, y + R * 1.26]); poly(bow, [x, y + R, x + R * .42, y + R * .78, x + R * .42, y + R * 1.26]);
    poly(bow, [x - R * .06, y + R, x - R * .26, y + R * 1.62, x - R * .02, y + R * 1.5]); poly(bow, [x + R * .06, y + R, x + R * .26, y + R * 1.62, x + R * .02, y + R * 1.5]); put(t, bow, RED);
  }

  // ------------------------------------------------------------------ what moves: ornaments on threads, the bullfinch, the troika, flames
  // a six-armed paper snowflake: arms with two pairs of twigs (v 0), with a diamond at the end (1), or a broad plate with windows (2)
  function flake6(p, x, y, R, v) {
    for (var i = 0; i < 6; i++) (function (a) {
      var ca = Math.cos(a), sa = Math.sin(a);
      function ar(q, back) { var o2 = [], k; for (k = 0; k < q.length; k += 2) o2.push(x + q[k] * R * ca + q[k + 1] * R * sa, y + q[k] * R * sa - q[k + 1] * R * ca); poly(p, o2, back); }
      if (v === 2) { ar([-.2, 0, -.27, .54, 0, 1, .27, .54, .2, 0]); ar([0, .34, -.09, .54, 0, .76, .09, .54], 1); return; }
      ar([-.065, 0, -.065, 1, .065, 1, .065, 0]);
      ar([0, .42, -.27, .64, -.19, .69, 0, .53, .19, .69, .27, .64]);
      if (v === 1) ar([0, .72, -.14, .88, 0, 1.08, .14, .88]); else ar([0, .7, -.22, .9, -.15, .95, 0, .81, .15, .95, .22, .9]);
    })(i * Math.PI / 3);
    dot(p, x, y, R * (v === 2 ? .3 : .2));
  }
  // an ornament for the bough, cut around the end of its thread (0, 0), hanging down
  function bauble(t, kind) {
    var p = P(), q = P(), k = P(), i, R;
    if (kind === 'star') { star(p, 0, 15, 15, 5, .43); put(t, p, '#e9b949'); star(q, 0, 15, 6.4, 5, .42); put(t, q, '#f8e2a4', { sh: false, edge: false }); return; }
    if (kind === 'flake') { flake6(p, 0, 15, 14.5, 0); put(t, p, CREAM); return; }
    if (kind === 'icicle') {
      p.moveTo(-5, 3); p.quadraticCurveTo(-6, 18, 0, 41); p.quadraticCurveTo(6, 18, 5, 3); p.closePath(); put(t, p, ['#d3ecf8', '#9fcbe6']);
      q.moveTo(-2, 7); q.quadraticCurveTo(-3, 20, -.4, 31); q.quadraticCurveTo(-1, 18, -.6, 7); q.closePath(); put(t, q, '#f3fbff', { sh: false, edge: false });
      k.rect(-3.5, 0, 7, 4.4); put(t, k, '#e2a83c'); return;
    }
    if (kind === 'bell') {
      p.moveTo(-3, 3); p.bezierCurveTo(-4.5, 11, -11.5, 15, -12, 23); p.lineTo(12, 23); p.bezierCurveTo(11.5, 15, 4.5, 11, 3, 3); p.closePath(); dot(p, 0, 25.5, 2.7); put(t, p, ['#f0c665', '#cf9c3c']);
      q.rect(-13, 21.4, 26, 2.8); put(t, q, '#f6d98a', { sh: false });
      poly(k, [0, 3.5, -7.5, -.5, -7.5, 7]); poly(k, [0, 3.5, 7.5, -.5, 7.5, 7]); dot(k, 0, 3.5, 1.9); put(t, k, RED); return;
    }
    // a glass ball: red with a white zigzag, or gold with a red one
    var gold = kind === 'gold'; R = gold ? 10.5 : 12.5;
    dot(p, 0, R + 3, R); put(t, p, gold ? ['#efbe55', '#cc9632'] : ['#d9483b', '#a92d25']);
    for (i = 0; i <= 8; i++) q[i ? 'lineTo' : 'moveTo'](-R + 1.4 + (2 * R - 2.8) * i / 8, R + 3 + (i % 2 ? -2.6 : 2.6)); put(t, q, gold ? RED : CREAM, { w: 1.6, sh: false });
    oval(k, -R * .4, R * .62 + .6, R * .2, R * .33, .5); put(t, k, gold ? '#fbe7b0' : '#f2a498', { sh: false, edge: false });
    k = P(); k.rect(-3, 0, 6, 4.2); put(t, k, '#d9a640');
  }
  // a fir cone hanging from a twig
  function cone(t, x, y, s) {
    var p = P(), k = P(), i, j;
    blob(p, [-4.6, 1, -5.4, 9, 0, 19, 5.4, 9, 4.6, 1, 0, -1.4], x, y, s, 1); put(t, p, '#6a4530');
    for (j = 0; j < 4; j++) for (i = 0; i < 3 - (j % 2); i++) { var cx = x + (i - (2 - (j % 2)) / 2) * 3.3 * s, cy = y + (3.2 + j * 3.6) * s; k.moveTo(cx - 1.5 * s, cy); k.quadraticCurveTo(cx, cy + 2.6 * s, cx + 1.5 * s, cy); }
    put(t, k, '#a87a52', { w: .8 * s, sh: false });
  }
  function bullfinch(x, y, s, face, fly, t) {
    g.save(); g.translate(x, y); g.scale(s * face, s);
    if (fly) {
      var fl = Math.sin(t * 26);
      g.rotate(-.35);
      g.fillStyle = '#3c4150'; g.beginPath(); g.moveTo(-2, -2); g.lineTo(-9, -12 - 8 * fl); g.lineTo(5, -3); g.closePath(); g.fill();
    }
    g.fillStyle = '#1b1c22'; g.beginPath(); g.moveTo(-8, 0); g.lineTo(-17, 4); g.lineTo(-15, -1); g.closePath(); g.fill();
    g.fillStyle = '#58637a'; g.beginPath(); g.ellipse(-1, -1, 9.5, 7, -.15, 0, 7); g.fill();
    g.fillStyle = '#d8432f'; g.beginPath(); g.ellipse(2.5, 2.2, 7, 5.2, .25, 0, 7); g.fill();
    g.fillStyle = '#f1ede4'; g.fillRect(-8, -2.4, 8, 1.8);
    g.fillStyle = '#d8432f'; g.beginPath(); g.arc(6.5, -4.5, 4.6, 0, 7); g.fill();
    g.fillStyle = '#1b1c22'; g.beginPath(); g.arc(6.8, -6.3, 4.3, 3.3, 6.2); g.fill(); g.beginPath(); g.moveTo(10.5, -5); g.lineTo(14, -4); g.lineTo(10.5, -2.6); g.closePath(); g.fill();
    if (fly) { var f2 = Math.sin(t * 26 + 1.2); g.fillStyle = '#2c303c'; g.beginPath(); g.moveTo(-1, -3); g.lineTo(-6, -16 - 9 * f2); g.lineTo(6, -4); g.closePath(); g.fill(); }
    else { g.strokeStyle = '#1b1c22'; g.lineWidth = 1.1; g.beginPath(); g.moveTo(0, 5); g.lineTo(-1, 9); g.moveTo(3, 5); g.lineTo(3, 9); g.stroke(); }
    g.restore();
  }
  // a folk horse, flat and stocky (the shape of a carved toy)
  var HORSE = 'M22 30L64 30C70 30 72 22 76 12L82 4L86 8L98 20L97 27L88 27C84 30 82 36 80 44L80 56L78 56L78 80L71 80L71 58L34 58L34 80L27 80L27 57C17 55 14 48 16 40L7 54C5 43 11 32 22 30Z';
  var horse = null;
  function troika(x, y, t, sc) {
    if (!horse) horse = new Path2D(HORSE);
    var bob = Math.sin(t * 9) * 1.2, i;
    g.save(); g.translate(x, y); g.scale(sc || 1, sc || 1);
    // snow thrown up by the runners
    g.fillStyle = '#f6f8fc'; for (i = 0; i < 6; i++) { var a = (t * 1.7 + i / 6) % 1; g.beginPath(); g.arc(-64 - a * 26, -1 - Math.sin(a * 3.1) * (4 + i % 3 * 2), 2.2 * (1 - a) + .4, 0, 7); g.fill(); }
    // the sleigh: a curl at the front of the runner, a red body, a gold rim
    g.fillStyle = INK + '.3)'; g.beginPath(); g.ellipse(-4, 3.4, 62, 3, 0, 0, 7); g.fill();
    g.fillStyle = '#b5302a'; g.beginPath(); g.moveTo(-58, -6); g.lineTo(-20, -6); g.quadraticCurveTo(-14, -20, -4, -22); g.lineTo(-4, -16); g.quadraticCurveTo(-10, -14, -12, -2); g.lineTo(-56, -2); g.quadraticCurveTo(-64, -10, -60, -22); g.lineTo(-54, -22); g.closePath(); g.fill();
    g.strokeStyle = '#e7b54d'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(-62, 1); g.lineTo(-8, 1); g.quadraticCurveTo(0, 1, 2, -6); g.stroke();
    g.fillStyle = '#2b2f45'; g.beginPath(); g.moveTo(-52, -7); g.quadraticCurveTo(-51, -24, -44, -25); g.quadraticCurveTo(-36, -24, -35, -7); g.closePath(); g.fill();
    g.fillStyle = '#e9c7a4'; g.beginPath(); g.arc(-43.6, -28.4, 4.1, 0, 7); g.fill();
    g.fillStyle = '#c0352d'; g.beginPath(); g.arc(-43.6, -30, 4.5, Math.PI, 0); g.fill(); g.fillStyle = '#f4f2ec'; g.fillRect(-48.6, -31, 10, 2.2);
    g.strokeStyle = '#2b2f45'; g.lineWidth = 1; g.beginPath(); g.moveTo(-6, -14); g.lineTo(20, -18); g.stroke();
    // three horses, the middle one under a painted arch with a bell
    for (i = 0; i < 3; i++) {
      g.save(); g.translate(10 + i * 7, -42 + bob * (i === 1 ? 1 : -1) - (i === 1 ? 2 : 0)); g.scale(.5, .5);
      g.fillStyle = i === 1 ? '#262a3f' : '#353a55'; g.fill(horse); g.restore();
    }
    g.strokeStyle = '#c0352d'; g.lineWidth = 2.6; g.beginPath(); g.moveTo(42, -26); g.quadraticCurveTo(48, -58, 58, -28); g.stroke();
    g.fillStyle = '#e7b54d'; g.beginPath(); g.arc(50, -43, 2.4, 0, 7); g.fill();
    g.restore();
  }
  function flame(x, y, t, i, sc) {
    g.save(); g.translate(x, y); g.scale(sc || 1, sc || 1); x = 0; y = 0;
    var w = 1 + .12 * Math.sin(t * 17 + i * 2.1) + .08 * Math.sin(t * 29 + i), h = 1 + .18 * Math.sin(t * 13 + i * 1.7);
    g.fillStyle = '#ffd56a'; g.beginPath(); g.moveTo(x, y - 13 * h); g.quadraticCurveTo(x + 4.6 * w, y - 4, x, y); g.quadraticCurveTo(x - 4.6 * w, y - 4, x, y - 13 * h); g.fill();
    g.fillStyle = '#fff4d0'; g.beginPath(); g.ellipse(x, y - 3.5, 1.7, 3.2, 0, 0, 7); g.fill();
    g.restore();
  }
  // something cut from paper hanging on a thread from above the view, swaying a little
  function hang(x, y0, y1, t, i, draw) {
    var L = y1 - y0, gr = g.createLinearGradient(0, L - 230, 0, L);   // the thread is lost in the dark a little way up
    gr.addColorStop(0, 'rgba(241,237,228,0)'); gr.addColorStop(1, 'rgba(241,237,228,.45)');
    g.save(); g.translate(x, y0); g.rotate(.03 * Math.sin(t * .9 + i * 1.7));
    g.strokeStyle = gr; g.lineWidth = 1; g.beginPath(); g.moveTo(0, L - 230); g.lineTo(0, L); g.stroke();
    g.translate(0, y1 - y0); g.rotate(.15 * Math.sin(t * .7 + i)); draw(); g.restore();
  }

  // ------------------------------------------------------------------ the window panes: frost grows from the corners, painted once
  function frostTree(q, x, y, ang, len, w, dep, r) {
    if (dep < 0 || len < 1.2) return;
    var ex2 = x + Math.cos(ang) * len, ey2 = y + Math.sin(ang) * len, n = 2 + (r() * 3 | 0), i;
    q.lineWidth = w; q.beginPath(); q.moveTo(x, y); q.lineTo(ex2, ey2); q.stroke();
    for (i = 1; i <= n; i++) { var f = i / (n + 1), px = x + (ex2 - x) * f, py = y + (ey2 - y) * f, l2 = len * (.5 - f * .3) * (.7 + r() * .5);
      frostTree(q, px, py, ang - 1.0472, l2, w * .6, dep - 1, r); frostTree(q, px, py, ang + 1.0472, l2 * (.75 + r() * .3), w * .6, dep - 1, r); }
    frostTree(q, ex2, ey2, ang + (r() - .5) * .6, len * .55, w * .72, dep - 1, r);
  }
  function pane(seed) {
    // one casement, 100 by 364 units: a white painted frame, a transom, glass with a cool sheen and frost
    var q = 3, s = canvas(100 * q, 364 * q), x2 = s.getContext('2d'), r = seeded(seed), PW = 100, PH = 364, gr;
    x2.scale(q, q);
    gr = x2.createLinearGradient(0, 0, PW, PH); gr.addColorStop(0, 'rgba(190,215,245,.16)'); gr.addColorStop(.5, 'rgba(190,215,245,.04)'); gr.addColorStop(1, 'rgba(190,215,245,.12)');
    x2.fillStyle = gr; x2.fillRect(0, 0, PW, PH);
    [[8, 8, PW - 16, 118], [8, 132, PW - 16, PH - 140]].forEach(function (b) {
      x2.save(); x2.beginPath(); x2.rect(b[0], b[1], b[2], b[3]); x2.clip();
      var hz = x2.createRadialGradient(b[0], b[1] + b[3], 0, b[0], b[1] + b[3], b[2] * 1.1);
      hz.addColorStop(0, 'rgba(235,245,255,.42)'); hz.addColorStop(1, 'rgba(235,245,255,0)'); x2.fillStyle = hz; x2.fillRect(b[0], b[1], b[2], b[3]);
      hz = x2.createRadialGradient(b[0] + b[2], b[1] + b[3], 0, b[0] + b[2], b[1] + b[3], b[2] * .9);
      hz.addColorStop(0, 'rgba(235,245,255,.36)'); hz.addColorStop(1, 'rgba(235,245,255,0)'); x2.fillStyle = hz; x2.fillRect(b[0], b[1], b[2], b[3]);
      x2.strokeStyle = 'rgba(244,250,255,.5)'; x2.lineCap = 'round';
      var L = b[2] * .5;
      frostTree(x2, b[0], b[1] + b[3], -1.0, L, 1.6, 3, r);
      frostTree(x2, b[0] + b[2], b[1] + b[3], -2.15, L * .8, 1.4, 3, r);
      frostTree(x2, b[0] + b[2] * .45, b[1] + b[3], -1.5 + (r() - .5) * .4, L * .45, 1.1, 2, r);
      frostTree(x2, b[0], b[1] + b[3] * .25, -.2, L * .35, 1, 2, r);
      frostTree(x2, b[0] + b[2], b[1] + 4, 2.4, L * .3, 1, 2, r);
      x2.restore();
    });
    x2.fillStyle = '#f2eee6'; x2.fillRect(0, 0, PW, 8); x2.fillRect(0, PH - 8, PW, 8); x2.fillRect(0, 0, 8, PH); x2.fillRect(PW - 8, 0, 8, PH); x2.fillRect(0, 126, PW, 6);
    x2.fillStyle = 'rgba(0,0,0,.18)'; x2.fillRect(8, 8, PW - 16, 1.5); x2.fillRect(8, 132, PW - 16, 1.5);
    return s;
  }

  // ------------------------------------------------------------------ building the flats for this screen
  // a fir bough along a line: short needles hanging down and pointing up
  function needles(p, r, xa, xb, yf, k, st) {
    for (var x = xa; x <= xb; x += st || 3.6) { var y0 = yf(x), l1 = (14 + r() * 10) * k, l2 = (8 + r() * 6) * k;
      poly(p, [x, y0, x - (5 + r() * 3) * k, y0 + l1, x + 1.6 * k, y0 + 1.5]);
      poly(p, [x + 1.8, y0, x + (4 + r() * 3) * k, y0 + l1 * .8, x + 3, y0 + 1]);
      poly(p, [x, y0, x - (4 + r() * 2) * k, y0 - l2, x + 1.6 * k, y0 - 1]); }
  }
  // ---- 0. the frame of the code screen: it keeps clear of the pad's text
  function buildFrame() {
    var r, s, t, p, sn, x, i;
    var pad = o.pad ? o.pad() : { top: VH * .2, bottom: VH * .85 }, topLim = pad.top / B - 10, botLim = pad.bottom / B + 8;
    freeAtlas(AT[0]); AT[0] = new Atlas(1, false);

    // the bottom: a doily snowdrift with cut lace, firs, a snowman, a bullfinch on the snow
    r = seeded(11); s = sheet(1, FH, 0, 0, { part: 'bottom', fr: 1 });
    var E = Math.max(botLim + 20, FH - 120), drift = P(), back = P(), tall = E - topLim;
    function edge(x) { return E + 7 * Math.sin(x / 47 + 1) + 3 * Math.sin(x / 15); }
    t = thing(s); spruce(t, 14, edge(14) + 8, 78, Math.min(178, Math.max(76, tall - 26)), r, { c: GD, c2: G1 });
    t = thing(s); fir(t, 388, edge(388) + 8, 62, Math.min(140, Math.max(64, tall - 56)), r);
    t = thing(s); fir(t, 54, edge(54) + 8, 30, 44, r, { snow: .66, c: G2, c2: G3 });
    if (tall > 150) { t = thing(s); snowman(t, 350, edge(350) + 7, .84); }
    t = thing(s);
    back.moveTo(-40, edge(-40) + 12); back.lineTo(-40, edge(-40) - 7); for (x = -48; x < 440; x += 16) back.arc(x + 8, edge(x + 8) - 7, 8, Math.PI, 0); for (x = 440; x >= -40; x -= 16) back.lineTo(x, edge(x) + 12); back.closePath();
    put(t, back, '#d6dfec');
    drift.moveTo(-40, FH + 14); drift.lineTo(-40, edge(-40));
    for (x = -40; x < 440; x += 16) drift.arc(x + 8, edge(x + 8), 8, Math.PI, 0);
    drift.lineTo(440, FH + 14); drift.closePath();
    for (x = -32; x < 440; x += 16) { hole(drift, x, edge(x) + 19, 3.2); diamond(drift, x + 8, edge(x + 8) + 32, 3, 4.2); }
    for (x = -20; x < 440; x += 40) { flake6(drift, x, edge(x) + 62, 10, 1); hole(drift, x + 20, edge(x + 20) + 58, 1.9); }
    for (x = -36; x < 440; x += 24) hole(drift, x, edge(x) + 88, 1.7);
    put(t, drift, CREAM, { rule: 'evenodd' });
    s.dyn = function (fog, tm) { bullfinch(84, edge(84) - 7, 1.05, 1, false, tm); };

    // the top: a fir bough with cones and berries, glass ornaments hanging from it on threads
    r = seeded(5); s = sheet(1, 0, 0, 1, { part: 'top', fr: 1 });
    var twig = P(), nb = P(), nf = P(), bsnow = P(), berries = P();
    function by(x) { return 22 + 5 * Math.sin(x / 70 + .6) + 3 * Math.sin(x / 23); }
    t = thing(s);
    twig.moveTo(-30, by(-30)); for (x = -30; x <= 430; x += 10) twig.lineTo(x, by(x));
    needles(nb, r, -30, 430, function (x) { return by(x) - 1.5; }, 1.3); needles(nf, r, -28, 430, by, .95);
    [[22, 1], [128, .8], [205, 1.1], [276, .7], [352, 1]].forEach(function (q) {
      var x0 = q[0], y0 = by(x0) + 4, k;
      for (k = 0; k < 10; k++) { var px = x0 + k * 3.2 * q[1], py = y0 + k * 4 * q[1]; poly(nf, [px, py, px - 7, py + 10, px + 2, py + 2]); poly(nf, [px, py, px + 8, py + 7, px + 1, py + 2]); }
    });
    for (x = -20; x <= 430; x += 22 + r() * 26) oval(bsnow, x, by(x) - 4, 8 + r() * 12, 2.6 + r() * 2.2, (r() - .5) * .25);
    [[60, 3], [168, 4], [242, 3], [330, 4]].forEach(function (b) { for (var k = 0; k < b[1]; k++) dot(berries, b[0] + k * 4.2, by(b[0]) + 12 + (k % 2) * 3, 2.7); });
    put(t, nb, GD); put(t, twig, '#3b2a26', { w: 3.2 }); put(t, nf, '#235443');
    cone(t, 148, by(148) + 30, 1.05); cone(t, 296, by(296) + 22, .9);
    put(t, bsnow, CREAM); put(t, berries, RED, { sh: false });
    var room = Math.max(0, topLim - 46), orn = [];
    [[36, .62, 'red'], [92, .98, 'star'], [150, .5, 'flake'], [205, .34, 'icicle'], [262, .55, 'gold'], [316, .2, 'bell'], [366, .64, 'red']].forEach(function (d, j) {
      if ((j === 2 || j === 3 || j === 5) && room < 95) return;
      var q = thing(s, { free: 1, minD: .68 }); bauble(q, d[2]);
      orn.push({ x: d[0], y: by(d[0]) + 6, len: Math.max(6, Math.min(130, room * d[1] - (d[2] === 'icicle' ? 40 : 30))), t: q, per: 2.6 + j * .37, ph: j * 1.7 });
    });
    s.dyn = function (fog, tm, d, need, alpha) {
      orn.forEach(function (q) {
        g.save(); g.translate(q.x, q.y); if (!o.reduce) g.rotate(.07 * Math.sin(tm * 6.283 / q.per + q.ph) + .02 * Math.sin(tm * 2.1 + q.ph));
        g.strokeStyle = 'rgba(241,237,228,.75)'; g.lineWidth = .9; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, q.len); g.stroke();
        g.translate(0, q.len); stamp(q.t, need, 0, alpha); g.restore();
      });
    };
    pack(AT[0]);
  }

  // ------------------------------------------------------------------ the five far flats
  // the line of the snow a sheet stands in: it rolls gently
  function ground(x0, x1, y, amp, n, r) {
    var a = r() * 6, b = r() * 6;
    function at(x) { var u = (x - x0) / (x1 - x0); return y + amp * Math.sin(a + u * n * 6.283) + amp * .35 * Math.sin(b + u * n * 17); }
    at.x0 = x0; at.x1 = x1; return at;
  }
  // the snow itself: it lies over the feet of what stands behind it in the sheet's list
  function band(s, at, col, col2) {
    var pts = [], i, x, v, m = -1e9, top = 1e9;
    for (i = 0; i <= 80; i++) { x = at.x0 + (at.x1 - at.x0) * i / 80; v = at(x); pts.push(x, v); if (v > m) m = v; if (v < top) top = v; }
    s.list.push({ v: 2, pts: pts, c: hex(col), c2: hex(col2 || col), top: top });
    s.bandY = m;   // the lowest point of its edge: under it nothing farther can be seen
  }
  // trees from a list [kind, x from the axis, width, height, lean, options]: f a fir, s a spruce, p a pine, b a birch
  function trees(s, list, gy, r, o2) {
    list.forEach(function (q) {
      var t = thing(s), x = AX + q[1], yb = gy(x) + 5;
      if (q[0] === 'f') fir(t, x, yb, q[2], q[3], r, q[5] || o2); else if (q[0] === 's') spruce(t, x, yb, q[2], q[3], r, q[5] || o2);
      else if (q[0] === 'p') pine(t, x, yb, q[3], r, q[4] || 0); else birch(t, x, yb, q[3], r, q[4] || 0);
    });
  }
  // a heavy bough reaching in from beyond the edge of the view (sd -1 from the left, 1 from the right): twigs off a drooping stem,
  // short needles down both sides of each, snow lying on top, two cones under it
  function bough(t, sd, y, r) {
    var stem = P(), tw = P(), nd = P(), nl = P(), sn = P(), x0 = AX + sd * 358, i, a, b, m;
    function at(u) { return [x0 - sd * 208 * u, y + 46 * u * u + 4 * Math.sin(u * 7)]; }
    function twig(ax, ay, bx, by, n, len) {
      var dx = bx - ax, dy = by - ay, l = Math.sqrt(dx * dx + dy * dy), ux = dx / l, uy = dy / l, j, f, px, py, ln, s2, nx, ny;
      tw.moveTo(ax, ay); tw.lineTo(bx, by);
      for (j = 0; j <= n; j++) for (s2 = -1; s2 <= 1; s2 += 2) {
        f = j / n; px = ax + dx * f; py = ay + dy * f; ln = len * (1 - .4 * f) * (.8 + r() * .4); nx = ux * .62 - s2 * uy * .78; ny = uy * .62 + s2 * ux * .78;
        poly((j + (s2 > 0)) % 2 ? nd : nl, [px - uy * 1.9, py + ux * 1.9, px + nx * ln, py + ny * ln, px + uy * 1.9, py - ux * 1.9]);
      }
    }
    a = at(0); stem.moveTo(a[0], a[1]);
    for (i = 1; i <= 8; i++) {
      b = at(i / 8); stem.lineTo(b[0], b[1]); twig(a[0], a[1], b[0], b[1], 5, 16);
      if (i < 8) { m = at((i - .5) / 8); twig(m[0], m[1], m[0] - sd * (58 - i * 4), m[1] - 26 + i * 1.5, 9, 14); twig(m[0], m[1], m[0] - sd * (52 - i * 3), m[1] + 34 - i * 1.5, 9, 14);
        if (i % 2 === 0) oval(sn, m[0] - sd * 30, m[1] - 19, 13, 3.6, sd * .42); }
      if (i % 2) oval(sn, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - 6, 15 + r() * 6, 4.6 + r() * 2, -sd * (.1 + i * .04));
      a = b;
    }
    put(t, nd, GD); put(t, tw, '#3b2a26', { w: 2 }); put(t, stem, '#3b2a26', { w: 4.6 }); put(t, nl, '#22543f');
    a = at(.4); cone(t, a[0], a[1] + 7, 1.9); a = at(.68); cone(t, a[0], a[1] + 6, 1.6);
    put(t, sn, SNOW);
  }
  // a trail of paws in the snow, along a soft line
  function trail(s, x0, y0, cx, cy, x1, y1, n) {
    var t = thing(s, { flat: 1 }), p = P(), a = [], i, dx, dy, l, s2;
    q2(a, x0, y0, cx, cy, x1, y1, n);
    for (i = 0; i < a.length - 2; i += 2) { dx = a[i + 2] - a[i]; dy = a[i + 3] - a[i + 1]; l = Math.sqrt(dx * dx + dy * dy) || 1; s2 = i % 4 ? 2.6 : -2.6; oval(p, a[i] - dy / l * s2, a[i + 1] + dx / l * s2, 2.5, 1.5, Math.atan2(dy, dx)); }
    put(t, p, '#9fb0cd', { sh: false, edge: false });
  }
  // lights that breathe, each in its own time
  function twinkle(bulbs, R) {
    return function (fog, tm, d, need, alpha) {
      g.globalCompositeOperation = 'lighter';
      for (var i = 0; i < bulbs.length; i++) { var b = bulbs[i]; shine(b[0], b[1], R, b[2], alpha * (.45 + .4 * Math.sin(tm * 2.4 + b[3] * 1.9))); }
      g.globalCompositeOperation = 'source-over'; g.globalAlpha = alpha;
    };
  }
  // smoke from the chimneys: soft puffs that rise, lean and thin out
  function smoke(chim, sc) {
    return function (fog, tm, d, need, alpha) {
      chim.forEach(function (cp, j) {
        for (var k = 0; k < 5; k++) { var a = (tm * .3 + k / 5 + j * .13) % 1, rr = (3.4 + a * 11) * sc;
          g.globalAlpha = alpha * .5 * (1 - a) * Math.min(1, a * 6); g.drawImage(SN, SC, 0, SC, SC, cp[0] + (Math.sin(a * 5 + j) * 5 + a * 14) * sc - rr, cp[1] - a * 52 * sc - rr, rr * 2, rr * 2); }
      });
      g.globalAlpha = alpha;
    };
  }

  function buildWorld() {
    var r, s, t, p, q, gd, bulbs, chim, x, i, u;
    freeAtlas(AT[1]); AT[1] = new Atlas(4, true); puffs = [];
    function on(f, k) { return function (x) { return f(x) + k; }; }
    // where the house's window passes beyond every edge of the screen: from there the room alone is seen
    END = ZH - Math.min(HW / Math.max(EL, ER), HH / Math.max(ET, EB)) * .82; ZR = END + 1.3; F = ZR - END;
    tBird = when(.4);
    // snow sifts from the frame's bough when the code is right
    puff(110, 30, .99, 1180, 28, 90); puff(206, 32, .99, 1330, 28, 90); puff(300, 28, .99, 1250, 28, 90);

    // ---- 1. the forest. The far row: spruces, pines and birches
    r = seeded(23); s = sheet(2, AY + 188, 1, 0); gd = ground(AX - 600, AX + 600, AY + 186, 5, 2.6, r);
    trees(s, [['s', -392, 150, 400], ['p', -330, 0, 540, -10], ['s', -268, 124, 330], ['b', -218, 0, 410, 8], ['s', -172, 96, 250], ['f', -128, 58, 150],
      ['f', 138, 56, 140], ['s', 180, 100, 262], ['b', 230, 0, 430, -10], ['s', 284, 128, 346], ['p', 344, 0, 560, 12], ['s', 408, 150, 410]], gd, r, { c: GB, c2: '#1c4450' });
    band(s, gd, '#c7d2e3', '#a9b8d2');

    // the trees we fly between; a birch with an owl on its branch, the rowan with two bullfinches
    r = seeded(29); s = sheet(1.75, AY + 190, 1, 1); gd = ground(AX - 540, AX + 540, AY + 190, 6, 2.2, r);
    trees(s, [['f', -336, 132, 356], ['s', -266, 176, 470], ['f', -190, 112, 300, 0, { c: G2, c2: G3 }], ['b', -136, 0, 372, 10], ['f', -98, 60, 156],
      ['f', 346, 138, 372], ['s', 272, 176, 480], ['f', 190, 106, 288, 0, { c: G2, c2: G3 }], ['f', 138, 58, 150]], gd, r);
    t = thing(s); p = P(); p.moveTo(AX - 129, AY - 90); p.quadraticCurveTo(AX - 110, AY - 100, AX - 84, AY - 95); put(t, p, '#3b3442', { w: 2.8 });
    p = P(); lump(p, AX - 101, AY - 99, 34, 3.6); put(t, p, SNOW, { sh: false }); owl(t, AX - 101, AY - 101, 1.55);
    t = thing(s); var perch = rowan(t, AX + 96, gd(AX + 96) + 2);
    band(s, gd, '#dfe6ef', '#bcc9de');
    t = thing(s); bush(t, AX - 238, gd(AX - 238) + 12, 60, 42, r, 1);
    t = thing(s); stump(t, AX + 222, gd(AX + 222) + 13, 28, 15);
    t = thing(s); mound(t, AX - 58, gd(AX - 58) + 12, 46, 11, r);
    t = thing(s); bush(t, AX + 288, gd(AX + 288) + 12, 54, 38, r, 0);
    s.dyn = function (fog, tm) {
      var tb = (U - tBird) / 1000;
      if (tb > 0 && state === 'fly') say('flutter');
      perch.forEach(function (b, j) {
        var v = Math.max(0, tb - j * .12), fly = v > 0; if (v > 3) return;
        bullfinch(b[0] + (fly ? (60 + j * 30) * v * v + 40 * v : 0), b[1] - (fly ? 120 * v + 80 * v * v : 0), 1.15, fly ? 1 : b[2], fly, tm);
      });
    };
    puff(AX + 126, AY - 150, 1.74, tBird + 60, 28, 70);

    // the nearest: young firs in a drift, a hare, two heavy boughs reaching in from the sides
    r = seeded(31); s = sheet(1.52, AY + 198, 1, 2); gd = ground(AX - 480, AX + 480, AY + 198, 5, 3.1, r);
    band(s, gd, '#eef2f7', '#c0cce1');
    trees(s, [['f', -250, 52, 88, 0, { c: G2, c2: G3, snow: .62 }], ['f', -206, 34, 54, 0, { c: G1, c2: G2, snow: .62 }], ['f', 232, 46, 78, 0, { c: G2, c2: G3, snow: .62 }], ['f', 272, 32, 50, 0, { snow: .62 }]], on(gd, 6), r);
    trail(s, AX + 300, gd(AX + 300) + 44, AX + 170, gd(AX + 170) + 46, AX + 76, gd(AX + 76) + 15, 15);
    t = thing(s); hare(t, AX + 62, gd(AX + 62) + 11, 1, -1);
    t = thing(s); mound(t, AX - 128, gd(AX - 128) + 12, 54, 12, r);
    t = thing(s); bush(t, AX + 152, gd(AX + 152) + 13, 48, 34, r, 1);
    // each bough shakes its snow off as we set out, and springs back
    var bg = [[-1, AY - 436, FLY0 + 140], [1, AY - 360, FLY0 + 430]];
    bg.forEach(function (q) { q[3] = thing(s, { free: 1, minD: .55 }); bough(q[3], q[0], q[1], r); puff(AX + q[0] * 196, q[1] + 22, 1.5, q[2], 48, 150); });
    s.dyn = function (fog, tm, d, need, alpha) {
      bg.forEach(function (q) { var a = (U - q[2]) / 1000, x = AX + q[0] * 358;
        g.save(); g.translate(x, q[1]); g.rotate(a > 0 ? q[0] * .06 * Math.exp(-a * 2.4) * Math.sin(a * 10) : 0); g.translate(-x, -q[1]); stamp(q[3], need, fog, alpha); g.restore(); });
    };

    // ---- 2. the village. Far: a hill, a line of forest, two small houses
    r = seeded(37); s = sheet(2.8, AY + 126, 2, 0); gd = ground(AX - 800, AX + 800, AY + 122, 15, 1.7, r);
    [-398, -356, -318, -284, -160, -120, 104, 142, 280, 316, 356, 398].forEach(function (x, j) { fir(thing(s), AX + x, gd(AX + x) + 5, 26 + j % 3 * 9, 56 + j * 37 % 5 * 13, r, { c: GB, c2: '#1c4450', n: 3 }); });
    chim = [];
    [[-222, 58, 37, '#4a2f27', '#2f6a58'], [212, 62, 39, '#553426', '#a3382e']].forEach(function (h) { var t = thing(s); chim.push(izba(t, AX + h[0], gd(AX + h[0]) + 4, h[1], h[2], h[3], r, h[4])); });
    trees(s, [['b', -186, 0, 150, 5], ['b', 252, 0, 160, -5]], gd, r);
    band(s, gd, '#bcc8dc', '#a3b2cc'); s.dyn = smoke(chim, .7);

    // the street: four log houses, birches, a starling house; a well with a crane, a woodpile, fences, a snowman with a sledge
    r = seeded(41); s = sheet(2.55, AY + 150, 2, 1); gd = ground(AX - 740, AX + 740, AY + 148, 9, 2, r);
    trees(s, [['f', -296, 46, 112], ['f', -168, 30, 70], ['b', -76, 0, 200, -6], ['b', 278, 0, 186, 6], ['f', 308, 44, 108]], gd, r);
    chim = [];
    [[-222, 88, 54, '#4a2f27', '#3e64a8'], [-124, 64, 41, '#5d3a2a', '#2f6a58'], [128, 68, 43, '#5d3a2a', '#a3382e'], [224, 92, 56, '#4a2f27', '#3e64a8']].forEach(function (h) {
      var t = thing(s); chim.push(izba(t, AX + h[0], gd(AX + h[0]) + 4, h[1], h[2], h[3], r, h[4])); });
    t = thing(s); birdhouse(t, AX + 176, gd(AX + 176) + 4, 98);
    band(s, gd, '#ccd6e6', '#b0bed6');
    t = thing(s); well(t, AX + 54, gd(AX + 54) + 12);
    t = thing(s); woodpile(t, AX - 170, gd(AX - 170) + 10, 6, 4);
    [[-350, -272], [276, 350]].forEach(function (f) { fence(thing(s), AX + f[0], AX + f[1], on(gd, 7), r); });
    t = thing(s); snowman(t, AX - 40, gd(AX - 40) + 13, 1.1); t = thing(s); sled(t, AX - 8, gd(AX - 8) + 13, 1.2, 1);
    s.dyn = smoke(chim, 1);
    puff(AX - 70, AY - 30, 2.54, when(1.65), 10, 60);

    // the road: a haystack and a fox on a trail; the troika goes by
    r = seeded(43); s = sheet(2.34, AY + 178, 2, 2); gd = ground(AX - 700, AX + 700, AY + 176, 7, 2.7, r);
    band(s, gd, '#e9eef6', '#c0cce1');
    t = thing(s); haystack(t, AX - 214, gd(AX - 214) + 9, 78, 52, r);
    t = thing(s); fox(t, AX - 118, gd(AX - 118) + 10, 1.05, 1);
    t = thing(s); fence(t, AX + 214, AX + 340, on(gd, 8), r);
    t = thing(s); mound(t, AX - 316, gd(AX - 316) + 10, 60, 14, r);
    var road = gd;
    s.dyn = function (fog, tm, d) {
      var tx = AX - 150 + (U - 600) * .085, x, k;
      if (state === 'fly' && d < 1.4) say('sleigh');
      g.strokeStyle = 'rgba(128,148,190,.5)'; g.lineWidth = 1.2; g.beginPath();   // the lines its runners leave
      for (k = 0; k < 2; k++) { g.moveTo(AX - 520, road(AX - 520) + 14 + k * 4.5); for (x = AX - 496; x < tx - 92; x += 24) g.lineTo(x, road(x) + 14 + k * 4.5); g.lineTo(tx - 92, road(tx - 92) + 14 + k * 4.5); }
      g.stroke(); troika(tx, road(tx) + 15, tm, 1.5);
    };

    // paper snowflakes on threads
    s = sheet(2.55, 0, 2, 3, { drop: 1 }); var top2 = AY - 2.55 * ET, flk = [];
    [[-176, -250, 30, 0], [44, -340, 22, 1], [200, -214, 34, 2], [-290, -380, 24, 1], [118, -480, 26, 0]].forEach(function (q, j) {
      var t = thing(s, { free: 1, minD: .7 }), p = P(); flake6(p, 0, 0, q[2], q[3]); put(t, p, CREAM); flk.push([AX + q[0], AY + q[1], t, j]); });
    s.dyn = function (fog, tm, d, need, alpha) { flk.forEach(function (q) { hang(q[0], top2 - 80, q[1], tm, q[3], function () { stamp(q[2], need, fog, alpha); }); }); };

    // ---- 3. the town. Far: the church with its gold dome, the clock tower, roofs
    r = seeded(53); s = sheet(3.7, AY + 152, 3, 0); gd = ground(AX - 1000, AX + 1000, AY + 150, 3, 1.4, r);
    [[-438, 92, 204, '#263056', 0], [-352, 80, 150, '#3a2d4c', 3], [-176, 70, 168, '#27404f', 0], [170, 72, 160, '#3a2d4c', 2], [340, 84, 190, '#263056', 1], [430, 92, 150, '#27404f', 0]].forEach(function (h) {
      var t = thing(s); townhouse(t, AX + h[0], AY + 154, h[1], h[2], h[3], h[4], r, { lit: .34 }); });
    t = thing(s); church(t, AX - 264, AY + 154); t = thing(s); clocktower(t, AX + 254, AY + 154, 46, 330);
    band(s, gd, '#c2cce0', '#a9b6d0');

    // the street: houses with shops, a garland from side to side, a stall
    r = seeded(59); s = sheet(3.4, AY + 150, 3, 1); gd = ground(AX - 930, AX + 930, AY + 150, 3, 1.4, r);
    [[-358, 96, 240, '#2f3b66', 1, 0], [-270, 78, 172, '#5a3448', 0, 1], [-198, 64, 206, '#2b4a5e', 2, 1], [200, 66, 210, '#433a66', 3, 1], [272, 78, 178, '#2f4f45', 1, 1], [358, 96, 244, '#5a3448', 0, 0]].forEach(function (h, j) {
      var t = thing(s); townhouse(t, AX + h[0], AY + 154, h[1], h[2], h[3], h[4], r, { shop: h[5], gar: j % 2 === 0, lit: .62 }); });
    var wire = P(), gb = [], G0 = AY - 62, SAG = 30, GX = 170;
    function wy(x) { var u = (x - AX) / GX; return G0 + SAG * (1 - u * u); }
    wire.moveTo(AX - GX, wy(AX - GX)); for (x = AX - GX; x <= AX + GX; x += 5) wire.lineTo(x, wy(x));
    vec(s, wire, '#141a2e', { w: 1.3, sh: false, edge: false });
    for (i = 0; i < 15; i++) { x = AX - GX + 2 * GX * (i + .5) / 15; gb.push([x, wy(x) + 6, BULBS[i % 4], i]); }
    band(s, gd, '#d9e1ec', '#bac6dc');
    t = thing(s); stall(t, AX + 126, AY + 160, 70);
    var glow3 = twinkle(gb, 16);
    s.dyn = function (fog, tm, d, need, alpha) {
      gb.forEach(function (b) { g.fillStyle = b[2]; g.beginPath(); g.ellipse(b[0], b[1], 2.6, 3.8, 0, 0, 7); g.fill(); g.fillStyle = '#141a2e'; g.fillRect(b[0] - 1.4, b[1] - 4.4, 2.8, 2.4); });
      glow3(fog, tm, d, need, alpha);
    };

    // the square: the town's tree with presents under it, two lamps
    r = seeded(61); s = sheet(3.2, AY + 156, 3, 2); gd = ground(AX - 880, AX + 880, AY + 156, 3, 1.8, r);
    band(s, gd, '#e6ecf4', '#bfcbe0');
    t = thing(s); bulbs = deck(t, fir(t, AX - 128, AY + 168, 92, 180, r, { n: 5, snow: .34 }), AX - 128, r, 1); gifts(t, AX - 128, AY + 170, r);
    t = thing(s); lamp(t, AX - 60, AY + 166, 110); t = thing(s); lamp(t, AX + 70, AY + 166, 110);
    t = thing(s); mound(t, AX + 250, AY + 168, 70, 13, r); t = thing(s); mound(t, AX - 290, AY + 168, 64, 12, r);
    trail(s, AX + 52, AY + 300, AX + 118, AY + 250, AX + 112, AY + 184, 14); trail(s, AX - 36, AY + 306, AX - 104, AY + 262, AX - 108, AY + 190, 13);
    s.dyn = twinkle(bulbs, 8);
    puff(AX - 60, AY + 56, 3.19, when(2.25), 7, 26); puff(AX + 70, AY + 56, 3.19, when(2.32), 7, 26);

    // gold stars on threads
    s = sheet(3.4, 0, 3, 3, { drop: 1 }); var top3 = AY - 3.4 * ET, sts = [];
    [[-140, -210, 18], [22, -290, 14], [156, -186, 20], [300, -330, 16], [-262, -420, 15]].forEach(function (q, j) {
      var t = thing(s, { free: 1, minD: .7 }), p = P(), p2 = P(); star(p, 0, 0, q[2], 5, .45); put(t, p, '#e9b949'); star(p2, 0, 0, q[2] * .42, 5, .45); put(t, p2, '#f8e2a4', { sh: false, edge: false });
      sts.push([AX + q[0], AY + q[1], t, j + 4]); });
    s.dyn = function (fog, tm, d, need, alpha) { sts.forEach(function (q) { hang(q[0], top3 - 80, q[1], tm, q[3], function () { stamp(q[2], need, fog, alpha); }); }); };

    // ---- 4. the yard. Behind the arch: firs in lights, a snowman
    r = seeded(67); s = sheet(4.6, AY + 162, 4, 0); gd = ground(AX - 1230, AX + 1230, AY + 160, 4, 2.2, r); bulbs = [];
    [[-272, 100, 206, 1], [282, 108, 220, 1], [-350, 62, 124, 0], [358, 58, 116, 0]].forEach(function (q) {
      var t = thing(s), tr = fir(t, AX + q[0], AY + 168, q[1], q[2], r, { snow: .4 }); if (q[3]) bulbs = bulbs.concat(deck(t, tr, AX + q[0], r, 0)); });
    band(s, gd, '#d2dbe9', '#b4c1d8');
    t = thing(s); snowman(t, AX - 214, AY + 174, 1.4);
    s.dyn = twinkle(bulbs, 9);

    // the candle arch, carved in light wood in two layers: firs, deer, a little house and a church under it, seven flames on it
    r = seeded(71); s = sheet(4.35, AY + 154, 4, 1);
    var arch = P(), back = P(), base = P(), figs = P(), ant = P(), cand = P(), holder = P(), lw = P(), CX = AX, CY = AY + 142, RO = 198, RI = 168, cands = [], a, bx, by;
    back.arc(CX, CY, RO + 4.5, Math.PI, 0); back.lineTo(CX + RI - 4.5, CY); back.arc(CX, CY, RI - 4.5, 0, Math.PI, true); back.closePath();
    arch.arc(CX, CY, RO, Math.PI, 0); arch.lineTo(CX + RI, CY); arch.arc(CX, CY, RI, 0, Math.PI, true); arch.closePath();
    for (i = 0; i <= 15; i++) { a = Math.PI + Math.PI * i / 15; hole(arch, CX + Math.cos(a) * 183, CY + Math.sin(a) * 183, 3.8); }
    for (i = 0; i < 24; i++) { a = Math.PI + Math.PI * (i + .5) / 24; bx = CX + Math.cos(a) * RI; by = CY + Math.sin(a) * RI; arch.moveTo(bx, by); arch.arc(bx - Math.cos(a), by - Math.sin(a), 6, a - Math.PI / 2, a + Math.PI / 2, false); }
    base.rect(CX - 214, CY - 2, 428, 16);
    [[-150, 44, 86], [150, 48, 92]].forEach(function (q) { for (var k = 0; k < 3; k++) poly(figs, [CX + q[0] - q[1] / 2 * (1 - k * .26), CY - q[2] * k * .3, CX + q[0], CY - q[2] * (.46 + k * .27), CX + q[0] + q[1] / 2 * (1 - k * .26), CY - q[2] * k * .3]); });
    poly(figs, [CX - 62, CY, CX - 62, CY - 26, CX - 44, CY - 44, CX - 26, CY - 26, CX - 26, CY]);
    poly(figs, [CX + 50, CY, CX + 50, CY - 22, CX + 58, CY - 34, CX + 58, CY - 44, CX + 62, CY - 44, CX + 62, CY - 34, CX + 70, CY - 22, CX + 70, CY]);
    deer(figs, ant, CX - 100, CY, .62, 1); deer(figs, ant, CX + 104, CY, .62, -1);
    lw.rect(CX - 49, CY - 20, 10, 10); lw.rect(CX + 57, CY - 16, 6, 9);
    [162, 135, 110, 90, 70, 45, 18].forEach(function (deg) { var a3 = deg * Math.PI / 180, bx = CX + Math.cos(a3) * RO, by = CY - Math.sin(a3) * RO;
      poly(holder, [bx - 8, by + 4, bx + 8, by + 4, bx + 6, by - 4, bx - 6, by - 4]); cand.rect(bx - 4.5, by - 33, 9, 30); cands.push([bx, by - 34]); });
    vec(s, back, '#b0803f'); vec(s, arch, '#dcae62', { rule: 'evenodd' }); vec(s, base, '#a8763f'); vec(s, figs, '#c99647'); vec(s, ant, '#c99647', { w: 1.4, sh: false });
    vec(s, lw, LIT, { sh: false, edge: false, raw: true }); vec(s, holder, '#b8833d'); vec(s, cand, '#f4efe4');
    gd = ground(AX - 1160, AX + 1160, CY + 12, 4, 2.4, r); band(s, gd, '#e3e9f2', '#bfcbe0');
    s.lights.push([CX - 44, CY - 15, 22, '#ffc861']);
    s.dyn = function (fog, tm, d, need, alpha) {
      if (state === 'fly' && d < .75) say('chime');
      cands.forEach(function (q, j) { flame(q[0], q[1], tm, j, 1.3); });
      g.globalCompositeOperation = 'lighter';
      var near = alpha * clamp((d - .35) / .45); cands.forEach(function (q, j) { shine(q[0], q[1] - 8, 36, '#ffc861', near * (.7 + .2 * Math.sin(tm * 11 + j * 2))); });
      g.globalCompositeOperation = 'source-over'; g.globalAlpha = alpha;
    };

    // the gate: two posts with lanterns, the fence running off to both sides
    r = seeded(73); s = sheet(4.15, AY + 166, 4, 2); gd = ground(AX - 1120, AX + 1120, AY + 166, 4, 2.6, r);
    band(s, gd, '#eef2f7', '#c4cfe3');
    trail(s, AX - 30, AY + 300, AX + 26, AY + 232, AX - 4, AY + 178, 15);
    [-1, 1].forEach(function (sd) {
      var t = thing(s); fence(t, AX + (sd < 0 ? -600 : 258), AX + (sd < 0 ? -258 : 600), on(gd, 8), r, '#6a4634');
      t = thing(s); gatepost(t, AX + sd * 246, gd(AX + sd * 246) + 10);
      t = thing(s); bush(t, AX + sd * 318, gd(AX + sd * 318) + 14, 60, 38, r, sd > 0);
    });

    // ---- 5. Katya's house. Far behind it: a ridge with dark forest
    r = seeded(83); s = sheet(6.2, AY + 150, 5, 0); gd = ground(AX - 1640, AX + 1640, AY + 138, 26, 1.3, r);
    [-1, 1].forEach(function (sd) { var t = thing(s), x; for (x = 470; x < 1320; x += 50 + r() * 44) fir(t, AX + sd * x, gd(AX + sd * x) + 6, 56 + r() * 40, 120 + r() * 110, r, { c: '#1d2f4c', c2: '#22395a', n: 3, snow: .4 }); });
    band(s, gd, '#8e9cc0', '#7e8db4');

    // the house: a log wall, the carved white frame of the window with blue shutters, snow and icicles, a wreath round the attic window
    r = seeded(89); s = sheet(ZH, AY + 262, 5, 1);
    var wall = P(), logs = P(), ends = P(), roofS = P(), barge = P(), attic = P(), atticL = P(), nal = P(), blue = P(), sill = P(), shut = P(), bat = P(), mot = P(), ice = P(), cap2 = P(), RY = AY - 262, PK = AY - 520, T = 34, yy, hx;
    wall.moveTo(AX - 440, AY + 900); wall.lineTo(AX - 440, RY); wall.lineTo(AX, PK); wall.lineTo(AX + 440, RY); wall.lineTo(AX + 440, AY + 900); wall.closePath();
    wall.rect(AX - HW, AY - HH, 2 * HW, 2 * HH);
    for (yy = PK + 30; yy < AY + 300; yy += 24) { hx = yy < RY ? 440 * (yy - PK) / (RY - PK) : 440;
      if (yy > AY - HH - 26 && yy < AY + HH + 40) { logs.moveTo(AX - hx, yy); logs.lineTo(AX - 140, yy); logs.moveTo(AX + 140, yy); logs.lineTo(AX + hx, yy); } else { logs.moveTo(AX - hx, yy); logs.lineTo(AX + hx, yy); }
      if (yy > RY) { dot(ends, AX - 440, yy - 12, 11); dot(ends, AX + 440, yy - 12, 11); } }
    roofS.moveTo(AX - 500, RY + 30); roofS.lineTo(AX, PK - 40); roofS.lineTo(AX + 500, RY + 30); roofS.lineTo(AX + 470, RY + 46); roofS.lineTo(AX, PK - 40 + T * 1.3); roofS.lineTo(AX - 470, RY + 46); roofS.closePath();
    for (i = 0; i <= 18; i++) { u = i / 18; bx = AX - 470 + 470 * u; by = RY + 46 + (PK - 40 + T * 1.3 - RY - 46) * u;
      barge.moveTo(bx + 9, by); barge.arc(bx, by, 9, 0, Math.PI); barge.moveTo(2 * AX - bx + 9, by); barge.arc(2 * AX - bx, by, 9, 0, Math.PI);
      if (i % 2 && i < 17) { a = 12 + r() * 30; poly(ice, [bx - 3.5, by + 8, bx + 3.5, by + 8, bx, by + 8 + a]); a = 12 + r() * 30; poly(ice, [2 * AX - bx - 3.5, by + 8, 2 * AX - bx + 3.5, by + 8, 2 * AX - bx, by + 8 + a]); } }
    attic.arc(AX, AY - 390, 34, 0, 7); attic.moveTo(AX + 26, AY - 390); attic.arc(AX, AY - 390, 26, 0, 7, true); attic.rect(AX - 26, AY - 392, 52, 4); attic.rect(AX - 2, AY - 416, 4, 52); atticL.arc(AX, AY - 390, 26, 0, 7);
    nal.rect(AX - HW - 26, AY - HH - 8, 26, 2 * HH + 16); nal.rect(AX + HW, AY - HH - 8, 26, 2 * HH + 16);
    for (i = 0; i < 7; i++) { diamond(nal, AX - HW - 13, AY - HH + 20 + i * 52, 5, 7, 1); diamond(nal, AX + HW + 13, AY - HH + 20 + i * 52, 5, 7, 1); }
    nal.moveTo(AX - HW - 40, AY - HH - 6); nal.lineTo(AX - HW - 40, AY - HH - 26); nal.bezierCurveTo(AX - HW - 20, AY - HH - 34, AX - 60, AY - HH - 96, AX, AY - HH - 104);
    nal.bezierCurveTo(AX + 60, AY - HH - 96, AX + HW + 20, AY - HH - 34, AX + HW + 40, AY - HH - 26); nal.lineTo(AX + HW + 40, AY - HH - 6); nal.closePath();
    nal.moveTo(AX + 38, AY - HH - 22); nal.arc(AX, AY - HH - 22, 38, 0, Math.PI, true); nal.closePath();
    for (i = 0; i < 7; i++) { a = Math.PI + Math.PI * (i + .5) / 7; nal.moveTo(AX + Math.cos(a) * 46, AY - HH - 22 + Math.sin(a) * 46); nal.lineTo(AX + Math.cos(a - .12) * 62, AY - HH - 22 + Math.sin(a - .12) * 62); nal.lineTo(AX + Math.cos(a + .12) * 62, AY - HH - 22 + Math.sin(a + .12) * 62); nal.closePath(); }
    nal.moveTo(AX - HW - 40, AY + HH + 4); nal.lineTo(AX + HW + 40, AY + HH + 4); nal.lineTo(AX + HW + 40, AY + HH + 22);
    for (x = AX + HW + 40; x > AX - HW - 40; x -= 20) { nal.quadraticCurveTo(x - 4, AY + HH + 42, x - 10, AY + HH + 44); nal.quadraticCurveTo(x - 16, AY + HH + 42, x - 20, AY + HH + 22); }
    nal.closePath();
    blue.moveTo(AX + 30, AY - HH - 22); blue.arc(AX, AY - HH - 22, 30, 0, Math.PI, true); blue.closePath(); blue.rect(AX - HW - 34, AY + HH + 10, 2 * HW + 68, 4);
    sill.moveTo(AX - HW - 44, AY + HH + 6); sill.quadraticCurveTo(AX - HW - 40, AY + HH - 10, AX - HW, AY + HH - 6); sill.quadraticCurveTo(AX, AY + HH - 14, AX + HW, AY + HH - 6); sill.quadraticCurveTo(AX + HW + 40, AY + HH - 10, AX + HW + 44, AY + HH + 6); sill.closePath();
    // snow lying on the top of the frame and on the shutters
    cap2.moveTo(AX - HW - 43, AY - HH - 23); cap2.bezierCurveTo(AX - HW - 20, AY - HH - 41, AX - 60, AY - HH - 105, AX, AY - HH - 113); cap2.bezierCurveTo(AX + 60, AY - HH - 105, AX + HW + 20, AY - HH - 41, AX + HW + 43, AY - HH - 23);
    cap2.bezierCurveTo(AX + HW + 14, AY - HH - 31, AX + 56, AY - HH - 90, AX, AY - HH - 98); cap2.bezierCurveTo(AX - 56, AY - HH - 90, AX - HW - 14, AY - HH - 31, AX - HW - 43, AY - HH - 23); cap2.closePath();
    [-1, 1].forEach(function (sd) {
      var x0 = AX + sd * (HW + 28) - (sd < 0 ? 64 : 0), cx = x0 + 32, k;
      shut.rect(x0, AY - HH + 2, 64, 2 * HH - 4);
      for (k = 0; k < 3; k++) bat.rect(x0, AY - HH + 28 + k * 148, 64, 12);
      diamond(mot, cx, AY - 76, 13, 23); diamond(mot, cx, AY + 72, 13, 23); [-122, -30, 26, 118].forEach(function (dy) { dot(mot, cx, AY + dy, 4); });
      lump(cap2, cx, AY - HH + 3, 72, 9);
    });
    vec(s, wall, '#5c3a2c', { rule: 'evenodd', sh: false, edge: false }); vec(s, logs, '#3c2419', { w: 2.4, sh: false, edge: false }); vec(s, ends, '#6e4835', { sh: false });
    vec(s, attic, CREAM, { rule: 'evenodd' }); vec(s, atticL, '#ffd38a', { sh: false, edge: false, raw: true }); vec(s, attic, CREAM, { sh: false, edge: false });
    t = thing(s); wreath(t, AX, AY - 390, 47, r);
    vec(s, roofS, SNOW); vec(s, barge, CREAM, { sh: false }); vec(s, ice, '#dbe8f5', { sh: false });
    vec(s, shut, '#3e64a8'); vec(s, bat, '#34568f', { sh: false, edge: false }); vec(s, mot, CREAM, { sh: false, edge: false });
    vec(s, nal, CREAM, { rule: 'evenodd' }); vec(s, blue, '#3e64a8', { sh: false, edge: false }); vec(s, sill, '#f4f7fb', { sh: false }); vec(s, cap2, '#f4f7fb', { sh: false });
    s.lights.push([AX, AY - 390, 70, '#ffc861']);
    var eb = [], ic2 = new Path2D();
    for (i = 1; i < 16; i++) { u = i / 16; by = RY + 52 + (PK - 40 + T * 1.3 - RY - 52) * u + 8; eb.push([AX - 470 + 470 * u, by, BULBS[i % 4], i], [AX + 470 - 470 * u, by, BULBS[(i + 2) % 4], i + 16]); }
    for (i = 0; i < 9; i++) { x = AX - HW + 12 + i * 22; ic2.moveTo(x - 3, AY - HH - 7); ic2.lineTo(x + 3, AY - HH - 7); ic2.lineTo(x, AY - HH + 2 + i * 7 % 5 * 5); ic2.closePath(); }
    s.dyn = function (fog, tm, d, need, alpha) {
      // warm light from the window on the logs and the snow
      g.globalCompositeOperation = 'lighter'; shine(AX, AY + 10, 330 + 120 * open, '#ffb757', alpha * (.34 + .16 * open)); shine(AX, AY + HH + 70, 200, '#ffc861', alpha * .25);
      eb.forEach(function (b) { shine(b[0], b[1], 16, b[2], alpha * (.5 + .5 * Math.sin(tm * 2.2 + b[3] * 1.3))); });
      g.globalCompositeOperation = 'source-over'; g.globalAlpha = alpha;
      eb.forEach(function (b) { g.fillStyle = b[2]; g.beginPath(); g.ellipse(b[0], b[1], 3, 4.4, 0, 0, 7); g.fill(); });
      // the glass is a hole through to the room; the two casements open inwards as we come close
      g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000'; g.fillRect(AX - HW, AY - HH, 2 * HW, 2 * HH); g.globalCompositeOperation = 'source-over';
      var th = open * 1.42, cs = Math.cos(th), dk = Math.sin(th), ca = alpha * sm((cs - .15) / .45);   // turned edge-on they are out of the way: they fade as they open
      [[AX - HW, 1, panes[0]], [AX + HW, -1, panes[1]]].forEach(function (cm) {
        if (ca < .01) return;
        g.save(); g.globalAlpha = ca; g.translate(cm[0], AY - HH); g.scale(cm[1] * cs, 1); g.drawImage(cm[2], 0, 0, HW, 2 * HH);
        if (dk > .01) { g.fillStyle = 'rgba(30,18,14,' + (.32 * dk).toFixed(3) + ')'; g.fillRect(0, 0, HW, 2 * HH); }
        g.restore();
      });
      g.fillStyle = '#e4eef9'; g.fill(ic2);
      bullfinch(AX - HW - 20, AY + HH - 16, 2, 1, false, tm);
    };
    puff(AX - 52, AY - HH - 50, ZH - .05, when(ZH - 1.74), 12, 120); puff(AX + 58, AY - HH - 50, ZH - .05, when(ZH - 1.62), 12, 120);

    // under the window: bushes with berries, a woodpile, a sledge
    r = seeded(97); s = sheet(5.15, AY + 270, 5, 2); gd = ground(AX - 1380, AX + 1380, AY + 268, 6, 4, r);
    band(s, gd, '#f1f4f9', '#c9d4e6');
    t = thing(s); woodpile(t, AX - 322, gd(AX - 322) + 10, 10, 5);
    t = thing(s); sled(t, AX + 316, gd(AX + 316) + 11, 2.6, -1);
    t = thing(s); bush(t, AX - 156, gd(AX - 156) + 13, 88, 52, r, 1); t = thing(s); bush(t, AX + 164, gd(AX + 164) + 13, 82, 48, r, 1);

    pack(AT[1]);
  }

  // far sheets first; each stands up a little after the one behind it
  function order() {
    SH.sort(function (a, b) { return b.z - a.z || a.i - b.i; });
    BK = [[]]; SH.forEach(function (s) { s.delay = RISE0 + RISE_GAP * (5 - s.flat) + 45 * s.sub; BK.push([]); });
  }

  // ------------------------------------------------------------------ the sky, painted once per screen size
  // a paper cloud: a flat bank with a scalloped top, its edge lit by the moon
  function cloud(q, x, y, w, h, r, col) {
    var a = [], i, k;
    for (i = 0; i < 9; i++) { var u = (i + .5) / 9, rr = h * (.3 + .7 * Math.sin(u * Math.PI)) * (.75 + r() * .5); a.push(x - w / 2 + w * u, y - rr * .45, rr); }
    a.push(x - w / 2, y - h * .2, h * .2, x + w / 2, y - h * .2, h * .2);
    function all(dx, dy, st) { q.fillStyle = st; q.beginPath(); for (k = 0; k < a.length; k += 3) { q.moveTo(a[k] + dx + a[k + 2], a[k + 1] + dy); q.arc(a[k] + dx, a[k + 1] + dy, a[k + 2], 0, 7); } q.rect(x - w / 2 + dx, y - h * .4 + dy, w, h * .4); q.fill(); }
    all(1.6, 2.4, INK + '.22)'); all(-.5, -.8, 'rgba(255,255,255,.1)'); all(0, 0, col);
  }
  function paintSky() {
    var s = canvas(VW * dpr, VH * dpr), q = s.getContext('2d'), gr, i, r = seeded(3);
    q.scale(dpr, dpr);
    gr = q.createLinearGradient(0, 0, 0, VH); gr.addColorStop(0, '#0b1530'); gr.addColorStop(.55, '#1a2b54'); gr.addColorStop(1, '#33467a');
    q.fillStyle = gr; q.fillRect(0, 0, VW, VH);
    gr = q.createRadialGradient(SX, SY + VH * .1, 0, SX, SY + VH * .1, VH * .6); gr.addColorStop(0, 'rgba(255,190,110,.16)'); gr.addColorStop(1, 'rgba(255,190,110,0)'); q.fillStyle = gr; q.fillRect(0, 0, VW, VH);
    stars = []; for (i = 0; i < 80; i++) stars.push([r() * VW, r() * VH * .62, .5 + r() * 1.1, r() * 6]);
    // a few stars cut with four points
    q.fillStyle = 'rgba(255,246,222,.8)';
    for (i = 0; i < 7; i++) { var p = P(), sx = VW * (.06 + r() * .7), sy = VH * (.1 + r() * .42); star(p, sx, sy, 2.6 + r() * 2.4, 4, .3); q.fill(p.p); }
    // a paper moon behind the bough, cut on its own little canvas; banks of cloud under it
    var pb = o.pad ? o.pad() : { top: VH * .2 }, mr = 20, mx = VW * .84, my = Math.max(62, Math.min(VH * .15, pb.top - 34)), ms = Math.ceil(mr * 2.4 * dpr), mc = canvas(ms, ms), mq = mc.getContext('2d');
    gr = q.createRadialGradient(mx, my, mr, mx, my, mr * 4); gr.addColorStop(0, 'rgba(255,240,205,.2)'); gr.addColorStop(1, 'rgba(255,240,205,0)'); q.fillStyle = gr; q.fillRect(mx - mr * 4, my - mr * 4, mr * 8, mr * 8);
    cloud(q, VW * .2, VH * .3, VW * .56, 9, r, '#142147'); cloud(q, VW * .8, VH * .4, VW * .5, 8, r, '#17264d');
    mq.scale(dpr, dpr); mq.fillStyle = INK + '.3)'; mq.beginPath(); mq.arc(mr * 1.2 + 1.6, mr * 1.2 + 2.2, mr, 0, 7); mq.fill();
    mq.fillStyle = '#f3e6c4'; mq.beginPath(); mq.arc(mr * 1.2, mr * 1.2, mr, 0, 7); mq.fill();
    mq.globalCompositeOperation = 'destination-out'; mq.beginPath(); mq.arc(mr * 1.2 + 9, mr * 1.2 - 7, mr * .84, 0, 7); mq.fill();
    q.drawImage(mc, mx - mr * 1.2, my - mr * 1.2, mr * 2.4, mr * 2.4);
    cloud(q, VW * .84, my + mr * 2.2, VW * .4, 8, r, '#1b2a54');
    sky = s;
  }

  // ------------------------------------------------------------------ snow. It falls in the space the camera flies through
  // The flakes' sprites, in cells: 0 small and sharp, 1 soft, 2 out of focus, 3..5 clumps, 6..8 cut from paper;
  // the second row is the first out of focus (drawn small and stretched back: the only blur an iPhone canvas gives for free)
  var SN = null, SC = 96, FLK = [], BK = [[]], puffs = [], tBird = 0, RC = 1, RS = 0, cvel = 0;
  function snowSprites() {
    var h = SC / 2, q, i, j, gr, r = seeded(77), tmp, p;
    SN = canvas(SC * 9, SC * 2); q = SN.getContext('2d');
    function rad(i, st) { q.setTransform(1, 0, 0, 1, i * SC + h, h); gr = q.createRadialGradient(0, 0, 0, 0, 0, h - 3); st.forEach(function (s) { gr.addColorStop(s[0], 'rgba(255,255,255,' + s[1] + ')'); }); q.fillStyle = gr; q.fillRect(-h, -h, SC, SC); }
    rad(0, [[0, 1], [.62, 1], [.84, .5], [1, 0]]); rad(1, [[0, 1], [.3, .8], [.6, .32], [1, 0]]); rad(2, [[0, .9], [.3, .72], [.65, .3], [1, 0]]);
    for (i = 3; i < 6; i++) { q.setTransform(1, 0, 0, 1, i * SC + h, h);
      for (j = 0; j < 6; j++) { var a = r() * 6.28, d = j ? h * (.2 + r() * .26) : 0, rr = h * (j ? .2 + r() * .2 : .34), x = Math.cos(a) * d, y = Math.sin(a) * d;
        gr = q.createRadialGradient(x, y, 0, x, y, rr); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.6, 'rgba(255,255,255,.86)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); q.fillStyle = gr; q.fillRect(-h, -h, SC, SC); } }
    for (i = 6; i < 9; i++) { q.setTransform(1, 0, 0, 1, i * SC + h, h); p = P(); flake6(p, 0, 0, h - 7, i - 6);
      q.fillStyle = INK + '.22)'; q.translate(1.4, 2); q.fill(p.p); q.translate(-1.4, -2); q.fillStyle = '#f7f4ee'; q.fill(p.p); }
    tmp = canvas(SC * 9 / 6, SC / 6); tmp.getContext('2d').drawImage(SN, 0, 0, SC * 9, SC, 0, 0, SC * 9 / 6, SC / 6);
    q.setTransform(1, 0, 0, 1, 0, 0); q.drawImage(tmp, 0, 0, SC * 9 / 6, SC / 6, 0, SC, SC * 9, SC);
  }
  // Five shells of depth, the nearest thin and close to the eye. A flake keeps its place in its shell: as the camera goes forward it comes nearer,
  // passes, and starts again at the shell's far side. [nearest, farthest, how many, size from, to, opacity, fall, sway]
  function snowField() {
    var r = seeded(909);
    FLK = [];
    [[.1, .42, 52, 2.4, 5, .8, 30, 3], [.12, 1, 180, 1.9, 3.6, .95, 30, 6], [.3, 2.4, 220, 3, 5.4, .92, 32, 10], [1.6, 4.4, 170, 4.6, 8, .85, 46, 18], [3.6, 7, 90, 6.5, 11, .66, 70, 30]].forEach(function (q, ci) {
      for (var i = 0; i < q[2]; i++) {
        var k = ci > 3 ? 0 : ci === 3 ? i % 2 : ci === 2 ? (i % 3 ? i % 3 === 1 ? 3 + (i / 3 | 0) % 3 : 1 : 0) : ci === 0 ? (i % 5 < 3 ? 2 : 13 + i % 3) : i % 12 === 0 ? 6 + (i / 12 | 0) % 3 : i % 3 ? 3 + (i >> 1) % 3 : 1;
        FLK.push({ z0: q[0], zm: q[1], L: q[1] - q[0], z: r(), x: r(), y: r(), r: (q[3] + r() * (q[4] - q[3])) * (k % 10 > 5 ? 2.7 : k % 10 > 2 ? 1.35 : 1), a: q[5] * (.7 + .3 * r()), v: q[6] * (.75 + .5 * r()), sw: q[7], w: r() * 6.28, k: k, q: r(), d: 1 });
      }
    });
  }
  // snow shaken off a bough: at x, y of a sheet at depth z, at a moment of the flight (ms), n flakes, w wide
  function puff(x, y, z, t0, n, w) { var r = seeded(puffs.length * 7 + 3), a = [], i; for (i = 0; i < n * 5; i++) a.push(r()); puffs.push({ x: x - AX, y: y - AY, z: z, t: t0, n: n, w: w, r: a }); }

  // one flake on the screen: xr, yr its place from the axis, d its distance, r its size; kind is its sprite
  function spot(xr, yr, d, r, a, kind, tm, f) {
    var k = B / d, px = (xr - ex) * k, py = (yr - ey) * k, sx = SX + px * RC - py * RS, sy = SY + px * RS + py * RC, rr = r * k, st, an, cs, sn;
    if (a <= .004 || sx < -rr * 3 || sx > VW + rr * 3 || sy < -rr * 3 || sy > VH + rr * 3) return;
    if (rr < .6) { a *= rr / .6; rr = .6; }
    st = cvel * Math.sqrt(px * px + py * py) / d / 60;   // how far it moves in a frame as we fly: fast ones smear along their way
    if (kind > 5 && kind < 9) {
      an = f.w + tm * (f.q - .5) * 1.6; cs = Math.cos(an) * dpr; sn = Math.sin(an) * dpr; g.globalAlpha = a;
      g.setTransform(cs, sn, -sn, cs, sx * dpr, sy * dpr); g.drawImage(SN, kind * SC, rr * dpr > SC * .8 ? SC : 0, SC, SC, -rr, -rr, rr * 2, rr * 2); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    } else if (st > rr * .35) {
      st = Math.min(st * .55, rr * 2.4); an = Math.atan2(sy - SY, sx - SX); cs = Math.cos(an) * dpr; sn = Math.sin(an) * dpr; g.globalAlpha = a * (.4 + .6 * rr / (rr + st));
      g.setTransform(cs, sn, -sn, cs, sx * dpr, sy * dpr); g.drawImage(SN, kind % 10 * SC, kind > 9 ? SC : 0, SC, SC, -rr - st, -rr, (rr + st) * 2, rr * 2); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    } else { g.globalAlpha = a; g.drawImage(SN, kind % 10 * SC, kind > 9 ? SC : 0, SC, SC, sx - rr, sy - rr, rr * 2, rr * 2); }
  }
  // every flake goes behind the first sheet nearer than it: its bucket is drawn right after the sheet behind it
  function sortSnow() {
    var n = SH.length, i, j, f, z;
    for (i = 0; i <= n; i++) BK[i].length = 0;
    for (i = 0; i < FLK.length; i++) {
      f = FLK[i]; if (f.q > storm) continue;
      f.d = f.z0 + mod(f.z * f.L - c, f.L); z = c + f.d; if (z > ZH - .03) continue;   // none inside the house
      for (j = n - 1; j >= 0 && SH[j].z <= z; j--);
      BK[j + 1].push(f);
    }
    for (i = 0; i < puffs.length; i++) { f = puffs[i]; if (U < f.t || U > f.t + 2900 || f.z - c < .12) continue; for (j = n - 1; j >= 0 && SH[j].z <= f.z; j--); BK[j + 1].push(f); }
  }
  function drawSnow(b, tm) {
    var L = BK[b], i, j, f, m, W2, H2, age, a, q, life, d, big;
    for (i = 0; i < L.length; i++) {
      f = L[i];
      if (f.n) {   // a puff: a pale cloud of powder and flakes that fall out of it
        age = (U - f.t) / 1000;
        for (j = 0; j < f.n; j++) { q = j * 5; a = age - f.r[q] * .3; life = 1.2 + f.r[q + 1] * 1.2; if (a <= 0 || a >= life) continue;
          d = f.z - f.r[q + 2] * .16 * a - c; big = j % 4 === 0; m = 1 - a / life;
          spot(f.x + (f.r[q + 3] - .5) * f.w * (big ? .25 + .6 * a : .3 + .9 * a) + Math.sin(a * 3 + q) * 3, f.y + f.r[q + 4] * 10 + (big ? 14 : 16) * a + (big ? 10 : 50) * a * a, d,
            big ? 7 + 20 * a : 2.2 + f.r[q + 1] * 3, (big ? .6 * m * Math.sqrt(m) : m) * Math.min(1, a * 9) * clamp((d - .1) / .14), big ? 2 : j % 4 === 1 ? 3 + j % 3 : 0, tm, f); }
        continue;
      }
      m = f.zm * 1.12; W2 = (EL + ER) * m + 40; H2 = (ET + EB) * m + 40;
      spot(mod(f.x * W2 + Math.sin(tm * .55 + f.w) * f.sw + tm * f.zm * 2.2, W2) - EL * m - 20, mod(f.y * H2 + tm * f.v, H2) - ET * m - 20, f.d, f.r,
        f.a * clamp((f.d - .1) / .14) * clamp((f.zm - f.d) / (f.L * .16)) * (f.z0 > .2 ? clamp((f.d - f.z0) / (f.L * .12)) : 1) * clamp((storm - f.q) * 16), f.k, tm, f);   // the last: it comes in softly as the snowfall thickens
    }
  }

  // ------------------------------------------------------------------ drawing one frame
  function paintV(s) { if (s.w) { g.lineWidth = s.w; g.stroke(s.p); } else g.fill(s.p, s.rule); }
  // vector shapes: the shadow they cast (in two steps, so that its edge is soft), the cut edge catching light, then the paper itself
  function drawVecs(L, i0, i1, fog) {
    var i, s;
    g.fillStyle = g.strokeStyle = INK + '.2)'; g.save();
    g.translate(1.5, 2.2); for (i = i0; i < i1; i++) if (L[i].sh) paintV(L[i]);
    g.translate(1.5, 2.2); for (i = i0; i < i1; i++) if (L[i].sh) paintV(L[i]);
    g.restore(); g.fillStyle = 'rgba(255,255,255,.22)'; g.save(); g.translate(-.7, -.9);
    for (i = i0; i < i1; i++) if (L[i].edge) paintV(L[i]);
    g.restore();
    for (i = i0; i < i1; i++) { s = L[i]; g.fillStyle = g.strokeStyle = s.raw ? s.css : tint(s.c, fog); paintV(s); }
  }
  // the snow of a sheet is the page itself: it does not fold up with the scenery, it only fades in under it. yb: nearer snow covers it from there down
  function drawBand(s, it, fog, alpha, yb) {
    var p = it.pts, n = p.length, i, gr, a = alpha, up = s.rise !== 1;
    if (it.top > yb) return;
    if (up) { a = alpha * clamp(s.rise * 1.5 - .25); if (a <= 0) return; g.save(); g.globalAlpha = a; g.translate(0, s.gy); g.scale(1, 1 / s.rise); g.translate(0, -s.gy); }
    yb = Math.min(yb, it.top + 2600);
    g.beginPath(); g.moveTo(p[0], p[1] - 1); for (i = 2; i < n; i += 2) g.lineTo(p[i], p[i + 1] - 1);   // the sheet's soft shadow on what stands behind it
    g.strokeStyle = INK + '.09)'; g.lineWidth = 9; g.stroke(); g.lineWidth = 4.5; g.stroke();
    g.beginPath(); g.moveTo(p[0], yb); for (i = 0; i < n; i += 2) g.lineTo(p[i], p[i + 1]); g.lineTo(p[n - 2], yb); g.closePath();
    gr = g.createLinearGradient(0, it.top, 0, it.top + 170); gr.addColorStop(0, tint(it.c, fog)); gr.addColorStop(1, tint(it.c2, fog)); g.fillStyle = gr; g.fill();
    g.beginPath(); g.moveTo(p[0], p[1] + .6); for (i = 2; i < n; i += 2) g.lineTo(p[i], p[i + 1] + .6);   // its cut edge catches the light
    g.strokeStyle = 'rgba(255,255,255,' + (.6 - fog * .5).toFixed(2) + ')'; g.lineWidth = 1.2; g.stroke();
    if (up) g.restore();
  }
  function drawSheet(s, d, tm) {
    var k = B / d, fog = clamp((d - 1.6) / 4.1) * .6, alpha = clamp((d - .1) / .16), need = k * dpr, L = s.list, n = L.length, i, j, it, up = s.rise !== 1;
    if (s.rise <= .002 || alpha <= 0) return;
    g.save(); g.translate(SX, SY); if (roll) g.rotate(roll); g.scale(k, k); g.translate(-AX - ex, -AY - ey + s.dy);
    if (up) { if (s.drop) { g.translate(0, -(1 - s.rise) * 420); alpha *= clamp(s.rise * 1.6); } else { g.translate(0, s.gy); g.scale(1, s.rise); g.translate(0, -s.gy); } }
    g.globalAlpha = alpha; g.lineCap = g.lineJoin = 'round';
    // what of the sheet can be seen: the view at its depth, less what nearer snow covers
    var m = (Math.abs(roll) * 420 + 3) / k, x0 = AX + ex - SX / k - m, x1 = AX + ex + (VW - SX) / k + m, y0 = AY + ey - s.dy - SY / k - m, y1 = AY + ey - s.dy + (Math.min(VH, s.cut) - SY) / k + m;
    if (up) { y0 = -1e9; y1 = 1e9; }
    for (i = 0; i < n; i++) {
      it = L[i];
      if (it.at) { if (it.c >= x0 && it.a <= x1 && it.d >= y0 && it.b <= y1) stamp(it, need, fog, alpha); }
      else if (it.v === 2) drawBand(s, it, fog, alpha, y1);
      else { for (j = i; j < n && L[j].v === 1; j++); drawVecs(L, i, j, fog); i = j - 1; }
    }
    if (s.rise < .3) { g.restore(); return; }   // lights of a sheet still lying flat would show as a line of dots
    if (s.lights.length) {
      g.globalCompositeOperation = 'lighter';
      for (i = 0; i < s.lights.length; i++) { it = s.lights[i]; if (it[0] + it[2] > x0 && it[0] - it[2] < x1 && it[1] - it[2] < y1) shine(it[0], it[1], it[2], it[3], .55 * alpha); }
      g.globalCompositeOperation = 'source-over'; g.globalAlpha = alpha;
    }
    if (s.dyn) s.dyn(fog, tm, d, need, alpha);
    g.restore();
  }

  // the camera's path: a slow start, an even glide, a soft arrival; a little sway on the way, none at the ends
  var EASE = null;
  function easeTable() { var n = 200, sum = 0, i, p, v; EASE = [0]; for (i = 1; i <= n; i++) { p = (i - .5) / n; v = p < .16 ? .14 + .86 * sm(p / .16) : p < .8 ? 1 : 1 - .78 * sm((p - .8) / .2); sum += v; EASE.push(sum); } for (i = 0; i <= n; i++) EASE[i] /= sum; }
  function ease(p) { var n = EASE.length - 1, x = clamp(p) * n, i = Math.min(n - 1, Math.floor(x)); return EASE[i] + (EASE[i + 1] - EASE[i]) * (x - i); }
  // the moment of the flight (ms after the code) when the camera is cc deep
  function when(cc) { var lo = 0, hi = 1, i, m; for (i = 0; i < 22; i++) { m = (lo + hi) / 2; if (END * ease(m) < cc) lo = m; else hi = m; } return FLY0 + FLY * lo; }

  function say(n) { if (said[n]) return; said[n] = 1; try { o.sound(n.replace(/[\d.]+$/, '')); } catch (e) {} }

  // The room behind the house's window is a picture, and none of its edges may ever show. All of the room that can be seen at a
  // moment is the window's opening, cut by the screen's edges. Growing about its centre alone the room is too small for that shortly
  // before the end (the wall's colour showed under its floor and beside it). So for every moment of the flight each edge of the room
  // gets the place it must have reached by then: as far as growing about the centre takes it, and at least as far as the opening
  // shows. An edge never comes back, and it is smoothed by looking a little ahead in time (a mean of where it has to be over the
  // next LOOK ms): that keeps it beyond what is needed and brings the room to rest softly. The zoom and the shift follow from
  // the edges. o.box() says where the room lies when in place; `open` tells that its wall goes on above it, so nothing needs
  // filling there. Worked out once per screen: RM.k, RM.x, RM.y over p = 0…1.
  var RM = null, LOOK = 600;
  function sway(p) { var env = sm(p / .14) * (1 - sm((p - .5) / .3)); return [15 * env * Math.sin(p * 7.1 + .4), 8 * env * Math.sin(p * 9.7 + 1.9), .02 * env * Math.sin(p * 5.3 + .8)]; }
  function roomPath() {
    var bx = null, n = 320, nw = Math.max(2, Math.round(n * LOOK / FLY)), n2 = Math.max(2, Math.round(nw / 3)), i, j, p, cc, d, k0, sw, m, w, h, ox, oy;
    var gl = [], gr = [], gt = [], gb = [], K = [], el, er, et, eb, WS, HS, k, sl, L, T;
    RM = null; try { bx = o.box && o.box(); } catch (e) {}
    if (!bx || !(bx.r > bx.l) || !(bx.b > bx.t)) return;
    WS = bx.r - bx.l; HS = bx.b - bx.t;
    function hann(len) { var a = [], t = 0, q; for (q = 0; q <= len; q++) { a.push(Math.pow(Math.sin(Math.PI * (q + .5) / (len + 1)), 2)); t += a[q]; } for (q = 0; q <= len; q++) a[q] /= t; return a; }
    function ahead(g, at, wt) { var v = 0, q; for (q = 0; q < wt.length; q++) v += wt[q] * g[Math.min(g.length - 1, at + q)]; return v; }
    for (i = 0; i <= n; i++) {
      p = i / n; cc = END * ease(p); d = ZH - cc; k0 = F / (ZR - cc); sw = sway(p);
      m = 3 + Math.abs(sw[2]) * (VW + VH) / 2; w = HW * B / d + m; h = HH * B / d + m; ox = SX - sw[0] * B / d; oy = SY - sw[1] * B / d;
      gl.push(Math.min(SX - (SX - bx.l) * k0, Math.max(0, ox - w))); gr.push(Math.max(SX + (bx.r - SX) * k0, Math.min(VW, ox + w)));
      gt.push(bx.open ? SY - (SY - bx.t) * k0 : Math.min(SY - (SY - bx.t) * k0, Math.max(0, oy - h))); gb.push(Math.max(SY + (bx.b - SY) * k0, Math.min(VH, oy + h)));
      if (i) { gl[i] = Math.min(gl[i], gl[i - 1]); gr[i] = Math.max(gr[i], gr[i - 1]); gt[i] = Math.min(gt[i], gt[i - 1]); gb[i] = Math.max(gb[i], gb[i - 1]); }
    }
    var w1 = hann(nw), w2 = hann(n2), E = { l: [], r: [], t: [], b: [] };
    for (i = 0; i <= n; i++) { el = ahead(gl, i, w1); er = ahead(gr, i, w1); et = ahead(gt, i, w1); eb = ahead(gb, i, w1); E.l.push(el); E.r.push(er); E.t.push(et); E.b.push(eb);
      K.push(Math.min(1, Math.max((er - el) / WS, bx.open ? 0 : (eb - et) / HS))); }
    RM = { n: n, k: [], x: [], y: [] };
    for (i = 0; i <= n; i++) {
      k = Math.min(1, ahead(K, i, w2));                                   // where the wider need hands over to the taller one, no corner
      sl = Math.max(0, WS * k - (E.r[i] - E.l[i])); L = E.l[i] - sl * (SX - bx.l) / WS;
      if (bx.open) T = E.b[i] - HS * k; else { sl = Math.max(0, HS * k - (E.b[i] - E.t[i])); T = E.t[i] - sl * (SY - bx.t) / HS; }
      RM.k.push(k); RM.x.push(L - (SX - (SX - bx.l) * k)); RM.y.push(T - (SY - (SY - bx.t) * k));
    }
  }
  // the room's zoom and shift at p of the flight
  function roomAt(p) {
    if (!RM) return [F / (ZR - END * ease(p)), 0, 0];
    var x = clamp(p) * RM.n, i = Math.min(RM.n - 1, Math.floor(x)), f = x - i;
    return [RM.k[i] + (RM.k[i + 1] - RM.k[i]) * f, RM.x[i] + (RM.x[i + 1] - RM.x[i]) * f, RM.y[i] + (RM.y[i + 1] - RM.y[i]) * f];
  }

  function frame(ms) {
    raf = requestAnimationFrame(frame);
    var tm, u = -1, p, env, i, s, d, n = SH.length, cover, y, mg, intro, ts;
    if (hold !== null) { u = hold; tm = 4 + hold / 1000; } else { tm = (ms - born) / 1000; if (state === 'rise' || state === 'fly') u = ms - goAt; }
    U = u; c = ex = ey = roll = open = cvel = 0; storm = .42;   // a calm snowfall over the code screen: under half the flakes
    // the code screen comes in: the bough drops down on its threads, the drift rises
    intro = o.reduce || hold !== null ? 1 : clamp(tm / 1.1);
    if (u >= 0) {
      storm = .42 + .64 * sm(u / 1300);   // a little past 1: every flake is in
      if (u >= FLY0) {
        state = 'fly'; p = (u - FLY0) / FLY;
        if (p >= 1 && hold === null) { finish(); return; }
        c = END * ease(p); cvel = END * (ease(p + .004) - ease(p - .004)) / (.008 * FLY / 1000);
        env = sway(p); ex = env[0]; ey = env[1]; roll = env[2];
        open = sm((c - (ZH - 1.7)) / .95); if (open > 0) say('latch');
      }
      i = roomAt(u < FLY0 ? 0 : (u - FLY0) / FLY); try { o.room(i[0], i[1], i[2]); } catch (er) {}
    }
    RC = Math.cos(roll); RS = Math.sin(roll);
    // near to far: the far sheets stand up one after another; each learns from where down nearer snow covers it
    cover = VH + 99; mg = Math.abs(roll) * VW + 2;
    for (i = n - 1; i >= 0; i--) {
      s = SH[i]; d = s.z - c;
      if (s.z > 1) { s.rise = u < 0 ? 0 : backOut((u - s.delay) / RISE_DUR); if (s.rise > 0 && s.sub === 1) say('paper' + s.flat); }
      else s.dy = s.part === 'top' ? -(1 - backOut(intro)) * 60 : (1 - sm(intro)) * 90;
      if (state === 'fly' && s.sub === 1 && d < .5) say('whoosh' + s.flat);
      s.cut = cover;
      if (s.bandY && s.rise === 1 && d > .27) { y = SY + (s.bandY - AY - ey) * B / d + mg; if (y < cover) cover = y; }
    }
    sortSnow();
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    g.drawImage(sky, 0, 0, VW, VH);
    g.fillStyle = '#fff'; for (i = 0; i < stars.length; i++) { s = stars[i]; g.globalAlpha = .35 + .35 * Math.sin(tm * 1.6 + s[3]); g.fillRect(s[0], s[1], s[2], s[2]); }
    // far to near; the snow between two sheets is drawn between them
    ts = o.reduce ? tm * .3 : tm;   // reduced motion: the snow falls slowly
    drawSnow(0, ts);
    for (i = 0; i < n; i++) { s = SH[i]; d = s.z - c; g.globalAlpha = 1; if (d > .1) drawSheet(s, d, tm); drawSnow(i + 1, ts); }
    g.globalAlpha = 1;
  }

  function finish() {
    if (state === 'done') return; state = 'done'; cancelAnimationFrame(raf);
    try { o.room(1); } catch (e) {}
    cv.style.transition = 'opacity .45s ease'; cv.style.opacity = 0; if (grain) grain.style.opacity = 0;
    setTimeout(hide, 480);
    var cb = onLand; onLand = null; if (cb) cb();
  }
  // out of sight: give the sprites' memory back
  function hide() { cv.style.display = 'none'; if (grain) grain.style.display = 'none'; freeAtlas(AT[0]); freeAtlas(AT[1]); SH = []; if (sky) sky.width = sky.height = 0; cv.width = cv.height = 1; }

  // ------------------------------------------------------------------ size, the paper grain, the public calls
  var grain = null, key2 = '', rsz = 0;
  function size() {
    var w = cv.clientWidth || innerWidth, h = cv.clientHeight || innerHeight, dp = Math.min(W.devicePixelRatio || 1, 2);
    var fc = o.focus ? o.focus() : [w / 2, h * .55], pb = o.pad ? o.pad() : { top: 0, bottom: 0 };
    var k1 = [w, h, dp, Math.round(fc[0]), Math.round(fc[1])].join(), k2 = k1 + '|' + Math.round(pb.top) + ',' + Math.round(pb.bottom);
    if (k2 === key2) return;   // nothing moved
    VW = w; VH = h; dpr = dp; B = VW / 400; FH = VH / B; SX = fc[0]; SY = fc[1]; AX = SX / B; AY = SY / B; EL = AX; ER = (VW - SX) / B; ET = AY; EB = (VH - SY) / B;
    if (cv.width !== Math.round(VW * dpr) || cv.height !== Math.round(VH * dpr)) { cv.width = Math.round(VW * dpr); cv.height = Math.round(VH * dpr); }
    paintSky();
    // the far flats are cut again only when the screen or the room's place changed; the frame also when the code screen's text moved
    if (k1 !== key) { SH = []; nsh = 0; buildFrame(); buildWorld(); } else { SH = SH.filter(function (s) { return !s.fr; }); buildFrame(); }
    key = k1; key2 = k2; order(); roomPath();
  }
  function makeGrain() {
    var s = canvas(96, 96), q = s.getContext('2d'), d = q.createImageData(96, 96), i, v;
    for (i = 0; i < d.data.length; i += 4) { v = Math.random() * 255 | 0; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 34; }
    q.putImageData(d, 0, 0);
    grain = document.createElement('div'); grain.style.cssText = 'position:absolute;inset:0;z-index:' + ((+getComputedStyle(cv).zIndex || 20) + 1) + ';pointer-events:none;opacity:.5;background:url(' + s.toDataURL() + ');transition:opacity .45s ease';
    cv.parentNode.insertBefore(grain, cv.nextSibling);
  }

  W.Flight = {
    init: function (opts) {
      o = opts; cv = o.canvas; g = cv.getContext('2d'); easeTable(); panes = [pane(101), pane(202)]; snowSprites(); snowField();
      size(); makeGrain();
      addEventListener('resize', function () { clearTimeout(rsz); rsz = setTimeout(W.Flight.resize, 160); });   // once the size has settled: the flats are cut again
      state = 'pad'; born = performance.now(); frame(born);
    },
    resize: function () { if (state === 'pad' || state === 'rise' || state === 'fly') size(); },
    go: function (cb) {
      if (state !== 'pad') return; onLand = cb; state = 'rise'; goAt = performance.now();
      if (o.reduce) { finish(); return; }
      var k = roomAt(0); try { o.room(k[0], k[1], k[2]); } catch (e) {}
    },
    skip: function () { if (state === 'rise' || state === 'fly') finish(); },
    stop: function () { if (state === 'done') return; state = 'done'; cancelAnimationFrame(raf); if (cv) hide(); },
    // for checks: jump the flight to a moment (ms after the code was right); hold = 1 freezes every clock there, 0 lets it run on
    _at: function (ms, h) {
      if (state === 'pad') this.go(onLand || function () {});
      if (state === 'done') return;
      hold = h ? ms : null; goAt = performance.now() - ms; if (!h) born = goAt - 4000;
    },
    _stat: function () { var d = ZH - c; return { c: c, hole: [SX - (ex + HW) * B / d, SY - (ey + HH) * B / d, SX - (ex - HW) * B / d, SY - (ey - HH) * B / d], sheets: SH.length, things: AT[1] ? AT[1].t.length : 0, frame: AT[0] ? AT[0].pg.map(function (p) { return p.A[0].height; }) : 0, world: AT[1] ? AT[1].pg.map(function (p) { return p.A[0].height; }) : 0, end: END }; }
  };
})(window);
