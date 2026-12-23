/* Shared "Pay with Venmo" section, shown above the footer on oceanofink.com, inksults.ink and teksmex.com. */
(() => {
  const site = document.currentScript.dataset.site;
  const what = {
    ocean: "For prints, originals and custom work bought directly from Robert.",
    ink: "For custom work ordered directly from Robert.",
    teks: "For creative services and custom work ordered directly from Robert. Coffee and art supplies are paid for at each store’s own checkout."
  }[site];
  const css = `
.vm{position:relative;z-index:1;background:#0b0d10;color:#f7efdf;padding:52px clamp(16px,4vw,64px) 56px;font-family:Inter,ui-sans-serif,system-ui,Arial,sans-serif}.vm *{box-sizing:border-box}
.vm-in{display:grid;grid-template-columns:1fr 1fr;gap:40px;align-items:center;max-width:1150px;margin:auto}
.vm h2{margin:0 0 10px;max-width:none;color:#f7efdf;font-family:inherit;font-size:clamp(28px,4vw,46px);font-weight:800;letter-spacing:-.035em;line-height:1.1;text-transform:none}
.vm p{margin:0;max-width:52ch;color:#c3c9d3;font-size:17px;line-height:1.55}
.vm ol{margin:0 0 20px;padding-left:1.4em;color:#f7efdf;font-size:17px;line-height:1.55}.vm li+li{margin-top:6px}
.vm-act{display:flex;flex-wrap:wrap;gap:12px}
.vm a{display:inline-flex;align-items:center;justify-content:center;min-height:48px;padding:0 20px;border:2px solid #0174F3;border-radius:6px;color:#fff;font-size:16px;font-weight:800;letter-spacing:0;text-decoration:none;text-transform:none}
.vm a.vm-pay{background:#0174F3}.vm a:hover{background:#0563cf;border-color:#0563cf}.vm a:focus-visible{outline:3px solid #f7efdf;outline-offset:3px}
@media(max-width:700px){.vm-in{grid-template-columns:1fr;gap:22px}.vm a{width:100%}}`;
  const add = () => {
    const footers = document.querySelectorAll("footer"), footer = footers[footers.length - 1];
    if (!footer || document.getElementById("pay-venmo")) return;
    document.head.insertAdjacentHTML("beforeend", `<style>${css}${site === "ink" ? ".vm{background:none;padding-left:0;padding-right:0}" : ""}</style>`);
    footer.insertAdjacentHTML("beforebegin", `<section class="vm" id="pay-venmo" aria-labelledby="vm-title"><div class="vm-in"><div><h2 id="vm-title">Pay with Venmo</h2><p>${what}</p></div><div><ol><li>Send a request.</li><li>Wait for Robert’s reply with the final price.</li><li>Pay that amount to <strong>@InkspirationsStudios</strong> and say what it’s for in the note.</li></ol><div class="vm-act"><a class="vm-pay" href="https://venmo.com/u/InkspirationsStudios" target="_blank" rel="noopener noreferrer">Pay a confirmed order</a><a href="https://form.jotform.com/263066671685063" target="_blank" rel="noopener noreferrer">Send a request</a></div></div></div></section>`);
  };
  document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", add) : add();
})();
