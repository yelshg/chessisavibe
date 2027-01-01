/* Chess Is A Vibe: the sound settings. One panel for every place: the Sounds page, Settings, and a sheet during games.
   Every change is saved and heard at once; there is no Save button. Needs sound.js. The look is in design.css (.cv-snd). */
(() => {
  const EV = SoundPacks.EVENTS, GROUPS = { board: 'On the board', game: 'The game', learn: 'Learning' };
  const VOL = [['all', 'Master volume', 'move'], ['board', 'Board sounds', 'capture'], ['learn', 'Learning feedback', 'solved'], ['note', 'Notifications', 'start']];
  const PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.500v15l12.500-7.500z"/></svg>', STOP = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7h10v10H7z"/></svg>';
  const old = id => SOUND_SETS[id].group === 'old';
  let n = 0;

  function mount(box, { open = false } = {}) {
    const id = 'snd' + ++n, packs = g => Object.entries(SOUND_SETS).filter(([, s]) => s.group === g).map(([k, s]) => `<div class="pk"><button type="button" class="pl" data-try="${k}" aria-label="Listen to ${s.label}"${k === 'none' ? ' hidden' : ''}>${PLAY}</button>
      <label><input type="radio" name="${id}" value="${k}"><span><b>${s.label}</b><small>${k === 'none' ? 'No sounds' : g === 'new' ? SoundPacks.PACKS[s.pack].line : s.by}${k === defaultSet() ? '. The default' : ''}</small></span></label></div>`).join('');
    box.classList.add('cv-snd');
    box.innerHTML = `<label class="cv-switch">Sound<input type="checkbox" data-on></label>
      <div class="body">
      <h3>Volume</h3><div class="vols">${VOL.map(([k, name]) => `<label>${name}<output data-out="${k}"></output><input class="cv-range" type="range" min="0" max="100" step="5" data-vol="${k}" aria-label="${name}"></label>`).join('')}</div>
      <p class="mix">Notifications are the start and end of a game, and the clock.</p><label class="cv-switch">Low-time warning<input type="checkbox" data-low></label>
      <h3>Sound pack</h3><p class="mix" data-mix hidden>You have mixed sounds from different packs. Choosing a pack here uses it for everything.</p>
      <div class="packs">${packs('new')}</div><h3>Earlier packs</h3><div class="packs">${packs('old')}</div><div class="packs last">${packs('off')}</div>
      <details${open ? ' open' : ''}><summary>Choose each sound yourself</summary><div data-each></div></details>
      </div>
      <div class="foot"><button type="button" class="cv-btn small" data-reset>Restore defaults</button><button type="button" class="cv-btn small" data-undo hidden>Undo</button><span role="status" data-say></span></div>`;
    const q = s => box.querySelector(s), all = s => [...box.querySelectorAll(s)];

    // The packs that have a sound of their own for this event. An earlier pack that borrows it stays in the list while it is chosen
    const choices = (ev, now) => Object.entries(SOUND_SETS).filter(([k, s]) => k === now || s.kind === 'none' || soundSource(k, ev)[0] === k)
      .map(([k, s]) => `<option value="${k}"${k === now ? ' selected' : ''}>${s.label}</option>`).join('');
    const borrowed = (ev, set) => { const s = soundSource(set, ev); return !s || (s[0] === set && s[1] === ev) ? '' : s[0] === set ? `Uses its ${EV[s[1]].name.toLowerCase().replace('your ', '')} sound` : `Sound from ${SOUND_SETS[s[0]].label}`; };
    let drawn = '';
    function each() {
      const pick = getSoundPick(), key = JSON.stringify(pick); if (key === drawn) return; drawn = key;
      const at = document.activeElement && box.contains(document.activeElement) && document.activeElement.id;
      q('[data-each]').innerHTML = Object.entries(GROUPS).map(([g, title]) => `<h4>${title}</h4>` + SOUND_EVENTS.filter(e => EV[e].group === g).map(e => `<div class="ev" data-ev="${e}"><button type="button" class="pl" data-play="${e}" aria-label="Play ${EV[e].name}">${PLAY}</button>
        <div><label${EV[e].by ? '' : ` for="${id}${e}"`}>${EV[e].name}</label><small>${EV[e].by ? `In the installed app. Sound by ${EV[e].by}` : borrowed(e, pick[e])}</small></div>${EV[e].by ? '<span></span>' : `<select id="${id}${e}" data-pick="${e}">${choices(e, pick[e])}</select>`}<label class="cv-switch"><span class="cv-hide">${EV[e].name} on</span><input type="checkbox" data-ev-on="${e}"></label></div>`).join('')).join('');
      if (at) { const el = document.getElementById(at); if (el) el.focus(); }
    }
    function draw() {
      const pack = soundPack(), on = soundOn();
      q('[data-on]').checked = on; box.classList.toggle('off', !on);
      for (const [k] of VOL) { const v = soundVolume(k), r = q(`[data-vol="${k}"]`); if (+r.value !== v) r.value = v; q(`[data-out="${k}"]`).textContent = v ? v + '%' : 'Off'; }
      q('[data-low]').checked = !soundMuted('lowtime'); q('[data-mix]').hidden = pack !== 'mixed';
      all(`input[name="${id}"]`).forEach(r => { r.checked = r.value === pack; r.closest('.pk').classList.toggle('on', r.checked); });
      each(); all('[data-ev-on]').forEach(c => { c.checked = !soundMuted(c.dataset.evOn); c.closest('.ev').classList.toggle('mute', !c.checked); });
    }

    let playing = null; const quiet = () => { stopPreview(); if (playing) playing.innerHTML = PLAY; playing = null; };
    const say = t => { q('[data-say]').textContent = t; clearTimeout(say.t); say.t = setTimeout(() => { q('[data-say]').textContent = ''; }, 4000); };
    let before = null; const undo = () => { q('[data-undo]').hidden = true; before = null; };
    box.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
      if (d.try) { const same = playing === b; quiet(); if (same) return; playing = b; b.innerHTML = STOP; previewPack(d.try, quiet); }
      else if (d.play) { quiet(); previewSound(getSoundPick()[d.play], d.play); }
      else if ('reset' in d) { quiet(); before = soundState(); restoreSounds(null); q('[data-undo]').hidden = false; say('Everything is back to the defaults.'); }
      else if ('undo' in d && before) { restoreSounds(before); undo(); q('[data-reset]').focus(); say('Your sounds are back.'); }
    });
    box.addEventListener('input', e => { const k = e.target.dataset.vol; if (k) setSoundVolume(k, +e.target.value); });
    box.addEventListener('change', e => {
      const t = e.target, d = t.dataset; undo();
      if (d.vol) previewSound(getSoundPick()[VOL.find(v => v[0] === d.vol)[2]], VOL.find(v => v[0] === d.vol)[2]);
      else if ('on' in d) { setSound(t.checked); if (t.checked) playSound('move'); }
      else if ('low' in d) { setSoundMuted('lowtime', !t.checked); if (t.checked) playSound('lowtime'); }
      else if (d.evOn) { setSoundMuted(d.evOn, !t.checked); if (t.checked) playSound(d.evOn); }
      else if (d.pick) { setSoundFor(d.pick, t.value); previewSound(t.value, d.pick); }
      else if (t.name === id) { quiet(); setSoundPack(t.value); previewSound(t.value, 'move'); }
    });
    const live = () => { if (box.isConnected) draw(); else { removeEventListener('soundprefs', live); quiet(); } };   // also when the choice changes elsewhere
    addEventListener('soundprefs', live); draw();
    return { stop: quiet };
  }

  window.SoundPanel = {
    mount,
    open() { const d = siteNav.sheet('Sounds', '<div data-snd></div>', 'snd'), p = mount(d.querySelector('[data-snd]')); d.addEventListener('close', p.stop); return d; }
  };
})();
