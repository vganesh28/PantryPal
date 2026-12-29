/* See it on your shelf
   Phones can show a liner at its real size through the camera: iPhones with Quick Look (assets/ar/liner.usdz),
   Android phones with Google's Scene Viewer (assets/ar/liner.glb). Both come with the phone, so there's nothing to install.
   Computers show a code to scan. It leads to /#see-it, which offers the camera right away. */

(function () {
  "use strict";

  const PP = window.PantryPal;
  const buttons = document.querySelectorAll("[data-see-it]");
  if (!buttons.length || typeof HTMLDialogElement !== "function") return;

  const apple = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const android = /android/i.test(navigator.userAgent);
  const quickLook = apple && document.createElement("a").relList.supports("ar");
  const file = (type) => new URL(`assets/ar/liner.${type}`, document.baseURI).href;

  function camera() {
    const link = document.createElement("a");
    if (quickLook) {
      const say = { callToAction: "Shop kits", checkoutTitle: "PantryPal smart liner", checkoutSubtitle: "24 by 14 inches, one for each shelf", price: `Kits from ${PP.money(PP.product("starter").price)}` };
      link.rel = "ar";
      link.href = `${file("usdz")}#allowsContentScaling=0&${Object.entries(say).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join("&")}`;
      link.append(new Image()); // Quick Look only opens links that hold a picture
      link.addEventListener("message", (e) => e.data === "_apple_ar_quicklook_button_tapped" && PP.go("shop"));
      link.hidden = true;
      document.body.append(link);
      setTimeout(() => link.remove(), 600000);
    } else {
      const back = encodeURIComponent(location.href.split("#")[0] + "#kit");
      const about = new URLSearchParams({ file: file("glb"), mode: "ar_preferred", resizable: "false", title: "PantryPal smart liner" });
      link.href = `intent://arvr.google.com/scene-viewer/1.2?${about}#Intent;scheme=https;package=com.google.android.googlequicksearchbox;action=android.intent.action.VIEW;S.browser_fallback_url=${back};end;`;
    }
    link.click();
  }

  function ask() {
    const box = document.createElement("dialog");
    box.className = "see-it";
    box.setAttribute("aria-labelledby", "see-it-title");
    box.innerHTML = `
      <button class="close-btn" type="button" aria-label="Close"><svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="m4 4 12 12M16 4 4 16"/></svg></button>
      <h2 id="see-it-title">See it on your shelf</h2>
      ${quickLook || android
        ? `<p>Point your phone at a shelf and a liner appears on it, at its real size: 24 by 14 inches.</p><button class="btn btn-wide" type="button" data-camera>Open the camera</button>`
        : apple
          ? "<p>This browser can't open the camera view. Open pantrypalvei.netlify.app in Safari and try again there.</p>"
          : `<p>Scan this with your phone. The store opens there, and one tap puts a liner on your shelf at its real size.</p><img src="assets/ar/qr.svg" width="220" height="220" alt="A code to scan that opens pantrypalvei.netlify.app on your phone"><p class="fine">For iPhone, iPad and most Android phones. No app needed.</p>`}`;
    document.body.append(box);
    box.addEventListener("click", (e) => {
      if (e.target.closest("[data-camera]")) camera();
      if (e.target === box || e.target.closest("button")) box.close();
    });
    box.addEventListener("close", () => box.remove());
    box.showModal();
  }

  buttons.forEach((button) => {
    button.hidden = false;
    button.addEventListener("pointerdown", (e) => e.stopPropagation()); // the picture under it can be dragged
    button.addEventListener("click", () => (quickLook || android ? camera() : ask()));
  });

  /* Called by site.js when somebody arrives through the code */
  PP.seeIt = function () {
    ask();
    return document.getElementById("kit");
  };
})();
