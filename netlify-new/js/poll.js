/* The one-question poll under "What wasted food costs you"
   Every answer gets a reply that shows what PantryPal does about it.
   When Netlify Forms is on (js/contact.js explains how), the first answer from each browser also goes to PantryPal's
   Netlify account, under the form named "poll". Everywhere else nothing is sent. */

(function () {
  "use strict";

  const form = document.querySelector("[data-poll]");
  if (!form) return;

  const KEY = "pantrypal.store.poll";
  const SAYS = {
    forget: `That's the easiest one to fix. The app lists everything on your shelves, right to the back. <a href="#app">See the app</a>`,
    date: `The light turns amber while there's still time, and the app suggests a meal that uses it. <a href="#light">See how long food keeps</a>`,
    twice: `Check the app at the store. It shows what's at home and how much of it is left. <a href="#app">See the app</a>`,
    much: `The grocery list only adds what's running low, so you buy what you need. <a href="#app">See the grocery list</a>`
  };
  const sends = !form.hasAttribute("data-netlify") && location.protocol.startsWith("http");
  const reply = form.querySelector("[data-poll-say]"), thanks = form.querySelector("[data-poll-thanks]");
  let waiting = 0;

  form.hidden = false;

  const saved = (value) => {
    try {
      if (value === undefined) return localStorage.getItem(KEY);
      localStorage.setItem(KEY, value);
    } catch (e) {
      /* Storage is blocked: the answer still shows, it just isn't remembered */
    }
    return null;
  };

  async function send() {
    try {
      const got = await fetch("/", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(new FormData(form)).toString() });
      if (!got.ok) return;
      saved(form.elements.answer.value);
      thanks.hidden = false;
    } catch (e) {
      /* Offline: the visitor still has their reply */
    }
  }

  form.addEventListener("change", () => {
    reply.innerHTML = SAYS[form.elements.answer.value];
    if (!sends || saved()) return;
    clearTimeout(waiting);
    waiting = setTimeout(send, 1200); // time to change your mind
  });
  form.addEventListener("submit", (e) => e.preventDefault());
})();
