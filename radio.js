// Original instrumental arrangements. Schedule against the audio clock so turns
// and changes in rendering speed don't affect the tempo.
const banks = [
  [
    [38, 53, 57, 60, 64],
    [34, 53, 57, 60, 62],
    [41, 53, 57, 60, 67],
    [36, 52, 55, 60, 62],
    [38, 53, 57, 62, 64],
    [33, 52, 55, 60, 64],
    [34, 53, 57, 62, 65],
    [36, 55, 60, 62, 64],
    [43, 53, 58, 62, 69],
    [38, 53, 57, 62, 65],
    [34, 53, 57, 60, 65],
    [41, 53, 57, 60, 67],
    [43, 55, 58, 62, 65],
    [34, 53, 57, 62, 65],
    [36, 55, 60, 62, 67],
    [36, 52, 55, 60, 64],
  ],
  [
    [43, 55, 59, 62, 69],
    [41, 53, 57, 60, 67],
    [36, 55, 60, 64, 67],
    [43, 55, 59, 62, 69],
    [43, 55, 59, 62, 67],
    [38, 54, 57, 60, 62],
    [36, 55, 60, 64, 67],
    [43, 55, 59, 62, 67],
    [40, 55, 59, 62, 64],
    [36, 55, 60, 64, 67],
    [43, 55, 59, 62, 69],
    [38, 54, 57, 62, 64],
    [41, 53, 57, 60, 65],
    [36, 55, 60, 64, 67],
    [43, 55, 59, 62, 69],
    [38, 54, 57, 60, 62],
  ],
  [
    [33, 52, 57, 60, 64],
    [29, 53, 57, 60, 64],
    [36, 52, 55, 60, 64],
    [31, 50, 55, 59, 62],
    [33, 52, 57, 60, 67],
    [29, 53, 57, 60, 64],
    [38, 53, 57, 62, 65],
    [28, 52, 56, 59, 64],
    [29, 53, 57, 60, 64],
    [31, 55, 59, 62, 67],
    [33, 57, 60, 64, 71],
    [33, 52, 57, 60, 64],
    [38, 53, 57, 62, 65],
    [29, 53, 57, 60, 64],
    [28, 52, 57, 59, 64],
    [28, 52, 56, 59, 64],
  ],
];
export const stations = [
  ["Cloud Choir", "Ambient · voices & harp", 68],
  ["Switchback Jam", "Acoustic · banjo & guitar", 103],
  ["Night Drive", "Synth pop · after dark", 117],
];
export function arrangement(ctx, output, station) {
  const bus = ctx.createGain();
  bus.gain.value = [0.91, 1.5, 1.04][station];
  bus.connect(output);
  const beat = 60 / stations[station][2],
    rate = ctx.sampleRate;
  const delay = ctx.createDelay(2),
    feedback = ctx.createGain(),
    echo = ctx.createGain();
  delay.delayTime.value = beat * 0.75;
  feedback.gain.value = [0.36, 0.11, 0.28][station];
  echo.gain.value = [0.21, 0.075, 0.16][station];
  delay.connect(feedback).connect(delay);
  delay.connect(echo).connect(bus);
  const reverb = ctx.createConvolver(),
    wet = ctx.createGain();
  const ir = ctx.createBuffer(
    2,
    Math.floor(rate * [3.2, 0.67, 1.8][station]),
    rate,
  );
  for (let channel = 0; channel < 2; channel++) {
    const data = ir.getChannelData(channel);
    for (let i = 0; i < data.length; i++)
      data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 2.7;
  }
  reverb.buffer = ir;
  wet.gain.value = [0.57, 0.13, 0.24][station];
  reverb.connect(wet).connect(bus);
  const noise = ctx.createBuffer(1, Math.floor(rate * 0.6), rate);
  const samples = noise.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  function tone(
    note,
    t,
    d,
    vol,
    wave = "sine",
    attack = 0.008,
    pan = 0,
    cut = 0,
    detune = 0,
    sustain = 0.1,
  ) {
    const osc = ctx.createOscillator(),
      env = ctx.createGain(),
      stereo = ctx.createStereoPanner();
    osc.type = wave;
    osc.frequency.value = 440 * 2 ** ((note - 69) / 12);
    osc.detune.value = detune;
    stereo.pan.value = pan;
    if (cut) {
      const filter = ctx.createBiquadFilter();
      filter.frequency.setValueAtTime(cut, t);
      filter.frequency.exponentialRampToValueAtTime(cut * 0.44, t + d);
      osc.connect(filter).connect(env);
    } else osc.connect(env);
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(vol, t + attack);
    env.gain.linearRampToValueAtTime(
      vol * 0.79,
      t + attack + (d - attack) * sustain,
    );
    env.gain.exponentialRampToValueAtTime(0.00005, t + d);
    env.connect(stereo);
    stereo.connect(bus);
    if (note >= 48) {
      stereo.connect(delay);
      stereo.connect(reverb);
    }
    osc.start(t);
    osc.stop(t + d + 0.01);
  }
  // Distant wordless vowels, with softly drifting pitch and two vocal resonances.
  function choir(note, t, pan) {
    const voice = ctx.createOscillator(),
      lfo = ctx.createOscillator(),
      vibrato = ctx.createGain();
    const envelope = ctx.createGain(),
      stereo = ctx.createStereoPanner();
    voice.type = "sawtooth";
    voice.frequency.value = 440 * 2 ** ((note - 69) / 12);
    vibrato.gain.value = 6;
    lfo.frequency.value = 4.1 + pan * 0.5;
    lfo.connect(vibrato).connect(voice.detune);
    for (const [f, q] of [
      [540, 4],
      [1040, 7],
    ]) {
      const vowel = ctx.createBiquadFilter();
      vowel.type = "bandpass";
      vowel.Q.value = q;
      vowel.frequency.setValueAtTime(f, t);
      vowel.frequency.linearRampToValueAtTime(f * 1.16, t + 2.8);
      voice.connect(vowel).connect(envelope);
    }
    stereo.pan.value = pan;
    envelope.gain.setValueAtTime(0, t);
    envelope.gain.linearRampToValueAtTime(0.027, t + 0.88);
    envelope.gain.linearRampToValueAtTime(0.02, t + 2.9);
    envelope.gain.linearRampToValueAtTime(0, t + 5.1);
    envelope.connect(stereo);
    stereo.connect(reverb);
    stereo.connect(bus);
    for (const osc of [voice, lfo]) {
      osc.start(t);
      osc.stop(t + 5.2);
    }
  }
  function drum(t, type, v) {
    const kick = type === "kick";
    const src = kick ? ctx.createOscillator() : ctx.createBufferSource(),
      env = ctx.createGain();
    const d = kick ? 0.31 : type === "snare" ? 0.19 : 0.056;
    if (kick) {
      src.frequency.setValueAtTime(152, t);
      src.frequency.exponentialRampToValueAtTime(47, t + 0.079);
      src.connect(env);
    } else {
      src.buffer = noise;
      const filter = ctx.createBiquadFilter();
      filter.type = type === "snare" ? "bandpass" : "highpass";
      filter.frequency.value = type === "snare" ? 1850 : 7300;
      src.connect(filter).connect(env);
    }
    env.gain.setValueAtTime(v, t);
    env.gain.exponentialRampToValueAtTime(0.00005, t + d);
    env.connect(bus);
    if (type === "snare") env.connect(reverb);
    src.start(t);
    src.stop(t + d);
  }
  function string(note, t, volume, pan, banjo = false) {
    const d = banjo ? 0.45 : 1.18;
    tone(note, t, d, volume, "triangle", 0.003, pan);
    tone(note + 12, t, d * 0.58, volume * 0.42, "sine", 0.002, pan, 0, 4);
    tone(
      note + 19,
      t,
      0.135,
      volume * (banjo ? 0.55 : 0.13),
      "sine",
      0.002,
      pan,
    );
    if (banjo) tone(note + 24, t, 0.075, volume * 0.33, "triangle", 0.002, pan);
  }
  function tick(index, t) {
    const bar = Math.floor(index / 16),
      step = index % 16,
      c = banks[station][bar % 16],
      phrase = bar % 4,
      variation = Math.floor(bar / 16) % 3;
    if (station === 0) {
      if (!step) {
        choir(c[2], t, -0.35);
        choir(c[4], t + 0.07, 0.35);
        tone(c[0], t, beat * 6, 0.115, "sine", 0.43, 0, 0, 0, 0.55);
        for (let j = 1; j <= 4; j++)
          for (const side of [-1, 1]) {
            tone(
              c[j],
              t + 0.032 * j,
              beat * 6.9,
              0.032,
              "triangle",
              0.67,
              side * 0.63,
              1400,
              side * (3 + j),
              0.54,
            );
            tone(
              c[j] + 12,
              t + 0.12 * j,
              beat * 6,
              0.009,
              "sine",
              0.8,
              side * 0.5,
              0,
              side * 5,
              0.52,
            );
          }
      }
      if (step % 4 === 0 || step === 10 || (step === 14 && phrase === 3)) {
        const seq = [
          [1, 3, 4, 2, 3, 2, 1, 2],
          [1, 2, 3, 4, 2, 3, 4, 3],
          [2, 1, 3, 2, 4, 3, 2, 1],
        ][variation];
        string(
          c[seq[step / 2]] + 12,
          t,
          0.054 + 0.016 * Math.cos(index),
          Math.sin(index * 0.41) * 0.51,
        );
      }
      const melody = [
        [76, 77, 81, 79, 77, 76, 74, 72],
        [74, 77, 79, 76, 81, 79, 77, 76],
        [82, 81, 79, 77, 74, 76, 77, 79],
      ];
      if (step === 0 || (step === 10 && phrase !== 3)) {
        const n =
          melody[(Math.floor(bar / 4) + variation) % 3][
            phrase * 2 + (step ? 1 : 0)
          ];
        tone(
          n,
          t,
          beat * (step ? 2.4 : 4),
          0.061,
          "sine",
          0.22,
          0.12,
          0,
          0,
          0.46,
        );
        tone(
          n - 12,
          t,
          beat * 3.3,
          0.029,
          "triangle",
          0.24,
          -0.3,
          1100,
          -6,
          0.38,
        );
      }
    } else if (station === 1) {
      const at = t + (step % 2 ? 0.028 : 0);
      if (step === 0 || step === 8 || (step === 14 && phrase === 3))
        drum(at, "kick", 0.22);
      if (step === 4 || step === 12) {
        drum(at, "snare", 0.095);
        tone(50, at, 0.15, 0.05);
      }
      if (step % 2 === 0) drum(at, "hat", step % 4 ? 0.04 : 0.021);
      if (step % 4 === 0)
        tone(
          c[0] + [0, 7, 12, 7][step / 4] - (c[0] > 40 ? 12 : 0),
          at,
          beat * 1.05,
          0.17,
          "triangle",
          0.008,
          0,
          410,
        );
      if ([0, 6, 10, 12].includes(step))
        for (let j = 1; j < 5; j++) string(c[j], at + 0.012 * j, 0.037, -0.48);
      const roll = [
        [1, 3, 2, 4, 3, 1, 2, 3],
        [2, 1, 3, 2, 4, 3, 1, 2],
        [1, 2, 3, 1, 4, 2, 3, 4],
      ][(bar + variation) % 3];
      if (step % 2 === 0 && !(phrase === 3 && step > 10))
        string(c[roll[step / 2]] + 12, at, 0.068, 0.48, true);
      const lick = [67, 69, 71, 74, 76, 74, 71, 69, 67, 64, 62, 64];
      if ([1, 5, 7, 11, 14].includes(step) && bar % 8 > 1) {
        const n = lick[(bar * 3 + step + variation) % lick.length];
        tone(n, at, 0.43, 0.054, "triangle", 0.022, 0.05, 1900);
        tone(n + 7, at, 0.25, 0.014, "sine", 0.015, -0.1);
      }
    } else {
      if (step % 4 === 0 || (step === 14 && phrase === 3))
        drum(t, "kick", 0.31);
      if (step === 4 || step === 12) {
        drum(t, "snare", 0.2);
        tone(49, t, 0.22, 0.075, "triangle");
      }
      if (step % 2 === 0) drum(t, "hat", step % 4 ? 0.063 : 0.018);
      if (step % 2 === 0 || step === 11)
        tone(
          c[0] + (step % 4 ? 12 : 0),
          t,
          0.29,
          0.155,
          "sawtooth",
          0.008,
          0,
          390,
          0,
          0.38,
        );
      if (!step)
        for (const j of [1, 2, 3, 4])
          for (const side of [-1, 1])
            tone(
              c[j],
              t,
              beat * 5,
              0.026,
              "sawtooth",
              0.19,
              side * 0.57,
              1050,
              side * 6,
              0.55,
            );
      const seq = [1, 2, 4, 3, 1, 3, 2, 4];
      if (step % 2 === 1)
        tone(
          c[seq[(Math.floor(step / 2) + variation) % 8]] + 12,
          t,
          0.23,
          0.043,
          "square",
          0.015,
          Math.sin(index) * 0.55,
          1750,
        );
      const motif = [
        [76, 72, 71],
        [69, 72, 76],
        [79, 76, 74],
        [71, 74, 67],
      ];
      if ([0, 6, 10].includes(step) && bar % 8 !== 7) {
        const n = motif[(phrase + variation) % 4][[0, 6, 10].indexOf(step)];
        for (const side of [-1, 1])
          tone(
            n,
            t,
            beat * 1.55,
            0.039,
            "sawtooth",
            0.046,
            0.2 * side,
            2600,
            side * 8,
            0.44,
          );
      }
    }
  }
  return {
    tick,
    interval: beat / 4,
    dispose() {
      bus.disconnect();
      feedback.disconnect();
      delay.disconnect();
      reverb.disconnect();
    },
  };
}
// Equal-power crossfade keeps the middle of the travel from sounding hollow.
export function mixLevels(on, musicPercent) {
  const share = on ? musicPercent / 100 : 0;
  return { music: Math.sqrt(share), effects: Math.sqrt(1 - share) };
}
export function radio(startAudio, setEffects) {
  const $ = (id) => document.getElementById(id);
  let choice = 0,
    level = 93,
    mix = 93,
    on = false,
    bus,
    ctx,
    timer,
    band;
  try {
    const saved = JSON.parse(localStorage.getItem("skybound-radio"));
    if (saved && stations[saved.choice]) {
      choice = saved.choice;
      if (
        Number.isFinite(saved.level) &&
        (saved.version === 2 || saved.level !== 36)
      )
        level = saved.level;
      if (
        Number.isFinite(saved.mix) &&
        (saved.version === 2 || saved.mix !== 60)
      )
        mix = Math.max(0, Math.min(100, saved.mix));
    }
  } catch {}
  function update() {
    $("power").setAttribute("aria-pressed", on);
    $("power").textContent = on ? "On" : "Off";
    $("radioButton").classList.toggle("playing", on);
    $("radioButton").title = on ? stations[choice][0] : "Radio";
    $("volume").value = level;
    $("percent").textContent = level + "%";
    Array.from($("stations").children).forEach((b, i) =>
      b.setAttribute("aria-pressed", i === choice),
    );
    $("mix").value = mix;
    $("fxShare").textContent = 100 - mix + "%";
    $("musicShare").textContent = mix + "%";
    $("mix").setAttribute(
      "aria-valuetext",
      100 - mix + "% effects, " + mix + "% music",
    );
    const levels = mixLevels(on, mix);
    setEffects(levels.effects);
    if (bus)
      bus.gain.setTargetAtTime(
        levels.music * level * 0.008,
        ctx.currentTime,
        0.05,
      );
    try {
      localStorage.setItem(
        "skybound-radio",
        JSON.stringify({ version: 2, choice, level, mix }),
      );
    } catch {}
  }
  let hideTuning;
  function play(enabled, announce = true) {
    clearInterval(timer);
    if (bus) {
      const old = band,
        prev = bus;
      prev.gain.setTargetAtTime(0, ctx.currentTime, 0.045);
      setTimeout(() => {
        old.dispose();
        prev.disconnect();
      }, 400);
      bus = null;
    }
    on = enabled;
    if (on) {
      ctx = startAudio();
      if (!ctx) {
        on = false;
        update();
        return;
      }
      bus = ctx.createGain();
      bus.gain.value = 0;
      bus.connect(ctx.destination);
      band = arrangement(ctx, bus, choice);
      let next = ctx.currentTime + 0.055,
        index = 0;
      function queue() {
        if (next < ctx.currentTime) next = ctx.currentTime + 0.02;
        while (next < ctx.currentTime + 0.5) {
          band.tick(index++, next);
          next += band.interval;
        }
      }
      queue();
      timer = setInterval(queue, 100);
    }
    update();
    if (announce && $("radioBox").hidden) {
      clearTimeout(hideTuning);
      $("tuning").hidden = false;
      $("tuning").textContent = on ? "♫  " + stations[choice][0] : "Radio off";
      hideTuning = setTimeout(() => {
        $("tuning").hidden = true;
      }, 1900);
    }
  }
  stations.forEach(([title, subtitle], i) => {
    const b = document.createElement("button");
    b.innerHTML =
      "<strong>" + title + "</strong><small>" + subtitle + "</small>";
    b.onclick = () => {
      choice = i;
      play(true);
    };
    $("stations").append(b);
  });
  $("radioButton").onclick = () => {
    $("radioBox").hidden = !$("radioBox").hidden;
    $("radioButton").setAttribute("aria-expanded", !$("radioBox").hidden);
  };
  document.addEventListener("pointerdown", (e) => {
    if (!$("radioDock").contains(e.target)) {
      $("radioBox").hidden = true;
      $("radioButton").setAttribute("aria-expanded", "false");
    }
  });
  $("power").onclick = () => play(!on);
  $("mix").oninput = (e) => {
    mix = Number(e.target.value);
    update();
  };
  $("volume").oninput = (e) => {
    level = Number(e.target.value);
    update();
  };
  play(true, false);
  // Some browsers suspend Web Audio until a trusted user interaction.
  function wake() {
    if (ctx && ctx.state !== "running") ctx.resume();
  }
  for (const event of ["keydown", "pointerdown", "pointerup", "click"])
    document.addEventListener(event, wake, { capture: true });
  return {
    toggle: () => play(!on),
    next: () => {
      choice = (choice + 1) % 3;
      play(true);
    },
    volume: (d) => {
      level = Math.min(100, Math.max(0, level + d));
      update();
    },
    close: () => {
      $("radioBox").hidden = true;
      $("radioButton").setAttribute("aria-expanded", "false");
    },
  };
}
