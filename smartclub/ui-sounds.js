(function (W) {
  'use strict';
  var MASTER = .16, SILENT = .0001, SETTLE = .015, ROOM_LENGTH = .3, ROOM_GAIN = 6;
  var MATERIALS = {
    wood: { partials: [[1, 1], [2.76, .3], [5.4, .08]], damping: 1.3 },
    plastic: { partials: [[1, 1], [2.43, .4], [4.86, .14]], damping: .9 },
    glass: { partials: [[1, 1], [2.32, .42], [4.25, .2], [6.63, .08]], damping: .55 },
    metal: { partials: [[1, 1], [2.76, .5], [5.4, .26], [8.93, .1]], damping: .4 },
    mallet: { partials: [[1, 1], [3.99, .2], [9.14, .05]], damping: .8 },
    bell: { partials: [[1, 1], [2, .34], [2.76, .2], [5.4, .07]], damping: .5 }
  };
  var noises = new WeakMap(), roomBufs = new WeakMap(), rooms = new WeakMap();
  function noiseBuffer(c) {
    var b = noises.get(c), d, i;
    if (!b) { b = c.createBuffer(1, c.sampleRate, c.sampleRate); d = b.getChannelData(0); for (i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; noises.set(c, b); }
    return b;
  }
  function roomBuffer(c) {
    var b = roomBufs.get(c), rate = c.sampleRate, len = Math.ceil(ROOM_LENGTH * rate), ch, d, i, r, t, smooth, at;
    if (b) return b;
    b = c.createBuffer(2, len, rate);
    for (ch = 0; ch < 2; ch++) {
      d = b.getChannelData(ch); smooth = 0;
      for (i = Math.floor(.004 * rate); i < len; i++) { t = i / rate; smooth += (.7 * Math.exp(-t / .08) + .08) * (Math.random() * 2 - 1 - smooth); d[i] = smooth * Math.exp(-t / .043); }
      for (r = 0; r < 8; r++) { at = Math.floor((.005 + Math.random() * .022) * rate); d[at] += (Math.random() < .5 ? -1 : 1) * (.5 - r * .05); }
    }
    roomBufs.set(c, b); return b;
  }
  function roomFor(c, dest) { var r = rooms.get(dest); if (!r) { r = c.createConvolver(); r.buffer = roomBuffer(c); r.connect(dest); rooms.set(dest, r); } return r; }
  function envelope(param, start, attack, decay, peak) { param.setValueAtTime(0, start); param.linearRampToValueAtTime(Math.max(peak, SILENT), start + attack); param.exponentialRampToValueAtTime(SILENT, start + attack + decay); }
  function voice(c, out, when, pitch) {
    var ceiling = Math.min(12000, c.sampleRate * .45);
    function tone(s) {
      var start = when + (s.at || 0), attack = s.attack === undefined ? .002 : s.attack, osc = c.createOscillator(), amp = c.createGain(), base = s.freq * pitch;
      osc.type = s.type || 'sine'; osc.frequency.setValueAtTime(base * (s.bend || 1), start);
      if (s.bend !== undefined) osc.frequency.exponentialRampToValueAtTime(base, start + SETTLE);
      if (s.to !== undefined) osc.frequency.exponentialRampToValueAtTime(s.to * pitch, start + Math.max(s.glide === undefined ? attack + s.decay : s.glide, SETTLE));
      envelope(amp.gain, start, attack, s.decay, s.gain); osc.connect(amp); amp.connect(out); osc.start(start); osc.stop(start + attack + s.decay + .02);
    }
    function noise(s) {
      var start = when + (s.at || 0), attack = s.attack === undefined ? .002 : s.attack, src = c.createBufferSource(), shape = c.createBiquadFilter(), amp = c.createGain();
      src.buffer = noiseBuffer(c); shape.type = s.filter || 'bandpass'; shape.Q.value = s.q === undefined ? 1 : s.q; shape.frequency.setValueAtTime(s.freq * pitch, start);
      if (s.to !== undefined) shape.frequency.exponentialRampToValueAtTime(s.to * pitch, start + attack + s.decay);
      envelope(amp.gain, start, attack, s.decay, s.gain); src.connect(shape); shape.connect(amp); amp.connect(out);
      src.start(start, Math.random() * .5); src.stop(start + attack + s.decay + .02);
    }
    return {
      tone: tone, noise: noise,
      click: function (s) { noise({ freq: s.freq * (.94 + Math.random() * .12), q: s.q === undefined ? 2 : s.q, at: s.at || 0, attack: .0005, decay: s.decay === undefined ? .005 : s.decay, gain: s.gain }); },
      strike: function (s) {
        var m = MATERIALS[s.material || 'plastic'], bend = s.bend === undefined ? 1.01 : s.bend, i, ratio;
        for (i = 0; i < m.partials.length; i++) { ratio = m.partials[i][0]; if (s.freq * ratio * pitch * bend > ceiling) continue;
          tone({ freq: s.freq * ratio * (1 + (Math.random() * 2 - 1) * .003), bend: bend, at: s.at || 0, attack: .001, decay: s.decay / Math.pow(ratio, m.damping), gain: s.gain * m.partials[i][1] }); }
      }
    };
  }
  var RECIPES = {
    toggleOn: { room: .1, build: function (v) { v.click({ freq: 2000, q: 1.5, decay: .004, gain: .22 }); v.click({ freq: 3800, q: 2, at: .024, decay: .005, gain: .5 });
      v.strike({ freq: 980, material: 'plastic', bend: 1.05, at: .024, decay: .045, gain: .5 }); v.strike({ freq: 190, material: 'wood', bend: 1.3, at: .024, decay: .03, gain: .35 }); } },
    toggleOff: { room: .1, build: function (v) { v.click({ freq: 3800, q: 2, decay: .004, gain: .22 }); v.click({ freq: 2000, q: 1.5, at: .024, decay: .005, gain: .5 });
      v.strike({ freq: 640, material: 'plastic', bend: 1.05, at: .024, decay: .045, gain: .5 }); v.strike({ freq: 160, material: 'wood', bend: 1.3, at: .024, decay: .03, gain: .35 }); } },
    pop: { vary: .04, room: .08, build: function (v) { v.click({ freq: 1800, q: 1, decay: .003, gain: .3 }); v.tone({ freq: 220, to: 750, glide: .035, decay: .04, gain: .65 }); } },
    burst: { room: .25, build: function (v) { [[0, 750, .4], [.035, 1150, .45], [.07, 1650, .5]].forEach(function (n) { v.click({ freq: 3500, q: 1.5, at: n[0], decay: .003, gain: .18 }); v.strike({ freq: n[1], material: 'mallet', at: n[0], decay: .14, gain: n[2] }); }); } },
    success: { room: .25, build: function (v) { v.click({ freq: 2500, q: 1, decay: .004, gain: .18 }); v.strike({ freq: 1047, material: 'mallet', decay: .28, gain: .5 });
      v.click({ freq: 2500, q: 1, at: .085, decay: .004, gain: .18 }); v.strike({ freq: 1568, material: 'mallet', at: .085, decay: .38, gain: .5 }); } },
    chime: { room: .3, build: function (v) { [[0, 880], [.035, 1108.7], [.07, 1318.5]].forEach(function (n) { v.click({ freq: 4500, q: 1.2, at: n[0], decay: .003, gain: .15 }); v.strike({ freq: n[1], material: 'bell', at: n[0], decay: .32, gain: .4 }); }); } },
    tap: { vary: .04, room: .1, build: function (v) { v.click({ freq: 3600, q: 1.6, decay: .004, gain: .55 }); v.strike({ freq: 2150, material: 'glass', decay: .04, gain: .32 }); v.strike({ freq: 210, material: 'wood', bend: 1.25, decay: .03, gain: .45 }); } },
    open: { room: .2, build: function (v) { v.noise({ freq: 600, to: 2600, q: 1.2, attack: .035, decay: .11, gain: .75 }); v.noise({ freq: 4500, to: 6000, q: 1, attack: .03, decay: .07, gain: .05 }); v.strike({ freq: 1320, material: 'glass', at: .05, decay: .07, gain: .12 }); } },
    close: { room: .18, build: function (v) { v.noise({ freq: 2600, to: 700, q: 1.2, attack: .012, decay: .09, gain: .7 }); v.click({ freq: 1400, q: 1.2, at: .05, decay: .006, gain: .2 }); v.strike({ freq: 260, material: 'wood', bend: 1.2, at: .05, decay: .045, gain: .3 }); } },
    swipe: { vary: .04, room: .1, build: function (v) { v.noise({ filter: 'bandpass', freq: 1600, to: 600, q: .8, decay: .1, gain: .45 }); v.tone({ freq: 380, to: 160, attack: .005, decay: .08, gain: .25 }); } },
    reveal: { room: .2, build: function (v) { v.click({ freq: 4200, q: 1.8, decay: .003, gain: .25 }); v.tone({ freq: 587.3, to: 1174.6, glide: .08, attack: .01, decay: .14, gain: .45 }); v.strike({ freq: 1760, material: 'glass', at: .06, decay: .14, gain: .4 }); } },
    star: { room: .28, build: function (v) { v.click({ freq: 5200, q: 2, decay: .003, gain: .25 }); v.strike({ freq: 1760, material: 'bell', decay: .35, gain: .5 }); v.strike({ freq: 2637, material: 'bell', at: .03, decay: .32, gain: .4 }); v.tone({ freq: 3520, at: .03, decay: .2, gain: .2 }); } }
  };
  W.UISound = {
    names: Object.keys(RECIPES),
    play: function (name, c, dest, o) {
      var r = RECIPES[name], volume = o && o.volume !== undefined ? o.volume : 1, pitch = o && o.pitch || 1, out, send;
      if (!r || !c || !dest || volume <= 0) return;
      if (r.vary) pitch *= 1 + (Math.random() * 2 - 1) * r.vary;
      out = c.createGain(); out.gain.value = MASTER * volume; out.connect(dest);
      if (r.room > 0) { send = c.createGain(); send.gain.value = r.room * ROOM_GAIN; out.connect(send); send.connect(roomFor(c, dest)); }
      r.build(voice(c, out, c.currentTime + .005, pitch));
    }
  };
})(window);
