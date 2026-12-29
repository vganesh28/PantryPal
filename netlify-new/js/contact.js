/* Contact form
   When Netlify Forms is on, Netlify takes the data-netlify mark off the form as it publishes the page. Then messages go
   straight to PantryPal's Netlify account. Everywhere else the form opens the visitor's own email app with the message filled in. */

(function () {
  "use strict";

  const PP = window.PantryPal;
  const form = document.querySelector("[data-contact]");
  if (!form) return;

  const sends = !form.hasAttribute("data-netlify") && location.protocol.startsWith("http");
  const done = document.querySelector("[data-done]");
  const said = done.querySelector("[data-done-say]");
  const copy = done.querySelector("[data-copy]");
  const button = form.querySelector("[data-contact-button]");
  const orderField = form.querySelector("[data-order-field]");
  const field = (name) => form.elements.namedItem(name);
  const topic = field("topic"), who = field("name"), email = field("email"), order = field("order"), message = field("message");
  let text = "";

  if (sends) {
    document.querySelector("[data-contact-lead]").textContent = "Write to us here. We'll reply to the email address you give us.";
    document.querySelector("[data-contact-how]").textContent = "What you send with the contact form, and your answer to the poll, reach us through Netlify, the company that hosts this site. Netlify may also note the network address they came from.";
    button.textContent = "Send message";
    form.querySelector("[data-email-field]").hidden = false;
    email.required = true;
  }

  /* The order number only matters for some topics */
  const askOrder = () => (orderField.hidden = !/order|return/i.test(topic.value));
  topic.addEventListener("change", askOrder);
  askOrder();

  const CHECKS = [
    [who, (v) => (v ? "" : "Enter your name so we know who's writing.")],
    [email, (v) => (!sends ? "" : !v ? "Enter your email address so we can reply." : /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) ? "" : "Enter an email address like name@example.com.")],
    [message, (v) => (v ? "" : "Write a message first.")]
  ];
  function check([el, problem]) {
    const box = document.getElementById(`${el.id}-error`), say = problem(el.value.trim());
    box.textContent = say;
    box.hidden = !say;
    if (say) el.setAttribute("aria-invalid", "true");
    else el.removeAttribute("aria-invalid");
    return !say;
  }
  form.addEventListener("input", (e) => {
    const same = CHECKS.find(([el]) => el === e.target);
    if (same && e.target.getAttribute("aria-invalid")) check(same);
  });

  function show(html, canCopy) {
    said.innerHTML = html;
    copy.hidden = !canCopy;
    done.hidden = false;
    done.focus();
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const wrong = CHECKS.filter((c) => !check(c));
    if (wrong.length) return wrong[0][0].focus();

    const number = !orderField.hidden && order.value.trim();
    const subject = topic.value + (number ? `, order ${number}` : "");
    text = `${message.value.trim()}\n\n${who.value.trim()}`;
    const mail = `mailto:${PP.settings.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text)}`;

    if (!sends) {
      done.hidden = false;
      done.focus();
      location.href = mail;
      return;
    }
    button.disabled = true;
    button.textContent = "Sending";
    try {
      const reply = await fetch("/", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(new FormData(form)).toString() });
      if (!reply.ok) throw new Error(reply.status);
      const to = document.createElement("i");
      to.textContent = email.value.trim();
      show(`<b>Thanks. We have your message.</b> We'll reply to ${to.innerHTML}.`, false);
      form.reset();
      askOrder();
    } catch (err) {
      show(`<b>That didn't go through.</b> <a href="${mail}">Send it from your email app</a> instead, or copy it and send it to ${PP.settings.email}.`, true);
    }
    button.disabled = false;
    button.textContent = "Send message";
  });

  copy.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(text);
      copy.textContent = "Copied";
    } catch (e) {
      message.focus();
      message.select();
      copy.textContent = "Press Ctrl+C or Command+C to copy";
    }
    setTimeout(() => (copy.textContent = "Copy the message"), 2500);
  });
})();
