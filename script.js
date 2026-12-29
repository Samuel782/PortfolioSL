// Fade-in sections as they scroll into view.
const reveals = document.querySelectorAll('.reveal');
if ('IntersectionObserver' in window) {
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
    }
  }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
  reveals.forEach((el) => io.observe(el));
} else {
  reveals.forEach((el) => el.classList.add('in'));
}

const yearEl = document.getElementById('year');
if (yearEl) yearEl.textContent = new Date().getFullYear();
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Rustbucket: a small animated Control|24-style console.
const strips = document.querySelector('.console-strips');
if (strips) {
  const names = ['KICK', 'SNR', 'OH L', 'OH R', 'BASS', 'GTR', 'KEYS', 'VOX', 'BV 1', 'BV 2', 'FX', 'MSTR'];
  const state = names.map((name, i) => {
    const el = document.createElement('div');
    el.className = 'strip';
    el.innerHTML = `
      <div class="scribble">${name}</div>
      <div class="vpot"></div>
      <div class="fader-row">
        <div class="meter"></div><div class="track"><div class="cap"></div></div><div class="meter"></div>
      </div>
      <div class="mute${i === 5 ? ' on' : ''}"></div>`;
    strips.appendChild(el);
    return {
      el,
      meters: el.querySelectorAll('.meter'),
      cap: el.querySelector('.cap'),
      vpot: el.querySelector('.vpot'),
      base: 35 + Math.random() * 35,
    };
  });

  const reduce = reduceMotion;
  const setFaders = () => state.forEach((s) => {
    s.cap.style.setProperty('--pos', `${Math.round(30 + Math.random() * 55)}%`);
    s.vpot.style.setProperty('--rot', `${Math.round(-130 + Math.random() * 260)}deg`);
  });
  setFaders();

  if (!reduce) {
    let visible = false;
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(strips);
    setInterval(() => {
      if (!visible) return;
      state.forEach((s) => s.meters.forEach((m) => {
        const lvl = Math.max(4, Math.min(98, s.base + (Math.random() - 0.5) * 50));
        m.style.setProperty('--lvl', `${lvl}%`);
      }));
    }, 110);
    setInterval(() => { if (visible) setFaders(); }, 3200);
  }
}

// Duetto page: a fake subtitle feed that types the original and fades in the translation.
const demo = document.querySelector('.captions-demo');
if (demo) {
  const orig = demo.querySelector('.captions-orig');
  const tr = demo.querySelector('.captions-tr');
  const lang = demo.querySelector('.captions-lang');
  const lines = [
    // Citazione da Aldo, Giovanni e Giacomo, «Tel chi el telùn» (1999).
    ['IT → EN (Prof. Cataldo)', 'Seconda frase', 'number two.'],
    ['IT → EN (Prof. Cataldo)', 'Una frase che capita spesso di sentir dire, o di dover dire…', 'Yes.'],
    ['IT → EN (Prof. Cataldo)', 'Questa frase si sente in mezzo al traffico…', 'In the traffic.'],
    ['IT → EN (Prof. Cataldo)', 'Nei parcheggi…', 'In the parking.'],
    ['IT → EN (Prof. Cataldo)', 'Sui marciapiedi…', 'On the marciapaisis.'],
    ['IT → EN (Prof. Cataldo)', 'Ma va là, va là, va là!', 'Let’s go, let’s go, let’s go!'],
  ];
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  async function play() {
    for (let i = 0; ; i = (i + 1) % lines.length) {
      const [l, o, t] = lines[i];
      // Fade both lines out and empty them before the next sentence starts.
      orig.classList.add('hidden');
      tr.classList.add('hidden');
      await wait(260);
      orig.textContent = '';
      tr.textContent = '';
      orig.classList.remove('hidden');
      lang.textContent = l;
      if (reduceMotion) {
        orig.textContent = o;
      } else {
        orig.innerHTML = '<span class="cursor"></span>';
        const cursor = orig.firstChild;
        for (const word of o.split(' ')) {
          cursor.before((cursor.previousSibling ? ' ' : '') + word);
          await wait(110 + Math.random() * 90);
        }
        cursor.remove();
      }
      await wait(reduceMotion ? 300 : 600);
      tr.textContent = t;
      tr.classList.remove('hidden');
      await wait(3600);
    }
  }

  // Always running: it must not get stuck if the browser misses a scroll event.
  play();
}

// Contact form: sends through Web3Forms, so the inbox address never appears on the page.
const form = document.getElementById('contact-form');
if (form) {
  const status = form.querySelector('.form-status');
  const button = form.querySelector('button[type="submit"]');
  const topic = new URLSearchParams(location.search).get('argomento');
  if (topic && form.argomento.querySelector(`option[value="${CSS.escape(topic)}"]`)) form.argomento.value = topic;

  const say = (msg, kind) => { status.textContent = msg; status.className = 'form-status ' + (kind || ''); };

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (form.botcheck.checked) return;

    let firstBad = null;
    for (const el of form.querySelectorAll('[required]')) {
      const bad = !el.value.trim() || (el.type === 'email' && !el.checkValidity());
      el.classList.toggle('invalid', bad);
      if (bad && !firstBad) firstBad = el;
    }
    if (firstBad) { say('Manca qualcosa: controlla i campi in rosso.', 'err'); firstBad.focus(); return; }

    if (form.access_key.value.startsWith('INCOLLA_QUI')) {
      say('Il modulo non è ancora attivo. Nel frattempo mi trovi su GitHub.', 'err');
      return;
    }

    const data = Object.fromEntries(new FormData(form));
    const label = form.argomento.selectedOptions[0].textContent;
    data.subject = `Portfolio: ${label} (da ${data.name})`;
    delete data.botcheck;

    button.disabled = true;
    say('Invio in corso…');
    try {
      const res = await fetch('https://api.web3forms.com/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(data),
      });
      const out = await res.json().catch(() => ({}));
      if (!res.ok || out.success === false) throw new Error(out.message || res.status);
      form.reset();
      say('Fatto! Il messaggio è arrivato, ti rispondo appena posso.', 'ok');
    } catch {
      say('Qualcosa è andato storto. Riprova tra poco, o scrivimi su GitHub.', 'err');
    } finally {
      button.disabled = false;
    }
  });

  form.addEventListener('input', (e) => e.target.classList.remove('invalid'));
}

// Lavori: elenco dei video TOGETHER (data/together.json si aggiorna da solo su GitHub).
const videoList = document.getElementById('together-videos');
if (videoList) {
  fetch('data/together.json', { cache: 'no-cache' })
    .then((r) => (r.ok ? r.json() : []))
    .then((videos) => {
      for (const v of videos) {
        const a = document.createElement('a');
        a.href = `https://www.youtube.com/watch?v=${encodeURIComponent(v.id)}`;
        a.target = '_blank';
        a.rel = 'noopener';
        const img = document.createElement('img');
        img.src = `https://i.ytimg.com/vi/${encodeURIComponent(v.id)}/mqdefault.jpg`;
        img.alt = '';
        img.loading = 'lazy';
        const title = document.createElement('span');
        title.textContent = v.title;
        a.append(img, title);
        const li = document.createElement('li');
        li.append(a);
        videoList.append(li);
      }
    })
    .catch(() => {});
}
