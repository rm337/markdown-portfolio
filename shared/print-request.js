/* Builds the pre-filled order form link used by the apps and the Shop My Art page.
   The form requires a price and a commission brief, so print orders fill those in for the buyer. */
window.studioPrintRequest = ({ title, printer, product = "", from = "" }) => {
  const art = /print|canvas/i.test(product) || (!product && printer === "Pixels");
  const fields = {
    q8_radio6: art ? "Open Edition Print" : product ? "Merchandise" : "",
    q9_textbox7: title,
    q10_number8: "0",
    q11_number9: "1",
    q17_textbox15: product,
    q21_textarea19: "Print order, not a commission.",
    q22_textbox20: title,
    q27_radio25: "Fulfillment Partner Shipping",
    q28_radio26: "Fulfillment Partner Shipping",
    q31_textarea29: `Print provider: ${printer}. ${from ? `Made in: ${from}. ` : ""}Price is set to 0 until Robert confirms it. Please confirm the available product, size, material, and price.`
  };
  return "https://form.jotform.com/262514078519057?" + Object.entries(fields).filter(([, value]) => value).map(([key, value]) => `${key}=${encodeURIComponent(value)}`).join("&");
};
