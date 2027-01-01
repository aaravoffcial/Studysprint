// Original, locally synthesized soundscapes. Audio starts only after a user gesture.
(() => {
  'use strict';
  const TRACKS = {
    water: { name: 'Still Water', bpm: 64, cutoff: 1050, chords: [[48, 55, 62, 64], [45, 52, 59, 60], [53, 60, 67, 69], [50, 57, 64, 65]] },
    dawn: { name: 'Dawn Study', bpm: 76, cutoff: 1550, chords: [[50, 57, 62, 66], [55, 62, 67, 71], [47, 54, 61, 62], [52, 59, 66, 67]] },
    night: { name: 'Night Drift', bpm: 58, cutoff: 800, chords: [[45, 52, 60, 64], [41, 48, 55, 57], [48, 55, 62, 64], [43, 50, 58, 62]] }
  };
  const frequency = note => 440 * 2 ** ((note - 69) / 12);

  class StudyAmbient {
    constructor(onChange) {
      this.onChange = onChange;
      this.context = null;
      this.master = null;
      this.interval = null;
      this.playing = false;
      this.track = 'water';
      this.volume = 35;
      this.step = 0;
      this.nextTime = 0;
    }
    setVolume(value) {
      this.volume = Math.max(0, Math.min(100, Number(value) || 0));
      if (this.context && this.master) {
        const now = this.context.currentTime;
        this.master.gain.cancelScheduledValues(now);
        this.master.gain.setTargetAtTime(this.volume / 100 * 0.65, now, 0.08);
      }
    }
    async play(track = this.track) {
      if (!TRACKS[track] || this.context) return false;
      const Context = window.AudioContext || window.webkitAudioContext;
      if (!Context) return false;
      let context;
      try {
        context = new Context();
        this.context = context;
        this.track = track;
        const master = context.createGain(), filter = context.createBiquadFilter();
        master.gain.value = this.volume / 100 * 0.65;
        filter.type = 'lowpass'; filter.frequency.value = TRACKS[track].cutoff;
        filter.Q.value = 0.5;
        filter.connect(master); master.connect(context.destination);
        this.master = master; this.filter = filter;
        if (context.state !== 'running') await context.resume();
        if (this.context !== context) return false;
        if (context.state !== 'running') { this.stop(); return false; }
        this.playing = true;
        this.nextTime = context.currentTime + 0.06;
        this.schedule();
        this.interval = setInterval(() => this.schedule(), 80);
        this.onChange(true);
        return true;
      } catch {
        if (this.context === context) this.stop();
        return false;
      }
    }
    voice(note, time, duration, level, shape, attack) {
      const context = this.context;
      if (!context || !this.filter) return;
      const oscillator = context.createOscillator(), envelope = context.createGain();
      oscillator.type = shape;
      oscillator.frequency.value = frequency(note);
      const end = time + duration;
      envelope.gain.setValueAtTime(0.0001, time);
      envelope.gain.exponentialRampToValueAtTime(level, time + attack);
      envelope.gain.exponentialRampToValueAtTime(0.0001, end);
      oscillator.connect(envelope); envelope.connect(this.filter);
      oscillator.onended = () => { oscillator.disconnect(); envelope.disconnect(); };
      oscillator.start(time); oscillator.stop(end + 0.02);
    }
    schedule() {
      const context = this.context, track = TRACKS[this.track];
      if (!context || !track || context.state !== 'running') return;
      const beat = 60 / track.bpm, stepTime = beat / 2;
      if (this.nextTime < context.currentTime) this.nextTime = context.currentTime + 0.04;
      while (this.nextTime < context.currentTime + 0.25) {
        const step = this.step, bar = Math.floor(step / 8), position = step % 8;
        const chord = track.chords[bar % track.chords.length], time = this.nextTime;
        if (position === 0) {
          chord.slice(1).forEach((note, i) => this.voice(note, time, beat * 4.1, 0.047, i === 0 ? 'triangle' : 'sine', beat * 0.7));
          this.voice(chord[0] - 12, time, beat * 2.8, 0.08, 'sine', beat * 0.3);
        }
        const pattern = [1, 3, 2, 1, 2, 3, 1, 2];
        if (this.track !== 'night' || position % 2 === 0) {
          const note = chord[pattern[(position + (Math.floor(bar / 4) % 3)) % 8]] + (position === 5 && bar % 2 ? 12 : 0);
          this.voice(note, time + 0.01, beat * 0.85, 0.065, 'sine', 0.035);
        }
        this.step = (step + 1) % 256;
        this.nextTime += stepTime;
      }
    }
    stop(reset = true) {
      clearInterval(this.interval); this.interval = null;
      const context = this.context, master = this.master;
      this.context = null; this.master = null; this.filter = null; this.playing = false;
      if (reset) this.step = 0;
      if (context) {
        try {
          if (master && context.state === 'running') {
            const now = context.currentTime;
            master.gain.cancelScheduledValues(now);
            master.gain.setTargetAtTime(0.0001, now, 0.025);
          }
          setTimeout(() => { if (context.state !== 'closed') void context.close().catch(() => {}); }, 120);
        } catch { /* Audio may already have been closed by the browser. */ }
      }
      this.onChange(false);
    }
    pause() { this.stop(false); }
    get name() { return TRACKS[this.track]?.name || TRACKS.water.name; }
  }
  window.StudyAmbient = StudyAmbient;
})();
