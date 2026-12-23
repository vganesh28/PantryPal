/* Privacy page: one button that clears everything this site saved */

(function () {
  "use strict";

  const btn = document.querySelector("[data-forget]");
  if (!btn) return;
  btn.addEventListener("click", () => {
    window.PantryPal.cart.clear();
    try {
      ["pantrypal.cart", "pantrypal.order"].forEach((key) => localStorage.removeItem(key));
      ["pantrypal.details", "pantrypal.lights"].forEach((key) => sessionStorage.removeItem(key));
    } catch (e) {
      /* Storage is blocked, so there was nothing to clear */
    }
    document.querySelector("[data-forgot]").textContent = "Done. Your cart, receipt and checkout details are gone from this browser, and the pantry is dark again.";
  });
})();
