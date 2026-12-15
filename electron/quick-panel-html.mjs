// The panel is app-authored HTML loaded from a data: URL, so it can carry no remote resource and needs no bundler.
// The eyes are the app's own drawing, not a second face: the coordinates below are the eye dots from
// src/components/inkFaces.ts and the mood shapes from MOOD_EYES in BotCard's MoodEyes, and a test fails if they drift.

/** Two eye dots per character, on the app's 100 × 100 face grid. */
export const QUICK_EYES = Object.freeze({
  sprout: Object.freeze([[37, 49], [64, 49]]),
  cloud: Object.freeze([[37, 49], [64, 49]]),
  ghost: Object.freeze([[38, 47], [64, 47]]),
  antenna: Object.freeze([[37, 49], [64, 49]]),
  pebble: Object.freeze([[37, 49], [64, 49]]),
  flower: Object.freeze([[37, 49], [64, 49]]),
  tall: Object.freeze([[37, 49], [64, 49]]),
  ear: Object.freeze([[37, 49], [64, 49]]),
});

const INK = "#151a1f";
const CREAM = "#f2eee4";
const TEAL = "#4fb3a9";
const TEAL_DARK = "#0e6e74";

/** The moods the face can wear. The eyes and the mouth both read from this one list. */
export const QUICK_MOODS = Object.freeze(["idle", "working", "waiting", "happy", "tired", "annoyed", "asleep"]);

/** Eyes only, cropped to the eye band so the notch is a shallow strip rather than a squashed face. Every mood is drawn
 * and the page shows the one on the svg's own data-mood, so a state change is one attribute, not a new document. */
export function eyesOnly(faceId, { accent = TEAL } = {}) {
  const dots = QUICK_EYES[faceId] ?? QUICK_EYES.sprout;
  const [left, right] = dots;
  const group = (mood, body) => `<g data-mood="${mood}">${body}</g>`;
  const lx = left[0], ly = left[1], rx = right[0], ry = right[1];
  const shapes = [
    group("idle", `<g fill="currentColor"><circle cx="${lx}" cy="${ly}" r="3.5"/><circle cx="${rx}" cy="${ry}" r="3.5"/></g>`),
    group("working", `<g fill="currentColor"><rect x="33" y="46" width="8" height="7" rx="2.5"/><rect x="60" y="46" width="8" height="7" rx="2.5"/></g>`),
    group("waiting", `<g fill="currentColor"><circle cx="${lx}" cy="${ly}" r="4.6"/><circle cx="${rx}" cy="${ry}" r="4.6"/></g>`),
    group("happy", `<g fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"><path d="M33 50 Q37 45 41 50"/><path d="M60 50 Q64 45 68 50"/></g>`),
    // half-shut: the same dots with the top cut away, so a long day reads without a second drawing
    group("tired", `<g fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"><path d="M33 50 Q37 53 41 50"/><path d="M60 50 Q64 53 68 50"/></g>`),
    // narrowed: a flat lid over the same dot
    group("annoyed", `<g fill="currentColor"><circle cx="${lx}" cy="${ly}" r="3.5"/><circle cx="${rx}" cy="${ry}" r="3.5"/></g><g stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M32 ${ly - 5} L42 ${ly - 5}"/><path d="M59 ${ry - 5} L69 ${ry - 5}"/></g>`),
    group("asleep", `<g fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M33 ${ly} L41 ${ly}"/><path d="M60 ${ry} L68 ${ry}"/></g>`),
  ].join("");
  const accents = `<g fill="${accent}"><circle cx="30" cy="${ly}" r="1.7"/><circle cx="71" cy="${ry}" r="1.7"/></g>`;
  return `<svg viewBox="25 40 50 18" data-mood="idle" aria-hidden="true" focusable="false">${accents}${shapes}</svg>`;
}

/** The mouth per mood, on the app's 100 × 100 face grid, next to the eyes' own coordinates. */
export const QUICK_MOUTHS = Object.freeze({
  idle: "M44 61 Q50 66 56 61",
  working: "M45 62 L55 62",
  waiting: "M46 60 Q50 64 54 60",
  happy: "M43 60 Q50 69 57 60",
  tired: "M44 64 Q50 60 56 64",
  annoyed: "M44 63 L56 63",
  asleep: "M46 62 Q50 65 54 62",
});

/** Eyes and mouth together, for the panel, which has room for a whole face. */
export function faceOnly(faceId) {
  const dots = QUICK_EYES[faceId] ?? QUICK_EYES.sprout;
  const [left, right] = dots;
  const group = (mood) => `<g data-mood="${mood}">${eyesOnly(faceId).match(new RegExp(`<g data-mood="${mood}">([\\s\\S]*?)</g>(?=<g data-mood=|$)`, "u"))?.[1] ?? ""}<path d="${QUICK_MOUTHS[mood]}" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round"/></g>`;
  const shapes = QUICK_MOODS.map(group).join("");
  const accents = `<g fill="${TEAL}"><circle cx="${left[0] - 7}" cy="${left[1]}" r="1.7"/><circle cx="${right[0] + 7}" cy="${right[1]}" r="1.7"/></g>`;
  return `<svg viewBox="22 36 56 34" data-mood="idle" aria-hidden="true" focusable="false">${accents}${shapes}</svg>`;
}

/** Only the group matching the svg's mood is drawn. */
const MOOD_CSS = `svg [data-mood]{display:none}${QUICK_MOODS.map(mood => `svg[data-mood="${mood}"] [data-mood="${mood}"]`).join(",")}{display:block}`;

const CSP = "default-src 'none'; img-src data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'; form-action 'none'";

const PALETTE = `
:root{color-scheme:dark;--ground:#151a1ff2;--text:${CREAM};--quiet:#b9bdb6;--surface:#f2eee412;--line:#f2eee42b;--active:${TEAL};--send:${TEAL};--send-ink:${INK}}
:root[data-theme="light"]{color-scheme:light;--ground:#f2eee4f7;--text:${INK};--quiet:#525a56;--surface:#151a1f09;--line:#151a1f26;--active:${TEAL_DARK};--send:${TEAL_DARK};--send-ink:${CREAM}}
@media (prefers-reduced-transparency: reduce){:root{--ground:#151a1f;--surface:#20262b}:root[data-theme="light"]{--ground:#f2eee4;--surface:#e7e2d6}}
*{box-sizing:border-box}html,body{margin:0;height:100%;background:transparent;overflow:hidden;-webkit-user-select:none;user-select:none}
body{font:13px/1.45 Inter,system-ui,-apple-system,"Segoe UI",sans-serif;color:var(--text)}
button{font:inherit;color:inherit;background:none;border:0;padding:0;cursor:pointer}button:disabled{cursor:default;opacity:.42}
:focus-visible{outline:2px solid var(--active);outline-offset:2px}
@media (prefers-reduced-motion: reduce){*{animation:none!important;transition:none!important}}`;

const DOCK_CSS = `${PALETTE}${MOOD_CSS}
body{display:grid;place-items:center;background:transparent}
#dock{display:grid;place-items:center;gap:0;width:214px;height:41px;padding:0 12px;background:var(--ground);border:1px solid var(--line);border-top:0;border-radius:0 0 18px 18px;box-shadow:0 8px 22px #10151a55;color:var(--text)}
#dock svg{width:96px;height:28px;display:block}`;

const PANEL_CSS = `${PALETTE}${MOOD_CSS}
body{display:grid;grid-template-rows:auto 1fr auto;background:var(--ground);border:1px solid var(--line);border-radius:20px;overflow:hidden}
header{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:10px 12px;border-bottom:1px solid var(--line)}
.row{display:flex;align-items:center;gap:6px}
.icon{display:grid;place-items:center;width:30px;height:30px;border:1px solid var(--line);border-radius:15px;background:var(--surface)}
.icon svg{width:15px;height:15px;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}
.icon[aria-pressed="true"]{border-color:var(--active);color:var(--active)}
main{overflow:auto;scrollbar-width:thin;display:grid;grid-template-columns:72px minmax(0,1fr);column-gap:16px;align-content:start;padding:18px 18px 10px}
.eyes{margin-top:18px;display:grid;place-items:center;width:58px;height:42px;border-radius:21px;background:${CREAM};border:1px solid #151a1f33;color:${INK}}
.eyes svg{width:46px;height:28px}
.eyes[data-theme="light"]{background:#fff}
.answer{font-size:19px;line-height:1.3;margin:0 0 10px;font-weight:500}
.receipt{display:flex;gap:7px;align-items:baseline;margin:0 0 10px;font-size:12px;color:var(--quiet)}
.receipt .tick{color:var(--active);font-weight:650}
.chip{justify-self:end;margin:0 0 8px;padding:6px 11px;border:1px solid var(--line);border-radius:16px;background:var(--surface);font-size:12px;max-width:100%;overflow-wrap:anywhere}
footer{display:grid;gap:8px;padding:0 18px 14px}
body[data-ready="true"] main{overflow:hidden;align-items:center;padding:16px 18px 0}
body[data-ready="true"] .eyes{margin-top:0}
body[data-ready="true"] #receipts,body[data-ready="true"] #chips,body[data-ready="true"] #state{display:none}
body[data-ready="true"] .answer{margin:0}
.dots{display:flex;justify-content:center;gap:6px}.dots i{width:6px;height:6px;border-radius:50%;background:var(--quiet);opacity:.45}.dots i[data-on="true"]{background:var(--active);opacity:1}
form{display:flex;align-items:center;gap:8px;padding:4px 5px 4px 13px;border:1px solid var(--line);border-radius:15px;background:var(--surface)}
input{flex:1;min-width:0;border:0;background:none;color:inherit;font:inherit;padding:8px 0}
input::placeholder{color:var(--quiet)}
#send{display:grid;place-items:center;width:30px;height:30px;border-radius:50%;background:var(--send);color:var(--send-ink)}
#send svg{width:14px;height:14px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
#state{font-size:11px;color:var(--quiet);text-align:center}`;

/** The collapsed notch: eyes only, one click opens the panel. Nothing else is clickable, so it cannot swallow desktop clicks. */
export function quickDockHtml({ faceId = "sprout", mood = "idle", label = "Open Parallax" } = {}) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${CSP}"><title>Parallax</title><style>${DOCK_CSS}</style></head>
<body><button id="dock" type="button" aria-label="${label}">${eyesOnly(faceId).replace('data-mood="idle"', `data-mood="${QUICK_MOODS.includes(mood) ? mood : "idle"}"`)}</button>
<script>const dock=document.getElementById("dock");dock.addEventListener("click",()=>window.quickPanel.open());
window.quickPanel.subscribe(view=>{const eyes=document.querySelector("#dock svg");if(eyes&&view&&view.mood)eyes.dataset.mood=view.mood;if(view&&typeof view.activity==="string")dock.setAttribute("aria-label",view.activity?"Parallax: "+view.activity:"Open Parallax")});</script></body></html>`;
}

/** The ready card and the conversation, in one document: the same panel grows instead of a second window. */
export function quickPanelHtml({ faceId = "sprout", greeting = "Hi. What can I do for you?", standby = "", theme = "dark" } = {}) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${CSP}"><title>Parallax</title><style>${PANEL_CSS}</style></head>
<body><header><div class="row">
<button class="icon" id="mode-computer" type="button" aria-label="Computer control (not available yet)" aria-pressed="false" disabled><svg viewBox="0 0 20 20"><path d="m4 3 10 7-5 .8-1.8 4z"/></svg></button>
<button class="icon" id="mode-voice" type="button" aria-label="Voice (not available yet)" aria-pressed="false" disabled><svg viewBox="0 0 20 20"><rect x="8" y="3" width="4" height="9" rx="2"/><path d="M5.5 9.5a4.5 4.5 0 0 0 9 0M10 14v3"/></svg></button>
<button class="icon" id="mode-edit" type="button" aria-label="Edit" aria-pressed="false"><svg viewBox="0 0 20 20"><path d="m3.5 15.5.8-3.4 8.4-8.4 2.5 2.5-8.4 8.5zM11.5 5l2.5 2.5"/></svg></button>
</div><div class="row">
<button class="icon" id="theme" type="button" aria-label="Switch to light" aria-pressed="false"><svg viewBox="0 0 20 20"><circle cx="10" cy="10" r="3.4"/><path d="M10 2v2M10 16v2M2 10h2M16 10h2M4.6 4.6l1.4 1.4M14 14l1.4 1.4M15.4 4.6 14 6M6 14l-1.4 1.4"/></svg></button>
<button class="icon" id="close" type="button" aria-label="Close and return to the notch"><svg viewBox="0 0 20 20"><path d="m5 5 10 10M15 5 5 15"/></svg></button>
</div></header>
<main><div class="eyes" id="eyes">${faceOnly(faceId)}</div><div id="lane"><p class="answer" id="answer"></p><div id="receipts"></div><div id="chips"></div></div></main>
<footer><div class="dots" id="dots" aria-hidden="true"><i data-on="true"></i><i></i><i></i></div><form id="ask"><input id="text" type="text" autocomplete="off" spellcheck="false" aria-label="Ask Parallax" placeholder="Ask Parallax…"><button id="send" type="submit" aria-label="Send"><svg viewBox="0 0 20 20"><path d="M10 15V5M6 9l4-4 4 4"/></svg></button></form><p id="state" role="status"></p></footer>
<script>
const GREETING=${JSON.stringify(greeting)}, STANDBY=${JSON.stringify(standby)};
const answer=document.getElementById("answer"),receipts=document.getElementById("receipts"),chips=document.getElementById("chips"),state=document.getElementById("state"),input=document.getElementById("text"),send=document.getElementById("send"),eyes=document.getElementById("eyes");
function el(tag,cls,text){const node=document.createElement(tag);if(cls)node.className=cls;if(text!=null)node.textContent=text;return node}
function paint(view){
  const ready=!view||view.state==="ready";
  answer.textContent=ready?(STANDBY||GREETING):(view.answer||GREETING);
  receipts.replaceChildren();chips.replaceChildren();
  for(const item of (view&&view.receipts)||[]) receipts.append(el("p","receipt",(item.ok===false?"":"✓ ")+(item.text||"")));
  for(const item of (view&&view.asks)||[]) chips.append(el("p","chip",item));
  state.textContent=(view&&view.status)||"";
  document.body.dataset.ready=String(ready);
  const eyeSvg=eyes.querySelector("svg");if(eyeSvg&&view&&view.mood)eyeSvg.dataset.mood=view.mood;
  window.quickPanel[ready?"ready":"chat"]();
  const busy=Boolean(view&&view.busy);input.disabled=busy;send.disabled=busy;
  document.querySelectorAll("#dots i").forEach((dot,index)=>dot.dataset.on=String(index===(view&&view.dot)||(!view&&index===0)));
}
document.getElementById("theme").addEventListener("click",event=>{const next=document.documentElement.dataset.theme==="light"?"dark":"light";document.documentElement.dataset.theme=next;eyes.dataset.theme=next;event.currentTarget.setAttribute("aria-label",next==="light"?"Switch to dark":"Switch to light");window.quickPanel.theme(next)});
document.getElementById("close").addEventListener("click",()=>window.quickPanel.collapse());
document.getElementById("mode-edit").addEventListener("click",()=>{window.quickPanel.chat();input.focus()});
document.getElementById("ask").addEventListener("submit",event=>{event.preventDefault();const text=input.value.trim();if(!text)return;window.quickPanel.send(text);input.value=""});
window.quickPanel.subscribe(paint);
document.documentElement.dataset.theme=${JSON.stringify(theme)};eyes.dataset.theme=${JSON.stringify(theme)};
paint(null);
</script></body></html>`;
}
