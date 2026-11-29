const addressForm = document.getElementById("addressForm");
const addressInput = document.getElementById("address");
const statusText = document.getElementById("statusText");
const statusDot = document.getElementById("statusDot");
const errorBox = document.getElementById("error");
const notice = document.getElementById("notice");

function setStatus(connected) {
  statusDot.className = `dot ${connected ? "online" : "offline"}`;
  statusText.textContent = connected ? "Tor është lidhur" : "Tor nuk është lidhur";
}

function showError(message) {
  errorBox.textContent = message;
  errorBox.style.display = "block";
  setTimeout(() => { errorBox.style.display = "none"; }, 7000);
}

addressForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  errorBox.style.display = "none";
  try {
    const result = await window.darkBrowse.navigate(addressInput.value);
    addressInput.value = result.url;
    notice.style.display = "none";
  } catch (error) {
    showError(error.message || "Nuk mund të hapet faqja.");
  }
});

document.getElementById("back").addEventListener("click", () => window.darkBrowse.action("back"));
document.getElementById("forward").addEventListener("click", () => window.darkBrowse.action("forward"));
document.getElementById("reload").addEventListener("click", () => window.darkBrowse.action("reload"));

window.darkBrowse.onTorStatus(({ connected }) => setStatus(connected));
window.darkBrowse.onStartupError((message) => {
  setStatus(false);
  showError(message);
});
window.darkBrowse.getState().then(({ connected }) => setStatus(connected));
