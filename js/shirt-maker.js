/* Shirt Maker: the last stop for every shirt idea on the site.
   Shows the words on a real shirt, saves the picture, and opens the order form already filled in.
   Put <div id="shirt-maker"></div> on a page; it fills in from ?seed= or window.shirtMaker.set(). */
(() => {
  const spot = document.getElementById("shirt-maker");
  if (!spot) return;
  const base = document.currentScript.src.replace(/js\/shirt-maker\.js.*$/, "");
  const shirts = [["Cream", "#F3ECDC"], ["White", "#FFFFFF"], ["Black", "#15171B"], ["Charcoal", "#43474E"], ["Blue", "#0174F3"], ["Navy", "#14264A"]];
  const inks = [["Blue", "#0174F3"], ["Cream", "#F7EFDF"], ["Black", "#15171B"], ["White", "#FFFFFF"], ["Red", "#D93025"]];
  /* name, font file, line spacing, all caps, the kind of joke it suits, words that call for it (checked in this order) */
  const faces = [
    ["Bold", "bebas-neue-latin-400", 0.94, true, "a loud, straight punchline", null],
    ["Spooky", "creepster-latin-400", 1.05, false, "spooky words", /\b(ghosts?|ghosted|halloween|haunt\w*|monsters?|zombies?|vampires?|witch\w*|spook\w*|creep\w*|boo|skulls?|skeletons?|graves?|scar(?:y|ed)|nightmares?|shadows?)\b/i],
    ["Christmas", "mountains-of-christmas-latin-700", 1.12, false, "Christmas words", /\b(christmas|xmas|santa|claus\w*|reindeer|sleigh\w*|elf|elves|jingle|merry|mistletoe|noel|no l|yule\w*|ho ho|carol\w*|stocking|holidays?|tis the season|greetings)\b/i],
    ["Classic", "libre-baskerville-latin-700", 1.2, false, "proper, official words", /\b(institut\w*|department|division|official\w*|dictionary|noun|adjective|verb|grammar|clause|university|college|professor|committee|bureau\w*|philosoph\w*|polite|pardon|therefore|honou?r|museum|established|est|sir|madam)\b/i],
    ["Frosty", "snowburst-one-latin-400", 1.12, false, "cold words", /\b(ice|icy|icicles?|bicles|frost\w*|frozen|freez\w*|snow\w*|cold|chill\w*|winter|penguins?|brr+)\b/i],
    ["Drippy", "rubik-wet-paint-latin-400", 1.12, true, "drippy, stinky words", /\w*(?:stink|fume|flume|sneez|snot|slime|bugger|buger)\w*|\b(drip\w*|melt\w*|wet|water\w*|leak\w*|ooz\w*|goo(?:ey)?|gross|yuck\w*|smell\w*|sweat\w*|gas|gassy|farts?|poop\w*|toilet|puddle|paint\w*|ink|soggy|nos(?:e|y))\b/i],
    ["Computer", "vt323-latin-400", 0.9, false, "computer words", /\b(java ?script|codes?|coding|coded|debug\w*|bugs?|browsers?|servers?|command|computers?|hack\w*|robots?|androids?|ai|internet|wi-?fi|password|download\w*|error|404|user not found|data|loading|reboot\w*|offline|online|printer|algorithm|software|pixels?|cache\w*|pups)\b|\$\w*[a-z]|<\/?\w+>/i],
    ["Case File", "special-elite-latin-400", 1.15, false, "case-file words", /\b(case|evidence|detective|suspects?|witness\w*|burglars?|crimes?|clues?|classified|confidential|secret|mystery|spy|spies|typewriter|reports?|wanted|alibi|guilty)\b/i],
    ["Coffee Shop", "lobster-latin-400", 1.15, false, "coffee and food words", /\b(coffee|java|espresso|latte|mocha|caffein\w*|brew\w*|beans?|decaf|mugs?|cafe|diner|pickles?|dill\w*|deli\w*|bananas?|bagels?|bacon|cheese|pizza|tacos?|chili|salami|donuts?|eggs?|kitchen|spoons?)\b/i],
    ["Rock Band", "metal-mania-latin-400", 1.08, false, "rock band words", /\b(band|rock|metal|guitars?|concert|tour|drum\w*|amps?|headbang\w*|roadie|encore)\b/i],
    ["Groovy", "shrikhand-latin-400", 1.15, false, "groovy throwback words", /\b(groov\w*|disco|retro|vintage|peace|hippie|sixties|seventies|60s|70s|funky|far out|bus|blast from the past|boogie)\b/i],
    ["Script", "pacifico-latin-400", 1.35, false, "sweet words", /\b(love\w*|hearts?|soul\w*|sweet\w*|kiss\w*|hugs?|darling|honey|valentine\w*|dreams?|beautiful|blessed|bless|mom|mama|grandma|priceless|flowers?|blooms?|sorry|thank\w*)\b/i],
    ["Comic", "bangers-latin-400", 1.0, false, "loud, silly words", /!|\b(boom|pow|bam|wow|oops|yikes|argu\w*|yell\w*|crash\w*|bang|zap|crazy|insan\w*|silly|goofy|birds?|ducks?|chickens?|hero|super\w*)\b/i],
    ["Marker", "permanent-marker-latin-400", 1.12, false, "a hand-scrawled aside", /\?|\b(teacher|school|homework|kids?|do not|don't|nope|whatever|shut up|yeah|huh|call your mother|chores?|trash)\b/i]
  ].map(f => [f[0], `SM ${f[0]}`, ...f.slice(2), f[1]]);
  /* The joke picks its own lettering: the first kind of word found wins, front side first. */
  const match = () => { for (const text of [state.front, state.back]) for (let i = 1; i < faces.length; i++) if (text !== sample && faces[i][5].test(text)) return i; return 0; };
  const sample = "Your words here";
  const state = { side: "front", front: "", back: "", shirt: 0, ink: 0, face: 0, auto: true, size: "L", from: "T-Shirt Design Lab" };

  document.head.insertAdjacentHTML("beforeend", `<style>
${faces.map(f => `@font-face{font-family:"${f[1]}";src:url("${base}assets/fonts/${f[6]}-normal.woff2") format("woff2")}`).join("")}
.sm{margin:0 0 1rem;padding:clamp(18px,3vw,34px);border-radius:14px;background:#f7efdf;color:#15171b;font:17px/1.5 Inter,system-ui,Arial,sans-serif;scroll-margin-top:16px}.sm *{box-sizing:border-box;letter-spacing:0;text-transform:none}
.sm h2{margin:0 0 4px;color:#15171b;font:800 clamp(28px,4vw,42px)/1.1 Inter,system-ui,Arial,sans-serif}.sm>p{margin:0 0 20px;color:#3a3f47}
.sm-g{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,1fr);gap:clamp(18px,3vw,40px);align-items:start}.sm canvas{display:block;width:100%;height:auto;border-radius:10px;background:#d9d2c3}
.sm label,.sm legend{display:block;margin:0 0 6px;padding:0;color:#15171b;font:700 16px/1.3 Inter,system-ui,Arial,sans-serif}.sm textarea,.sm select{display:block;width:100%;margin:0 0 16px;padding:11px 12px;border:1px solid #6b7078;border-radius:7px;background:#fff;color:#15171b;font:17px/1.4 Inter,system-ui,Arial,sans-serif}.sm textarea{min-height:0;resize:vertical}
.sm fieldset{min-width:0;margin:0 0 16px;padding:0;border:0}.sm-r{display:flex;flex-wrap:wrap;gap:8px}
.sm button{min-height:46px;margin:0;padding:0 15px;border:2px solid #6b7078;border-radius:8px;background:#fff;color:#15171b;font:700 16px/1.2 Inter,system-ui,Arial,sans-serif;cursor:pointer}.sm button[aria-pressed=true]{border-color:#0174F3;box-shadow:inset 0 0 0 1px #0174F3;background:#e8f2ff}
.sm .sm-c{display:inline-flex;align-items:center;gap:8px;padding:0 13px 0 8px}.sm .sm-c i{width:26px;height:26px;border:1px solid #6b7078;border-radius:50%}
.sm .sm-go{width:100%;min-height:54px;margin:4px 0 10px;border-color:#0174F3;background:#0174F3;color:#fff;font-size:19px;font-weight:800}.sm .sm-go:hover{background:#0563cf}.sm button:focus-visible,.sm textarea:focus-visible,.sm select:focus-visible{outline:3px solid #15171b;outline-offset:2px}
.sm .sm-why{margin:8px 0 6px}.sm summary{min-height:44px;padding:10px 0;color:#0757b8;font-weight:700;cursor:pointer}.sm summary:focus-visible{outline:3px solid #15171b;outline-offset:2px}.sm .sm-faces button{font-size:21px;font-weight:400}.sm-n{margin:10px 0 0;color:#3a3f47;font-size:16px}.sm-t{margin:0 0 10px}.sm-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
@media(max-width:760px){.sm-g{grid-template-columns:1fr}}</style>`);

  const chips = (name, list) => list.map((c, i) => `<button type="button" class="sm-c" data-${name}="${i}" aria-pressed="false"><i style="background:${c[1]}"></i>${c[0]}</button>`).join("");
  spot.innerHTML = `<section class="sm" aria-labelledby="sm-h"><h2 id="sm-h">Put it on a shirt.</h2><p>Type it, see it, order it.</p><div class="sm-g">
<div><div class="sm-r sm-t"><button type="button" data-side="front">Front</button><button type="button" data-side="back">Back</button></div><canvas width="1000" height="1080" role="img" aria-label="Shirt preview"></canvas></div>
<div><label for="sm-front">Words on the front</label><textarea id="sm-front" rows="2" maxlength="120"></textarea><label for="sm-back">Words on the back (optional)</label><textarea id="sm-back" rows="2" maxlength="120"></textarea>
<fieldset><legend>Lettering</legend><button type="button" id="sm-auto" aria-pressed="true">Match the joke</button><p class="sm-n sm-why" id="sm-why" role="status"></p><details><summary>Pick my own</summary><div class="sm-r sm-faces"></div></details></fieldset>
<fieldset><legend>Shirt color</legend><div class="sm-r">${chips("shirt", shirts)}</div></fieldset><fieldset><legend>Word color</legend><div class="sm-r">${chips("ink", inks)}</div></fieldset>
<label for="sm-size">Size</label><select id="sm-size">${["S", "M", "L", "XL", "2XL", "3XL"].map(s => `<option${s === "L" ? " selected" : ""}>${s}</option>`).join("")}</select>
<button type="button" class="sm-go" id="sm-order">Order this shirt</button><div class="sm-r"><button type="button" id="sm-save">Save shirt picture</button><button type="button" id="sm-print">Save print file</button></div>
<p class="sm-n" id="sm-note" role="status">Robert confirms the price with you before anything is printed or paid for.</p></div></div></section>`;

  const $ = s => spot.querySelector(s), canvas = $("canvas"), ctx = canvas.getContext("2d");
  const luma = hex => { const n = parseInt(hex.slice(1), 16); return ((n >> 16) * 299 + (n >> 8 & 255) * 587 + (n & 255) * 114) / 1000; };

  /* Fit the words into a box: try every line count and keep the one that prints biggest. */
  function letter(c, text, x, y, w, h, color) {
    const [, family, lead, up] = faces[state.face], rows = text.trim().split(/\n+/).map(r => r.trim()).filter(Boolean), show = r => up ? r.toUpperCase() : r;
    if (!rows.length) return;
    c.font = `100px "${family}"`; c.textAlign = "center"; c.textBaseline = "alphabetic";
    const ink = r => { const m = c.measureText(show(r)); return { w: Math.max(m.width, m.actualBoundingBoxLeft + m.actualBoundingBoxRight, 1), up: m.actualBoundingBoxAscent, down: m.actualBoundingBoxDescent }; };
    const measure = r => ink(r).w, options = [rows];
    if (rows.length === 1) {
      const words = rows[0].split(/\s+/);
      for (let n = 2; n <= Math.min(words.length, 7); n++) {
        let low = Math.max(...words.map(measure)), high = measure(rows[0]);
        const wrap = max => words.reduce((out, word) => { const next = out.length ? `${out[out.length - 1]} ${word}` : word; if (out.length && measure(next) <= max) out[out.length - 1] = next; else out.push(word); return out; }, []);
        for (let i = 0; i < 14; i++) { const mid = (low + high) / 2; if (wrap(mid).length <= n) high = mid; else low = mid; }
        options.push(wrap(high + 0.5));
      }
    }
    const size = o => Math.min(w * 97 / Math.max(...o.map(measure)), h * 97 / (ink(o[0]).up + ink(o[o.length - 1]).down + lead * 100 * (o.length - 1)));
    const best = options.reduce((a, b) => size(b) > size(a) * 1.02 ? b : a), top = ink(best[0]).up / 100, s = Math.min(size(best), h * 0.62);
    c.font = `${s}px "${family}"`; c.fillStyle = color;
    best.forEach((r, i) => c.fillText(show(r), x + w / 2, y + top * s + i * lead * s));
  }

  const loaded = new Set();
  function draw() {
    if (state.auto) state.face = match();
    const f = faces[state.face];
    if (!loaded.has(f[1])) document.fonts.load(`40px "${f[1]}"`).then(() => { loaded.add(f[1]); if (faces[state.face] === f) draw(); }).catch(() => loaded.add(f[1]));
    $("#sm-auto").setAttribute("aria-pressed", String(state.auto));
    const why = state.auto ? `${f[0]}: made for ${f[4]}.` : `${f[0]}: your pick.`;
    if ($("#sm-why").textContent !== why) $("#sm-why").textContent = why;
    const cloth = shirts[state.shirt][1], dark = luma(cloth) < 110, line = dark ? "#ffffff30" : "#00000026";
    ctx.clearRect(0, 0, 1000, 1080); ctx.fillStyle = "#d9d2c3"; ctx.fillRect(0, 0, 1000, 1080);
    const body = new Path2D("M362 92 C300 112 226 138 178 168 C130 200 84 330 48 440 L198 506 C214 470 226 440 238 420 C246 600 240 830 232 1000 C400 1026 600 1026 768 1000 C760 830 754 600 762 420 C774 440 786 470 802 506 L952 440 C916 330 870 200 822 168 C774 138 700 112 638 92 C606 " + (state.side === "front" ? "170 394 170" : "124 394 124") + " 362 92 Z");
    ctx.save(); ctx.shadowColor = "#0000004d"; ctx.shadowBlur = 34; ctx.shadowOffsetY = 14; ctx.fillStyle = cloth; ctx.fill(body); ctx.restore();
    ctx.strokeStyle = line; ctx.lineWidth = 3; ctx.stroke(body);
    ctx.stroke(new Path2D("M238 420 C226 350 224 290 236 236 M762 420 C774 350 776 290 764 236 M62 420 L210 486 M938 420 L790 486 M234 978 C400 1004 600 1004 766 978" + (state.side === "front" ? " M346 98 C392 196 608 196 654 98" : " M346 98 C392 148 608 148 654 98")));
    letter(ctx, state[state.side], 300, state.side === "front" ? 262 : 226, 400, 470, inks[state.ink][1]);
    canvas.setAttribute("aria-label", `${shirts[state.shirt][0]} shirt, ${state.side}: ${state[state.side].trim() || "blank"}`);
    for (const key of ["side", "face", "shirt", "ink"]) spot.querySelectorAll(`[data-${key}]`).forEach(b => b.setAttribute("aria-pressed", String(b.dataset[key] === String(state[key]))));
  }

  const note = text => { $("#sm-note").textContent = text; };
  const words = () => (state.front.trim() === sample ? "" : state.front.trim()) || state.back.trim();
  function save(c, name) {
    c.toBlob(blob => { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }, "image/png");
  }
  const need = () => { if (words()) return true; note("Type some words first."); $("#sm-front").focus(); return false; };

  spot.addEventListener("click", event => {
    const b = event.target.closest("button"); if (!b) return;
    if (b.id === "sm-auto") state.auto = true;
    if (b.dataset.face) state.auto = false;
    if (b.dataset.side) state.side = b.dataset.side;
    for (const key of ["face", "shirt", "ink"]) if (b.dataset[key]) state[key] = Number(b.dataset[key]);
    if (b.dataset.shirt && Math.abs(luma(shirts[state.shirt][1]) - luma(inks[state.ink][1])) < 45) state.ink = luma(shirts[state.shirt][1]) < 140 ? 1 : 0;
    draw();
  });
  $("details").addEventListener("toggle", () => { const box = $(".sm-faces"); if (!box.childElementCount) { box.innerHTML = faces.map((f, i) => `<button type="button" data-face="${i}" style="font-family:'${f[1]}'">${f[0]}</button>`).join(""); draw(); } });
  const typed = side => () => { state[side] = $(`#sm-${side}`).value; state.side = side; draw(); };
  $("#sm-front").addEventListener("input", typed("front")); $("#sm-back").addEventListener("input", typed("back"));
  $("#sm-size").addEventListener("change", event => { state.size = event.target.value; });
  $("#sm-save").addEventListener("click", () => { if (need()) { save(canvas, `my-shirt-${state.side}.png`); note(`Saved the ${state.side} of your shirt.`); } });
  $("#sm-print").addEventListener("click", () => {
    if (!need()) return;
    if (!state[state.side].trim()) return note(`The ${state.side} is blank. Pick the side with words on it.`);
    const c = document.createElement("canvas"); c.width = 3600; c.height = 4200;
    letter(c.getContext("2d"), state[state.side], 60, 60, 3480, 4080, inks[state.ink][1]);
    save(c, `print-file-${state.side}.png`); note(`Saved the ${state.side} print file. The background is clear.`);
  });
  $("#sm-order").addEventListener("click", () => {
    if (!need()) return;
    const spec = [`Front: ${(state.front.trim() === sample ? "" : state.front.trim()).replace(/\s+/g, " ") || "blank"}`, `Back: ${state.back.trim().replace(/\s+/g, " ") || "blank"}`, `Shirt: ${shirts[state.shirt][0]}, size ${state.size}`, `Lettering: ${faces[state.face][0]}, ${inks[state.ink][0]}`].join(". ");
    window.open(window.studioPrintRequest({ title: words().replace(/\s+/g, " "), printer: "Printify", product: `T-shirt, ${shirts[state.shirt][0]}, ${state.size}`, from: `${state.from}. ${spec}` }), "_blank", "noopener");
    note("The order form opened in a new tab with your shirt filled in. Add your name, phone and email, then send it.");
  });

  window.shirtMaker = {
    set({ front = "", back = "", from }, show = true) {
      state.front = front.trim().replace(/^["“](.*)["”]$/, "$1"); state.back = back.trim(); state.side = "front"; state.auto = true; if (from) state.from = from;
      $("#sm-front").value = state.front; $("#sm-back").value = state.back; draw();
      if (show) spot.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion:reduce)").matches ? "auto" : "smooth", block: "start" });
    }
  };
  const seed = (new URLSearchParams(location.search).get("seed") || "").slice(0, 120);
  const names = { "idea-fabricator": "Idea Fabricator", "roberts-puns": "Robert's Puns", "spit-out": "Spit-Out T-Shirt Machine", "spitter": "T-Shirt Spitter", "double-taker": "The Double-Taker" };
  state.from = names[new URLSearchParams(location.search).get("source")] || state.from;
  window.shirtMaker.set({ front: seed || sample }, false);
})();
