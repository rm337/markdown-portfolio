/* Shared apps, photo wall and Procreate brush set. Shown above the footer on each site.
   oceanofink.com already has its own apps and wall, so it shows only the brush set. */
(() => {
  const site = document.currentScript.dataset.site, home = "https://oceanofink.com/";
  const css = `
.xt{position:relative;z-index:1;background:#0b0d10;color:#f7efdf;padding:56px clamp(16px,4vw,64px) 64px;font-family:Inter,ui-sans-serif,system-ui,Arial,sans-serif}.xt *{box-sizing:border-box}
.xt-in{max-width:1150px;margin:auto}.xt section+section{margin-top:64px}
.xt h2{margin:0 0 8px;max-width:none;color:#f7efdf;font-family:inherit;font-size:clamp(28px,4vw,46px);font-weight:800;letter-spacing:-.035em;line-height:1.1;text-transform:none}
.xt p{margin:0 0 22px;max-width:60ch;color:#c3c9d3;font-size:17px;line-height:1.55}
.xt-apps{display:grid;grid-template-columns:repeat(4,1fr);gap:16px}
.xt-apps a{display:block;overflow:hidden;border-radius:10px;background:#171c25;color:#f7efdf;text-decoration:none}.xt-apps img{display:block;width:100%;height:auto;aspect-ratio:16/9;object-fit:cover}
.xt-apps strong{display:block;padding:14px 16px 0;font-size:18px;line-height:1.25}.xt-apps span{display:block;padding:5px 16px 18px;color:#c3c9d3;font-size:15px;line-height:1.45}
.xt-apps a:hover strong{text-decoration:underline;text-underline-offset:4px}
.xt .xt-btn{display:inline-flex;align-items:center;justify-content:center;min-height:48px;margin-top:22px;padding:0 22px;border-radius:6px;background:#0174F3;color:#fff;font-size:16px;font-weight:800;text-decoration:none}
.xt-wall{display:grid;grid-template-columns:1.5fr 1fr;gap:32px;align-items:center}
.xt-room{position:relative;display:block;aspect-ratio:3/2;overflow:hidden;border-radius:10px;background:#d9d4c9}.xt-room>img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.xt-room>.xt-art{inset:auto;left:52%;top:28%;width:auto;height:auto;max-width:34%;max-height:44%;transform:translate(-50%,-50%);object-fit:contain;padding:1.3%;background:#f1ede4;border:3px solid #202020;box-shadow:3px 5px 12px #0006}
.xt-picks{display:flex;gap:10px}.xt-picks button{flex:1;min-width:0;padding:0;aspect-ratio:4/3;overflow:hidden;border:3px solid #2b3340;border-radius:6px;background:none;cursor:pointer}.xt-picks button[aria-pressed=true]{border-color:#0174F3}.xt-picks img{display:block;width:100%;height:100%;object-fit:cover}
.xt-brush{display:grid;grid-template-columns:minmax(0,340px) 1fr;gap:32px;align-items:center}.xt-brush img{display:block;width:100%;height:auto;border-radius:10px}
.xt-brush strong{display:block;margin:0 0 8px;font-size:22px;line-height:1.3}.xt-soon{display:inline-block;padding:9px 14px;border:1px solid #80b9ff;border-radius:6px;color:#80b9ff;font-size:15px;font-weight:700}
.xt a:focus-visible,.xt button:focus-visible{outline:3px solid #f7efdf;outline-offset:3px}
@media(max-width:900px){.xt-apps{grid-template-columns:1fr 1fr}}
@media(max-width:700px){.xt-wall,.xt-brush{grid-template-columns:1fr;gap:20px}.xt-apps{gap:12px}.xt-apps strong{padding:12px 12px 0;font-size:16px}.xt-apps span{padding:4px 12px 14px;font-size:14px}}`;
  const apps = [
    ["java-jive/index.html", "app-java-jive.jpg", "Java Jive™", "Name a coffee flavor. Get fresh wordplay."],
    ["double-taker.html", "app-double-taker.jpg", "The Double-Taker", "Type a phrase and see it a second way."],
    ["tshirt-machine.html", "app-tshirt-machine.jpg", "Spit-Out T-Shirt Machine", "One thought in, three shirt ideas out."],
    ["kick-the-ai.html", "app-kick-the-ai.jpg", "Kick the AI™", "Vent, then get a cleaner instruction back."]
  ];
  const wall = [["Open Road", "approved-photography", "open-road"], ["Electric Bloom", "approved-artwork", "electric-bloom"], ["Water in Flight", "approved-photography", "water-in-flight"], ["The Shadows of Time", "approved-artwork", "the-shadows-of-time"]];
  const pic = file => `${home}assets/images/wall-feature/${file}.jpg`;
  const studio = ([title, folder, file]) => `${home}wall-studio/index.html?${new URLSearchParams({ artwork: title, image: `assets/images/portfolio/${folder}/${file}.jpg` })}`;
  const appsHtml = `<section aria-labelledby="xt-apps"><h2 id="xt-apps">Apps to check out</h2><p>Free to play right now. Nothing to install and no account needed.</p><div class="xt-apps">${apps.map(([url, img, name, line]) => `<a href="${home}${url}"><img src="${home}assets/images/try-me/${img}" alt="" width="640" height="360" loading="lazy"><strong>${name}</strong><span>${line}</span></a>`).join("")}</div><a class="xt-btn" href="${home}try-me.html">See all 32 to try</a></section>`;
  const wallHtml = `<section aria-labelledby="xt-wall"><div class="xt-wall"><a class="xt-room" href="${studio(wall[0])}" aria-label="Open Wall Studio with Open Road"><img src="${pic("room")}" alt="Living room with a blue sofa" loading="lazy"><img class="xt-art" src="${pic("open-road")}" alt="Open Road framed on a living room wall" loading="lazy"></a><div><h2 id="xt-wall">See the art on your own wall</h2><p>Pick a piece, then try it in your own room.</p><div class="xt-picks" role="group" aria-label="Choose a picture for the wall">${wall.map(([title, , file], i) => `<button type="button" aria-pressed="${i === 0}" aria-label="${title}"><img src="${pic(file)}" alt="" loading="lazy"></button>`).join("")}</div><a class="xt-btn xt-open" href="${studio(wall[0])}">Try it on your wall</a></div></div></section>`;
  const brushHtml = `<section aria-labelledby="xt-brush"><div class="xt-brush"><img src="${home}assets/images/fluid-soul-brush-set.webp" alt="Fluid Soul Mini Brush Set, Volume 01 cover" width="720" height="720" loading="lazy"><div><h2 id="xt-brush">Procreate brush sets</h2><strong>Fluid Soul Mini Brush Set, Volume 01</strong><p>Fluid, expressive brushes for lettering, flowing strokes and textured work in Procreate on iPad.</p><span class="xt-soon">Coming soon</span></div></div></section>`;
  const add = () => {
    const footers = document.querySelectorAll("footer"), footer = document.getElementById("pay-venmo") || footers[footers.length - 1];
    if (!footer || document.querySelector(".xt")) return;
    document.head.insertAdjacentHTML("beforeend", `<style>${css}${site === "ink" ? ".xt{background:none;padding-left:0;padding-right:0}" : ""}</style>`);
    footer.insertAdjacentHTML("beforebegin", `<div class="xt"><div class="xt-in">${site === "ocean" ? "" : appsHtml + wallHtml}${brushHtml}</div></div>`);
    const box = document.querySelector(".xt"), buttons = [...box.querySelectorAll(".xt-picks button")];
    buttons.forEach((button, i) => button.addEventListener("click", () => {
      buttons.forEach(other => other.setAttribute("aria-pressed", String(other === button)));
      const art = box.querySelector(".xt-art"), room = box.querySelector(".xt-room");
      art.src = pic(wall[i][2]); art.alt = `${wall[i][0]} framed on a living room wall`;
      room.href = box.querySelector(".xt-open").href = studio(wall[i]); room.setAttribute("aria-label", `Open Wall Studio with ${wall[i][0]}`);
    }));
  };
  document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", add) : add();
})();
