/* Contact form: checks the fields, then opens the visitor's own email app with the message filled in */

(function () {
  "use strict";

  const PP = window.PantryPal;
  const form = document.querySelector("[data-contact]");
  if (!form) return;

  const done = document.querySelector("[data-done]");
  const orderField = form.querySelector("[data-order-field]");
  const { topic, who, order, message } = form.elements;
  let text = "";

  /* The order number only matters for some topics */
  const askOrder = () => (orderField.hidden = !/order|return/i.test(topic.value));
  topic.addEventListener("change", askOrder);
  askOrder();

  function check(field, problem) {
    const box = document.getElementById(`${field.name}-error`);
    const bad = !field.value.trim();
    box.textContent = bad ? problem : "";
    box.hidden = !bad;
    if (bad) field.setAttribute("aria-invalid", "true");
    else field.removeAttribute("aria-invalid");
    return !bad;
  }
  const checkAll = () => [check(who, "Enter your name so we know who's writing."), check(message, "Write a message first.")];
  form.addEventListener("input", (e) => e.target.getAttribute("aria-invalid") && checkAll());

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const [nameOk, messageOk] = checkAll();
    if (!nameOk) return who.focus();
    if (!messageOk) return message.focus();

    const number = !orderField.hidden && order.value.trim();
    const subject = topic.value + (number ? `, order ${number}` : "");
    text = `${message.value.trim()}\n\n${who.value.trim()}`;
    done.hidden = false;
    done.focus();
    location.href = `mailto:${PP.settings.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text)}`;
  });

  const copy = done.querySelector("[data-copy]");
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
