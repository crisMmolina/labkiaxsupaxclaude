// Labkia: rehearse your own script; the prompter waits for blocks and whispers the next word only on request.
// Deterministic logic, no LLM: live transcript ↔ script alignment by word matching.

const $ = (id) => document.getElementById(id);
const cfg = window.LABKIA_CONFIG || {};

// ---------- Supabase (optional: without config the app runs locally) ----------
let sb = null;
let online = false;

async function initSupabase() {
  if (!cfg.SUPABASE_URL || !cfg.SUPABASE_ANON_KEY) {
    setStatus("Modo local (sin guardar)");
    return;
  }
  try {
    const { createClient } = await import("https://esm.sh/@supabase/supabase-js@2");
    sb = createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY);
    const { data } = await sb.auth.getSession();
    if (!data.session) {
      const { error } = await sb.auth.signInAnonymously();
      if (error) throw error;
    }
    online = true;
    setStatus("Conectado · sesión anónima");
  } catch (e) {
    console.warn("Supabase unavailable, local mode", e);
    sb = null;
    setStatus("Modo local (sin conexión)");
  }
}

async function db(promise) {
  if (!online) return { data: null };
  try {
    const res = await promise;
    if (res.error) console.warn(res.error);
    return res;
  } catch (e) {
    console.warn(e);
    return { data: null };
  }
}

function setStatus(t) { $("status").textContent = t; }

// ---------- Text processing ----------
const norm = (w) =>
  w.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9ñ]/g, "");

function splitSentences(text) {
  return text
    .replace(/\s+/g, " ")
    .split(/(?<=[.!?…])\s+|\n+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

const FILLERS = new Set(["eh", "ehh", "ehhh", "em", "emm", "mm", "mmm", "este", "ayuda", "ayudame"]);

// ---------- State ----------
const st = {
  scriptId: null,
  sessionId: null,
  title: "",
  sentences: [],
  words: [], // {s, raw, n}
  committed: 0, // next expected word (after final results)
  pointer: 0, // next expected word (including interim)
  cues: [], // {sentence_idx, kind}
  cuedAt: -1, // pointer where the last cue fired (one cue per position)
  lastHeard: 0,
  gaps: [],
  startedAt: 0,
  active: false,
  demo: false,
};

function loadScript(title, text) {
  st.title = title || "Mi guion";
  st.sentences = splitSentences(text);
  st.words = [];
  st.sentences.forEach((s, si) =>
    s.split(" ").forEach((raw) => {
      const n = norm(raw);
      if (n) st.words.push({ s: si, raw, n });
    })
  );
}

function resetRun() {
  Object.assign(st, { committed: 0, pointer: 0, cues: [], cuedAt: -1, gaps: [], lastHeard: Date.now(), startedAt: Date.now() });
}

// Advance through the script matching heard tokens; a small look-ahead tolerates skipped or misheard words.
function align(from, tokens) {
  let p = from;
  for (const t of tokens) {
    if (!t || FILLERS.has(t) && st.words[p]?.n !== t) continue;
    for (let j = p; j < Math.min(p + 6, st.words.length); j++) {
      const w = st.words[j].n;
      if (w === t || (t.length >= 4 && w.length >= 4 && (w.startsWith(t) || t.startsWith(w)))) {
        p = j + 1;
        break;
      }
    }
  }
  return p;
}

// ---------- Rendering ----------
function renderSentences() {
  const box = $("sentences");
  box.innerHTML = "";
  st.sentences.forEach((s, si) => {
    const p = document.createElement("p");
    p.className = "sentence";
    p.dataset.s = si;
    st.words.forEach((w, wi) => {
      if (w.s !== si) return;
      const span = document.createElement("span");
      span.className = "w";
      span.dataset.i = wi;
      span.textContent = w.raw + " ";
      p.appendChild(span);
    });
    box.appendChild(p);
  });
  updateView();
}

function currentSentence() {
  return st.words[Math.min(st.pointer, st.words.length - 1)]?.s ?? 0;
}

function updateView() {
  const cur = st.pointer >= st.words.length ? st.sentences.length : currentSentence();
  document.querySelectorAll(".sentence").forEach((el) => {
    const si = +el.dataset.s;
    el.classList.toggle("current", si === cur);
    el.classList.toggle("done", si < cur);
  });
  document.querySelectorAll(".w").forEach((el) => {
    const i = +el.dataset.i;
    el.classList.toggle("spoken", i < st.pointer);
    el.classList.toggle("next", i === st.pointer);
  });
  const curEl = document.querySelector(".sentence.current");
  if (curEl) curEl.scrollIntoView({ block: "center", behavior: "smooth" });
  $("progress-bar").style.width = `${Math.round((100 * st.pointer) / Math.max(1, st.words.length))}%`;
  if (st.pointer >= st.words.length && st.active) setTimeout(finish, 900);
}

// ---------- Cue (the wow) ----------
function cue(kind) {
  if (!st.active || st.pointer >= st.words.length) return;
  const w = st.words[st.pointer];
  st.cuedAt = st.pointer;
  st.cues.push({ sentence_idx: w.s, kind });
  $("cue-word").textContent = w.raw.replace(/[.,;:!?¡¿…"“”()]/g, "");
  $("cue").hidden = false;
  clearTimeout(cue.t);
  cue.t = setTimeout(() => ($("cue").hidden = true), 3500);
  // Spoken only when asked: a silence cue is shown, never said out loud.
  if (kind === "requested" && "speechSynthesis" in window) {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance($("cue-word").textContent);
    u.lang = "es-MX";
    u.rate = 0.9;
    u.volume = 0.7;
    speechSynthesis.speak(u);
  }
  if (st.sessionId) db(sb.from("cues").insert({ session_id: st.sessionId, sentence_idx: w.s, kind }));
}

// ---------- Hearing ----------
function heard(text, isFinal) {
  const now = Date.now();
  const gap = now - st.lastHeard;
  if (gap > 300 && gap < 10000) st.gaps.push(gap);
  st.lastHeard = now;
  const tokens = text.split(/\s+/).map(norm).filter(Boolean);
  $("heard").textContent = text.slice(-80);
  if (tokens.some((t) => FILLERS.has(t) && st.words[st.pointer]?.n !== t) && st.cuedAt !== st.pointer) cue("requested");
  const p = align(st.committed, tokens);
  if (isFinal) st.committed = p;
  if (p !== st.pointer) {
    st.pointer = Math.max(st.pointer, p);
    $("cue").hidden = true;
    updateView();
  }
}

function median(a) {
  if (!a.length) return 0;
  const s = [...a].sort((x, y) => x - y);
  return s[Math.floor(s.length / 2)];
}

// A block never triggers help, except a silence well beyond the person's own rhythm (2.5 × median pause, 6 s minimum).
setInterval(() => {
  if (!st.active) return;
  const limit = Math.max(6000, 2.5 * median(st.gaps));
  if (Date.now() - st.lastHeard > limit && st.cuedAt !== st.pointer) cue("silence");
}, 250);

let rec = null;
function startMic() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) return false;
  rec = new SR();
  rec.lang = "es-MX";
  rec.continuous = true;
  rec.interimResults = true;
  rec.onresult = (e) => {
    for (let i = e.resultIndex; i < e.results.length; i++) heard(e.results[i][0].transcript, e.results[i].isFinal);
  };
  rec.onend = () => { if (st.active && !st.demo) try { rec.start(); } catch {} };
  rec.onerror = (e) => {
    if (e.error === "not-allowed") { $("mic-note").textContent = "Sin permiso de micrófono. Prueba “Ver demo”."; stopRun(); show("script"); }
  };
  rec.start();
  return true;
}

// ---------- Flow ----------
function show(name) {
  for (const v of ["script", "rehearse", "results"]) $("view-" + v).hidden = v !== name;
}

async function begin(demo) {
  st.demo = demo;
  resetRun();
  renderSentences();
  show("rehearse");
  $("cue").hidden = true;
  st.active = true;
  if (online) {
    if (!st.scriptId) {
      const { data } = await db(sb.from("scripts").insert({ title: st.title, text: st.sentences.join(" "), sentences: st.sentences }).select("id").single());
      st.scriptId = data?.id ?? null;
    }
    if (st.scriptId) {
      const { data } = await db(sb.from("sessions").insert({ script_id: st.scriptId }).select("id").single());
      st.sessionId = data?.id ?? null;
    }
  }
  if (demo) runDemo();
  else if (!startMic()) {
    $("mic-note").textContent = "Tu navegador no reconoce voz (usa Chrome). Mira la demo o usa el botón Ayuda.";
  }
}

function stopRun() {
  st.active = false;
  try { rec && rec.stop(); } catch {}
  clearTimeout(runDemo.t);
  speechSynthesis?.cancel?.();
}

async function finish() {
  if (!st.active) return;
  stopRun();
  const duration = Math.round((Date.now() - st.startedAt) / 1000);
  if (st.sessionId) await db(sb.from("sessions").update({ duration_s: duration }).eq("id", st.sessionId));

  // Heatmap from this session's cues (read back from Supabase when connected).
  let cues = st.cues;
  if (st.sessionId) {
    const { data } = await db(sb.from("cues").select("sentence_idx, kind").eq("session_id", st.sessionId));
    if (data) cues = data;
  }
  const counts = st.sentences.map((_, i) => cues.filter((c) => c.sentence_idx === i).length);
  const max = Math.max(1, ...counts);
  const asked = cues.filter((c) => c.kind === "requested").length;
  $("summary").textContent = `${st.sentences.length} oraciones en ${duration} s · pediste ayuda ${asked} ${asked === 1 ? "vez" : "veces"}${cues.length > asked ? ` · ${cues.length - asked} pausa${cues.length - asked === 1 ? "" : "s"} larga${cues.length - asked === 1 ? "" : "s"}` : ""}.`;
  $("heatmap").innerHTML = "";
  st.sentences.forEach((s, i) => {
    const row = document.createElement("div");
    row.className = "heat";
    const a = counts[i] / max;
    row.style.borderLeftColor = counts[i] ? `rgba(124,92,255,${0.25 + 0.75 * a})` : "var(--brand-soft)";
    row.style.background = counts[i] ? `rgba(255,209,102,${0.15 + 0.45 * a})` : "var(--card)";
    row.innerHTML = `<span class="n">${counts[i] ? counts[i] + "×" : "—"}</span><span class="t"></span>`;
    row.querySelector(".t").textContent = s;
    $("heatmap").appendChild(row);
  });

  // Warm-up: the 3 sentences with the most cues across every rehearsal of this script.
  let total = counts.slice();
  if (st.scriptId) {
    const { data: sessions } = await db(sb.from("sessions").select("id").eq("script_id", st.scriptId));
    if (sessions?.length) {
      const { data } = await db(sb.from("cues").select("sentence_idx").in("session_id", sessions.map((x) => x.id)));
      if (data) { total = st.sentences.map(() => 0); data.forEach((c) => total[c.sentence_idx]++); }
    }
  }
  const top = total.map((n, i) => [n, i]).filter(([n]) => n > 0).sort((a, b) => b[0] - a[0]).slice(0, 3);
  $("warmup-wrap").hidden = !top.length;
  $("warmup").innerHTML = "";
  top.forEach(([n, i]) => {
    const li = document.createElement("li");
    li.textContent = `${st.sentences[i]} (${n}×)`;
    $("warmup").appendChild(li);
  });
  show("results");
}

// ---------- Plan B: a prerecorded demo session ----------
const DEMO_SCRIPT =
  "Hola, somos Labkia. Presentar en público puede ser el peor momento para una persona que tartamudea. " +
  "Los teleprompters te apuran y los coaches de inteligencia artificial te juzgan. " +
  "Labkia te espera a tu ritmo y te sopla tu siguiente palabra solo cuando lo pides. " +
  "Pega tu guion, ensaya en voz alta y descubre qué oraciones te cuestan más.";

function runDemo() {
  const steps = [];
  const w = st.words.map((x) => x.raw);
  const say = (from, to) => { for (let i = from; i < to; i++) steps.push({ t: 380, say: w.slice(0, i + 1).join(" ") }); };
  say(0, 9); // first sentence and part of the second
  steps.push({ t: 2600 }); // a long pause: nothing happens
  say(9, 21);
  steps.push({ t: 1400, say: w.slice(0, 21).join(" ") + " eh" }); // asks for help with "eh"
  steps.push({ t: 2600 });
  say(21, 33);
  steps.push({ t: 6800 }); // a block beyond their rhythm: shown, not spoken
  say(33, w.length);
  let i = 0;
  const next = () => {
    if (!st.active || i >= steps.length) return;
    const s = steps[i++];
    runDemo.t = setTimeout(() => { if (s.say) heard(s.say, false); next(); }, s.t);
  };
  next();
}

// ---------- Wiring ----------
$("btn-start").onclick = () => {
  const text = $("script").value.trim();
  if (splitSentences(text).length === 0) { $("mic-note").textContent = "Pega tu guion primero."; return; }
  st.scriptId = null;
  loadScript($("title").value.trim(), text);
  begin(false);
};
$("btn-demo").onclick = () => {
  st.scriptId = null;
  loadScript("Pitch de Labkia", DEMO_SCRIPT);
  begin(true);
};
$("btn-help").onclick = () => cue("requested");
$("btn-finish").onclick = finish;
$("btn-again").onclick = () => begin(st.demo);
$("btn-new").onclick = () => { st.scriptId = null; show("script"); };
document.addEventListener("keydown", (e) => {
  if (e.code === "Space" && !$("view-rehearse").hidden) { e.preventDefault(); cue("requested"); }
});

initSupabase();
