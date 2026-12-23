(function (W) {
  'use strict';
  if (W.__sfx) return;
  var STORE = 'md:snd';
  var AC = W.AudioContext || W.webkitAudioContext;
  var LEAD = 0.005;
  var WARM = 0.03;
  var IDLE = 30000;
  var CGAIN = 1.558;
  var KNEE = 0.5;
  var CEIL = 0.69;
  var on = true, live = null, idle = 0;
  try { on = W.localStorage.getItem(STORE) !== '0'; } catch (e) {  }
  function noop() {}
  function settle(p) { if (p && typeof p.then === 'function') p.then(noop, noop); }
  function rnd(a) { return (Math.random() * 2 - 1) * a; }
  function jit(a) { return 1 + rnd(a); }
  function max(a, b) { return a > b ? a : b; }
  function rig(ctx) {
    var sr = ctx.sampleRate, r = { ctx: ctx, born: ctx.currentTime, last: {}, made: [], wet: null, live: false };
    var n = Math.floor(sr * 0.8), buf = ctx.createBuffer(1, n, sr), d = buf.getChannelData(0), i;
    for (i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    r.noise = buf;
    var bus = ctx.createGain(), hp = ctx.createBiquadFilter(), comp = ctx.createDynamicsCompressor();
    var master = ctx.createGain(), clip = ctx.createWaveShaper(), m = 1024, curve = new Float32Array(m + 1), x, ax, e;
    hp.type = 'highpass'; hp.frequency.value = 45; hp.Q.value = -3;
    comp.threshold.value = -8; comp.knee.value = 3; comp.ratio.value = 12;
    comp.attack.value = 0.001; comp.release.value = 0.012;
    master.gain.value = 1 / CGAIN;
    for (i = 0; i <= m; i++) {
      x = i * 2 / m - 1; ax = x < 0 ? -x : x;
      if (ax > KNEE) { e = Math.exp(2 * (ax - KNEE) / (CEIL - KNEE)); ax = KNEE + (CEIL - KNEE) * (e - 1) / (e + 1); }
      curve[i] = x < 0 ? -ax : ax;
    }
    clip.curve = curve;
    bus.connect(hp); hp.connect(comp); comp.connect(master); master.connect(clip); clip.connect(ctx.destination);
    r.bus = bus;
    return r;
  }
  function room(r) {
    if (r.wet) return r.wet;
    var ctx = r.ctx, sr = ctx.sampleRate, len = Math.floor(sr * 0.36), pre = Math.floor(sr * 0.006), fade = Math.floor(sr * 0.03);
    var ir = ctx.createBuffer(2, len, sr), c, i, d, y, s, sum, k, tt;
    for (c = 0; c < 2; c++) {
      d = ir.getChannelData(c); y = 0; sum = 0;
      for (i = 0; i < len; i++) {
        if (i < pre) { d[i] = 0; continue; }
        tt = (i - pre) / sr;
        y += (0.06 + 0.5 * Math.exp(-tt * 10)) * (Math.random() * 2 - 1 - y);
        s = y * Math.exp(-tt * 21.5) * (tt < 0.002 ? tt / 0.002 : 1);
        if (i > len - fade) s *= (len - i) / fade;
        d[i] = s; sum += s * s;
      }
      k = 1 / Math.sqrt(sum || 1);
      for (i = pre; i < len; i++) d[i] *= k;
    }
    var conv = ctx.createConvolver(), lp = ctx.createBiquadFilter(), inp = ctx.createGain();
    conv.normalize = false; conv.buffer = ir;
    lp.type = 'lowpass'; lp.frequency.value = 5200; lp.Q.value = -3;
    inp.connect(conv); conv.connect(lp); lp.connect(r.bus);
    r.wet = inp;
    return inp;
  }
  function voice(r, wet) {
    var ctx = r.ctx, v = ctx.createGain(), s;
    v.gain.value = r.level;
    v.connect(r.bus); r.made.push(v);
    if (wet > 0) { s = ctx.createGain(); s.gain.value = wet; v.connect(s); s.connect(room(r)); r.made.push(s); }
    return v;
  }
  function env(p, t, peak, a, d) {
    peak = max(peak, 1e-5);
    p.setValueAtTime(0, t);
    p.linearRampToValueAtTime(peak, t + a);
    p.exponentialRampToValueAtTime(peak * 0.001, t + a + d);
    p.linearRampToValueAtTime(0, t + a + d + 0.004);
    return t + a + d + 0.004;
  }
  function tone(r, dest, t, f, f2, glide, peak, a, d) {
    var ctx = r.ctx, o = ctx.createOscillator(), g = ctx.createGain(), end = env(g.gain, t, peak, a, d);
    o.frequency.setValueAtTime(f, t);
    if (f2 !== f) o.frequency.exponentialRampToValueAtTime(f2, t + glide);
    o.connect(g); g.connect(dest);
    o.start(t); o.stop(end + 0.01);
    return end;
  }
  function hiss(r, dest, t, type, f, q, peak, a, d, f2, sweep) {
    var ctx = r.ctx, s = ctx.createBufferSource(), flt = ctx.createBiquadFilter(), g = ctx.createGain(), end = env(g.gain, t, peak, a, d);
    s.buffer = r.noise;
    flt.type = type;
    flt.frequency.setValueAtTime(f, t);
    if (f2) flt.frequency.exponentialRampToValueAtTime(f2, t + sweep);
    flt.Q.setValueAtTime(q, t);
    s.connect(flt); flt.connect(g); g.connect(dest);
    s.start(t, Math.random() * max(0, r.noise.duration - (end - t) - 0.05));
    s.stop(end + 0.01);
    return end;
  }
  function key(r, t, low) {
    var v = voice(r, 0), p = jit(0.03) * (low ? 0.82 : 1), g = jit(0.08) * (low ? 0.72 : 1), k = low ? 1.2 : 1, end;
    end = hiss(r, v, t, 'bandpass', 3800 * p, 1.2, 0.26 * g, 0.0003, 0.007 * k);
    end = max(end, tone(r, v, t, 1850 * p, 1580 * p, 0.014, 0.1 * g, 0.0004, 0.024 * k));
    return max(end, tone(r, v, t, 640 * p, 500 * p, 0.016, 0.06 * g, 0.0008, 0.016 * k));
  }
  function tick(r, t) {
    var v = voice(r, 0), p = jit(0.02), g = jit(0.08);
    var end = hiss(r, v, t, 'bandpass', 5600 * p, 1.6, 0.24 * g, 0.0002, 0.006);
    return max(end, tone(r, v, t, 3300 * p, 3050 * p, 0.008, 0.075 * g, 0.0003, 0.014));
  }
  function note(r, v, t, f, fall, peak, d) {
    var end = tone(r, v, t, f, f * fall, d, peak, 0.006, d);
    end = max(end, tone(r, v, t, 2 * f, 2 * f * fall, d, peak * 0.22, 0.004, d * 0.45));
    return max(end, tone(r, v, t, 4 * f, 4 * f * fall, d, peak * 0.06, 0.002, d * 0.14));
  }
  function nope(r, t) {
    var v = voice(r, 0.05), p = jit(0.015), g = jit(0.06), f = 587 * p;
    var end = note(r, v, t, f, 0.965, 0.17 * g, 0.075);
    return max(end, note(r, v, t + 0.085 + rnd(0.005), f * 0.8409, 0.955, 0.15 * g, 0.085));
  }
  var SPARK = [1568, 1760, 2093, 2349, 2637, 3136, 3520, 4186];
  function popper(r, t) {
    var ctx = r.ctx, v = voice(r, 0.12), p = jit(0.03), g = jit(0.06), end, sv, cnt, i, x, at, fade, dst, pan, f, s;
    end = hiss(r, v, t, 'highpass', 1500 * p, -3, 0.85 * g, 0.0002, 0.008);
    end = max(end, hiss(r, v, t, 'bandpass', 2000 * p, 0.8, 0.7 * g, 0.0005, 0.05, 700 * p, 0.035));
    end = max(end, tone(r, v, t, 900 * p, 340 * p, 0.025, 0.26 * g, 0.0005, 0.05));
    end = max(end, tone(r, v, t + 0.001, 140 * p, 55, 0.06, 0.16 * g, 0.0015, 0.09));
    end = max(end, hiss(r, v, t + 0.008, 'bandpass', 1600 * p, 1.2, 0.14 * g, 0.025, 0.34, 6000 * p, 0.3));
    sv = voice(r, 0.3); cnt = 11 + Math.floor(Math.random() * 6);
    for (i = 0; i < cnt; i++) {
      x = Math.pow((i + 0.5 + rnd(0.3)) / cnt, 1.25);
      at = t + 0.05 + 1.15 * x;
      fade = Math.pow(1 - x * 0.85, 1.3) * (0.6 + 0.4 * Math.random());
      dst = sv;
      if (ctx.createStereoPanner) { pan = ctx.createStereoPanner(); pan.pan.value = rnd(0.7); pan.connect(sv); r.made.push(pan); dst = pan; }
      if (i >= cnt - 2 || Math.random() < 0.6) {
        f = SPARK[Math.floor(Math.random() * SPARK.length)] * jit(0.006);
        s = 0.05 + Math.random() * 0.09;
        end = max(end, tone(r, dst, at, f, f * 1.003, s, 0.15 * fade * g, 0.001, s));
        end = max(end, tone(r, dst, at, f * 2.76, f * 2.76, s, 0.045 * fade * g, 0.0006, s * 0.35));
      } else {
        end = max(end, hiss(r, dst, at, 'bandpass', 2600 + Math.random() * 5000, 2 + Math.random() * 2, 0.27 * fade * g, 0.0003, 0.003 + Math.random() * 0.006));
      }
    }
    return end;
  }
  var VOICE = {
    signature: { f: 440, a: 0.001, d: 0.04, g: 0.16, lp: 2400, h: [2, 0.34, 0.5, 3, 0.12, 0.25], nt: 'bandpass', nf: 1600, nq: 1.6, ng: 1.6, na: 0.0004, nd: 0.006, sub: 0.12, wet: 0.025, pv: 0.02, gv: 0.05, sp: 0.0015, gl: 0.04 },
    velvet: { f: 360, a: 0.006, d: 0.055, g: 0.17, lp: 1500, h: [2, 0.42, 0.5, 3, 0.08, 0.22], nt: 'lowpass', nf: 1000, nq: -3, ng: 0.8, na: 0.002, nd: 0.012, sub: 0.2, wet: 0.08, pv: 0.04, gv: 0.08, sp: 0.004, gl: 0.035 },
    crisp: { f: 720, a: 0.0004, d: 0.018, g: 0.12, lp: 4000, h: [2.7, 0.2, 0.45], nt: 'bandpass', nf: 5500, nq: 2.5, ng: 2.4, na: 0.0002, nd: 0.0025, sub: 0, wet: 0.015, pv: 0.01, gv: 0.05, sp: 0.0008, gl: 0.05, ping: 0.3 }
  };
  function detent(r, t, V, up) {
    var ctx = r.ctx, v = voice(r, V.wet), p = jit(V.pv), g = V.g * jit(V.gv) * (up ? 1 : 0.94), d = V.d * (up ? 1 : 1.08);
    var f = V.f * p * (up ? 1.08 : 0.92), u = up ? 1 + V.gl : 1 - V.gl, h = V.h, lp = ctx.createBiquadFilter(), end, i;
    lp.type = 'lowpass'; lp.frequency.value = V.lp; lp.Q.value = -3; lp.connect(v);
    end = tone(r, lp, t + Math.random() * V.sp, f, f * u, 0.018, g, V.a, d);
    for (i = 0; i < h.length; i += 3) end = max(end, tone(r, lp, t + Math.random() * V.sp, f * h[i], f * h[i] * u, 0.018, g * h[i + 1], V.a, d * h[i + 2]));
    end = max(end, hiss(r, v, t, V.nt, V.nf * p, V.nq, g * V.ng, V.na, V.nd));
    if (V.sub) end = max(end, tone(r, lp, t + Math.random() * V.sp, f / 2, f * u / 2, 0.018, g * V.sub, V.a + 0.002, d * 0.7));
    if (V.ping) end = max(end, tone(r, v, t, 3600 * p, 3600 * p * (up ? 1.06 : 0.94), 0.012, g * V.ping, 0.0004, 0.022));
    return end;
  }
  var SOUNDS = {
    key: function (r, t) { return key(r, t, false); },
    back: function (r, t) { return key(r, t, true); },
    tick: tick,
    nope: nope,
    popper: popper,
    'on:signature': function (r, t) { return detent(r, t, VOICE.signature, true); },
    'on:velvet': function (r, t) { return detent(r, t, VOICE.velvet, true); },
    'on:crisp': function (r, t) { return detent(r, t, VOICE.crisp, true); },
    'off:signature': function (r, t) { return detent(r, t, VOICE.signature, false); },
    'off:velvet': function (r, t) { return detent(r, t, VOICE.velvet, false); },
    'off:crisp': function (r, t) { return detent(r, t, VOICE.crisp, false); }
  };
  var LEVEL = { key: 0.68, back: 0.68, tick: 0.59, nope: 0.71, popper: 0.58, 'on:signature': 0.77, 'off:signature': 0.77, 'on:velvet': 0.6, 'off:velvet': 0.6, 'on:crisp': 0.82, 'off:crisp': 0.82 };
  var GAP = { key: 0.022, back: 0.022, tick: 0.022, nope: 0.25, popper: 0.8 };
  function fire(r, name, t, force) {
    var last = r.last[name], made, end;
    t = max(t, r.born + WARM);
    if (!force && last !== undefined && Math.abs(t - last) < (GAP[name] || 0.05)) return 0;
    r.last[name] = t;
    r.level = LEVEL[name] || 1;
    made = r.made = [];
    end = SOUNDS[name](r, t);
    if (r.live) {
      setTimeout(function () {
        for (var i = 0; i < made.length; i++) { try { made[i].disconnect(); } catch (e) {  } }
      }, max(0, end - r.ctx.currentTime) * 1000 + 1500);
    }
    return end;
  }
  function wake() {
    if (live && live.ctx.state === 'closed') live = null;
    if (!live) { live = rig(new AC()); live.live = true; }
    if (live.ctx.state !== 'running' && live.ctx.resume) settle(live.ctx.resume());
    return live;
  }
  function sleep() {
    try { if (live && live.ctx.state === 'running' && live.ctx.suspend) settle(live.ctx.suspend()); } catch (e) {  }
  }
  function play(name) {
    if (!on || !AC || !SOUNDS.hasOwnProperty(name)) return;
    try {
      var r = wake(), end = fire(r, name, r.ctx.currentTime + LEAD);
      if (end) { clearTimeout(idle); idle = setTimeout(sleep, max(0, end - r.ctx.currentTime) * 1000 + IDLE); }
    } catch (e) {  }
  }
  function render(name, ctx, when, force) {
    if (!SOUNDS.hasOwnProperty(name)) return 0;
    var r = ctx.__mdSfx || (ctx.__mdSfx = rig(ctx));
    return fire(r, name, when === undefined ? ctx.currentTime : when, force);
  }
  W.__sfx = {
    play: play,
    enabled: function () { return on; },
    setEnabled: function (b) {
      on = !!b;
      try { W.localStorage.setItem(STORE, on ? '1' : '0'); } catch (e) {  }
    },
    supported: !!AC,
    _render: render
  };
})(window);
