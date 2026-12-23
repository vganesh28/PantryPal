/* Things every page needs: the phone menu, prices, reviews and store policies */

(function () {
  "use strict";

  const PP = window.PantryPal;

  /* Phone menu */
  const menu = document.querySelector(".menu-btn");
  const nav = document.getElementById("nav");
  if (menu && nav) {
    const toggle = (show) => {
      nav.classList.toggle("is-open", show);
      menu.setAttribute("aria-expanded", String(show));
      menu.setAttribute("aria-label", show ? "Close menu" : "Open menu");
    };
    menu.addEventListener("click", () => toggle(menu.getAttribute("aria-expanded") !== "true"));
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && nav.classList.contains("is-open")) {
        toggle(false);
        menu.focus();
      }
    });
    document.addEventListener("click", (e) => {
      if (!e.target.closest(".header")) toggle(false);
    });
    nav.addEventListener("click", () => toggle(false));
  }

  /* Prices in the page always come from store-data.js */
  document.querySelectorAll("[data-price]").forEach((el) => {
    const p = PP.product(el.dataset.price);
    if (p) el.textContent = PP.money(p.price);
  });

  /* Reviews stay hidden until there are real ones in store-data.js */
  const reviews = document.querySelector("[data-reviews]");
  if (reviews && PP.reviews.length) {
    const list = reviews.querySelector("[data-review-list]");
    PP.reviews.forEach((r) => {
      const item = document.createElement("li");
      const quote = document.createElement("blockquote");
      const who = document.createElement("p");
      quote.textContent = r.text;
      who.textContent = [r.name, r.kit].filter(Boolean).join(", ");
      if (r.stars) {
        const stars = document.createElement("p");
        stars.className = "review-stars";
        stars.textContent = "★".repeat(r.stars) + "☆".repeat(5 - r.stars);
        stars.setAttribute("aria-label", `${r.stars} out of 5 stars`);
        item.append(stars);
      }
      item.append(quote, who);
      list.append(item);
    });
    reviews.hidden = false;
  }

  /* Return window and warranty appear once they are set in store-data.js */
  const { returnWindowDays, warrantyYears } = PP.settings;
  document.querySelectorAll("[data-return-window]").forEach((el) => {
    if (!returnWindowDays) return;
    el.textContent = `You have ${returnWindowDays} days from delivery to start a return.`;
    el.hidden = false;
  });
  document.querySelectorAll("[data-warranty]").forEach((el) => {
    if (!warrantyYears) return;
    el.textContent = `Every kit has a ${warrantyYears}-year warranty against defects.`;
    el.hidden = false;
  });
  document.querySelectorAll("[data-if-warranty]").forEach((el) => {
    el.hidden = !warrantyYears;
  });
})();
