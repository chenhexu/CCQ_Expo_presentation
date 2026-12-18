const steps = [
  document.querySelector("#coffee-amount"),
  document.querySelector("#coffee-message"),
  document.querySelector("#coffee-card"),
  document.querySelector("#coffee-receipt"),
];
const progress = document.querySelectorAll(".cafe-progress li");
const alias = document.querySelector("#supporter-alias");
const note = document.querySelector("#supporter-note");
const cardForm = document.querySelector("#coffee-card-form");
const cardNumber = document.querySelector("#demo-card-number");
const expiry = document.querySelector("#demo-card-expiry");
const code = document.querySelector("#demo-card-code");
const error = document.querySelector("#coffee-error");
const receiptNote = document.querySelector("#coffee-receipt-note");
const logTitle = document.querySelector("#coffee-log-title");
const donations = document.querySelectorAll("[data-coffee-donation]");
const dollars = new Intl.NumberFormat("fr-CA", { style: "currency", currency: "CAD" });

function showStep(index) {
  steps.forEach((step, position) => {
    step.hidden = index !== position;
    if (index === position) progress[position].setAttribute("aria-current", "step");
    else progress[position].removeAttribute("aria-current");
  });
  const reveal = steps[index].id === "coffee-receipt";
  logTitle.textContent = reveal ? "Messages et dons fictifs" : "Livre d’or";
  donations.forEach((donation) => { donation.hidden = !reveal; });
  steps[index].querySelector("h2").focus();
}

function formatDigits(input, groups, separator) {
  input.addEventListener("input", () => {
    const digits = input.value.replace(/\D/g, "");
    const parts = [];
    let start = 0;
    for (const length of groups) {
      const part = digits.slice(start, start + length);
      if (part) parts.push(part);
      start += length;
    }
    input.value = parts.join(separator);
  });
}

function selectedCount() {
  return Number(document.querySelector('input[name="coffee-count"]:checked').value);
}

function clearCard() {
  cardForm.reset();
  error.hidden = true;
}

formatDigits(cardNumber, [4, 4, 4], " ");
formatDigits(expiry, [2, 2], "/");
formatDigits(code, [3], "");

const continueButton = document.querySelector("#to-message");
continueButton.addEventListener("click", () => showStep(1));
continueButton.disabled = false;

document.querySelector("#to-card").addEventListener("click", () => {
  document.querySelector("#coffee-total").textContent = dollars.format(selectedCount() * 3);
  showStep(2);
});

document.querySelectorAll("[data-coffee-step]").forEach((button) => {
  button.addEventListener("click", () => {
    clearCard();
    showStep(Number(button.dataset.coffeeStep));
  });
});

cardForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const validFormat = /^\d{4} \d{4} \d{4}$/.test(cardNumber.value)
    && /^(0[1-9]|1[0-2])\/\d{2}$/.test(expiry.value)
    && /^\d{3}$/.test(code.value);
  clearCard();

  if (!validFormat) {
    error.hidden = false;
    cardNumber.focus();
    return;
  }

  const count = selectedCount();
  const item = count === 1 ? "café fictif" : "cafés fictifs";
  const supporter = alias.value.trim() || "Visiteur anonyme";
  const message = note.value.trim();
  document.querySelector("#coffee-receipt-summary").textContent =
    `${supporter} · ${count} ${item} · ${dollars.format(count * 3)}`;
  receiptNote.textContent = message ? `« ${message} »` : "";
  receiptNote.hidden = !message;
  alias.value = "";
  note.value = "";
  showStep(3);
});

document.querySelector("#coffee-restart").addEventListener("click", () => {
  document.querySelector('input[name="coffee-count"][value="1"]').checked = true;
  document.querySelector("#coffee-receipt-summary").textContent = "";
  receiptNote.textContent = "";
  receiptNote.hidden = true;
  showStep(0);
});

window.addEventListener("pagehide", clearCard);
