/* ESCAPE OPS — 📜 플레이어 단서 문서 (?mode=clue&id=1) */
(function (global) {
  'use strict';

  const st = {
    room: '',
    id: 1,
    clue: null,
    spoken: 0
  };

  let root = null;
  let bus = null;

  function mount(el, ctx) {
    root = el;
    st.room = ctx.room || 'ROOM-1026';
    st.id = Math.max(1, parseInt(ctx.clue || ctx.id || 1, 10) || 1);
    st.clue = EO.clueOf(st.room, st.id);
    root.innerHTML = template();
    document.body.classList.add('clue-body');
    paint();
    startBus();
    EO.Wake.auto();
    publish(st.clue);
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function template() {
    return '' +
      '<div class="clue" id="clueRoot">' +
        '<div class="clue-vignette"></div>' +
        '<article class="clue-doc" id="clueDoc">' +
          '<div class="clue-top">' +
            '<span class="clue-classified">CLASSIFIED RECORD</span>' +
            '<span class="clue-no" id="clueNo">NO. 01</span>' +
          '</div>' +
          '<h1 class="clue-title" id="clueTitle">단서</h1>' +
          '<div class="clue-rule"><i></i><span>◆</span><i></i></div>' +
          '<p class="clue-body" id="clueBody"></p>' +
          '<figure class="clue-media" id="clueMedia" hidden>' +
            '<img id="clueImg" alt="단서 이미지">' +
            '<figcaption>증거 자료 · 회수본</figcaption>' +
          '</figure>' +
          '<button class="clue-voice" id="btnClueVoice" type="button">▶ 음성 기록 듣기</button>' +
          '<div class="clue-foot">' +
            '<span>ESCAPE OPS · 단서 기록</span>' +
            '<span id="clueRoom">' + esc(st.room) + '</span>' +
          '</div>' +
        '</article>' +
      '</div>';
  }

  function paint() {
    const c = st.clue || EO.clueOf(st.room, st.id);
    const no = EO.$('#clueNo');
    if (no) no.textContent = 'NO. ' + ('0' + c.id).slice(-2);
    const t = EO.$('#clueTitle');
    if (t) t.textContent = c.title || '단서';
    const b = EO.$('#clueBody');
    if (b) {
      b.innerHTML = '';
      String(c.body || '').split('\n').forEach((line, i, all) => {
        b.appendChild(document.createTextNode(line));
        if (i < all.length - 1) b.appendChild(document.createElement('br'));
      });
    }
    const media = EO.$('#clueMedia');
    const img = EO.$('#clueImg');
    if (media && img) {
      if (c.image) { img.src = c.image; media.hidden = false; }
      else { media.hidden = true; img.removeAttribute('src'); }
    }
    document.title = 'ESCAPE OPS · 단서 ' + c.id + ' · ' + (c.title || '');
    global.__EO_CLUE = { id: c.id, title: c.title, room: st.room };
  }

  function startBus() {
    if (!EO.Bus) return;
    bus = EO.Bus;
    bus.payload = { label: '단서 ' + st.id };
    bus.on('up', () => publish(st.clue));
    bus.on('s', onState);
    bus.start({ room: st.room, role: 'clue', prefix: 'clue' });
  }

  function onState(msg) {
    if (!msg) return;
    if (msg.k === 'clue_set' && Number(msg.id) === st.id) {
      EO.saveClue(st.room, st.id, { title: msg.title, body: msg.body });
      st.clue = EO.clueOf(st.room, st.id);
      paint();
    }
  }

  // 📍 단서 발견 보고 — 관제실·스태프에 실시간 전달
  function publish(clue) {
    if (!bus || !bus.connected) return false;
    const c = clue || st.clue || EO.clueOf(st.room, st.id);
    const ok = bus.pub('s', {
      k: 'clue_found',
      id: c.id,
      title: c.title,
      room: st.room,
      time: Date.now()
    });
    if (ok) global.__EO_CLUE_FOUND = { id: c.id, title: c.title, room: st.room, at: Date.now() };
    return ok;
  }

  // ▶ 음성 기록 듣기 — 귓속말 + 낮은 톤 한국어 TTS
  async function speakDoc() {
    const c = st.clue || EO.clueOf(st.room, st.id);
    EO.Sound.arm();
    EO.Sound.setVolume(0.95);
    EO.Sound.play('whisper');
    st.spoken = Date.now();
    global.__EO_CLUE_SPOKEN = { id: c.id, at: st.spoken };
    const btn = EO.$('#btnClueVoice');
    if (btn) { btn.classList.add('on'); btn.textContent = '⏹ 읽는 중…'; }
    setTimeout(() => {
      EO.Sound.speak(String(c.body || '').replace(/\n+/g, ' '), { rate: 0.74, pitch: 0.28, volume: 1 });
    }, 900);
    setTimeout(() => {
      if (btn) { btn.classList.remove('on'); btn.textContent = '▶ 다시 듣기'; }
    }, 2600);
  }

  function wire() {
    const v = EO.$('#btnClueVoice');
    if (v) v.addEventListener('click', speakDoc);
    // 문서를 탭해도 음성 잠금을 미리 풀어 둔다
    document.addEventListener('pointerdown', () => { EO.Sound.arm(); }, { passive: true });
  }

  const origMount = mount;
  const wrappedMount = function (el, ctx) {
    origMount(el, ctx);
    wire();
  };

  function unmount() {
    if (root) root.innerHTML = '';
    document.body.classList.remove('clue-body');
  }

  global.EO = global.EO || {};
  global.EO.Clue = { mount: wrappedMount, unmount, state: st, publish };
})(window);
