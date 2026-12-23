/* "Print this" button for the studio apps and demos.
   The visitor says what to print, picks a product and a printer, and lands on the order form with it all filled in.
   Nothing is sent to a printer automatically: Robert confirms the price and places the order. */
(() => {
  const page = document.currentScript.dataset.app || "demo";
  const title = document.title.split(/\s+[—|]\s+Eye Teasers|\s+[|]\s+/)[0].trim();
  const read = selector => { const el = document.querySelector(selector); return el ? (el.value ?? el.textContent).trim() : ""; };
  const idea = () => ({
    java: () => read("#title") || read("#flavor"),
    double: () => read("#input"),
    shirt: () => read("#seed"),
    kick: () => ""
  }[page] || (() => title))();
  const css = `
#pt-open{position:fixed;left:14px;bottom:14px;z-index:40;min-height:46px;padding:0 18px;border:2px solid #f7efdf;border-radius:8px;background:#0174F3;color:#fff;font:800 16px/1 Inter,system-ui,Arial,sans-serif;letter-spacing:0;text-transform:none;cursor:pointer;box-shadow:0 6px 20px #0006;width:auto;margin:0}
#pt-open:hover{background:#0563cf}#pt-open:focus-visible,#pt *:focus-visible{outline:3px solid #80b9ff;outline-offset:2px}
#pt{box-sizing:border-box;width:min(460px,calc(100vw - 24px));max-height:calc(100dvh - 24px);margin:auto;padding:24px;overflow:auto;border:0;border-radius:14px;background:#f7efdf;color:#0b0d10;font:16px/1.45 Inter,system-ui,Arial,sans-serif;text-align:left;cursor:auto}#pt::backdrop{background:#000a}
#pt *{box-sizing:border-box;letter-spacing:0;text-transform:none}#pt h2{margin:0 0 16px;color:#0b0d10;font:800 26px/1.15 Inter,system-ui,Arial,sans-serif}
#pt label.pt-f,#pt legend{display:block;margin:0 0 6px;padding:0;color:#0b0d10;font-size:15px;font-weight:700}#pt input[type=text],#pt select{display:block;width:100%;min-height:46px;margin:0 0 16px;padding:0 12px;border:1px solid #6b7078;border-radius:6px;background:#fff;color:#0b0d10;font:16px Inter,system-ui,Arial,sans-serif}
#pt fieldset{margin:0 0 14px;padding:0;border:0}#pt .pt-p{display:flex;gap:12px;align-items:center;min-height:52px;margin:0 0 8px;padding:8px 14px;border:2px solid #cfc7b6;border-radius:8px;background:#fff;color:#0b0d10;cursor:pointer}#pt .pt-p:has(:checked){border-color:#0174F3;background:#e8f2ff}
#pt .pt-p input{width:20px;height:20px;margin:0;flex:none;accent-color:#0174F3}#pt .pt-p b{display:block;color:#0b0d10}#pt .pt-p small{display:block;color:#4a4f57;font-size:14px}
#pt p{margin:0 0 16px;color:#3a3f47;font-size:15px}#pt .pt-a{display:flex;gap:10px;flex-wrap:wrap}#pt button{flex:1 1 auto;width:auto;min-height:48px;margin:0;padding:0 18px;border:2px solid #0174F3;border-radius:8px;background:#0174F3;color:#fff;font:800 16px Inter,system-ui,Arial,sans-serif;cursor:pointer}#pt button.pt-c{background:none;color:#0b0d10;border-color:#6b7078}`;
  const place = page === "demo" ? "#pt-open{top:14px;bottom:auto}" : "body{padding-bottom:84px}";
  const printers = [["Printify", "Shirts, mugs, stickers and more"], ["Printful", "Shirts, embroidery and home items"], ["Pixels", "Art prints, canvas and frames"]];
  const add = () => {
    document.head.insertAdjacentHTML("beforeend", `<style>${css}${place}</style>`);
    document.body.insertAdjacentHTML("beforeend", `<button id="pt-open" type="button" aria-haspopup="dialog">Print this</button>
<dialog id="pt" aria-labelledby="pt-h"><form method="dialog"><h2 id="pt-h">Print this</h2>
<label class="pt-f" for="pt-what">What should it say or show?</label><input id="pt-what" type="text" maxlength="160" required>
<label class="pt-f" for="pt-product">Print it on</label><select id="pt-product">${["T-shirt", "Hoodie or sweatshirt", "Mug", "Sticker", "Art print", "Canvas", "Something else"].map(p => `<option>${p}</option>`).join("")}</select>
<fieldset><legend>Choose a printer</legend>${printers.map(([name, line], i) => `<label class="pt-p"><input type="radio" name="pt-printer" value="${name}"${i ? "" : " checked"}><span><b>${name}</b><small>${line}</small></span></label>`).join("")}</fieldset>
<p>Robert confirms the final price before anything is printed or paid for.</p>
<div class="pt-a"><button type="submit" value="go">Continue to order form</button><button class="pt-c" type="button">Cancel</button></div></form></dialog>`);
    const box = document.getElementById("pt"), what = document.getElementById("pt-what");
    // Demos listen for the pointer and space bar on the window; keep them out of the form.
    for (const type of ["keydown", "keyup", "mousedown", "mouseup", "touchstart", "touchend", "touchmove"]) for (const el of [box, document.getElementById("pt-open")]) el.addEventListener(type, event => event.stopPropagation(), { passive: true });
    document.getElementById("pt-open").addEventListener("click", () => { what.value = idea().slice(0, 160); box.showModal(); });
    box.querySelector(".pt-c").addEventListener("click", () => box.close());
    box.querySelector("form").addEventListener("submit", () => {
      const printer = box.querySelector("[name=pt-printer]:checked").value, product = document.getElementById("pt-product").value;
      window.open(window.studioPrintRequest({ title: what.value.trim(), printer, product, from: title }), "_blank", "noopener");
    });
  };
  document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", add) : add();
})();
