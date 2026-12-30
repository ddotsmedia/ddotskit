const state = { screen: "home", lang: "en", theme: "light", ...Object.fromEntries(new URLSearchParams(location.hash.slice(1))) };
const frames = [...document.querySelectorAll(".frame")];

function fit() {
  for (const frame of frames) {
    const width = Number(frame.dataset.width);
    const holder = frame.parentElement;
    const scale = Math.min(1, holder.clientWidth / width);
    frame.style.width = `${width}px`;
    frame.style.transform = `scale(${scale})`;
    holder.style.height = `${frame.offsetHeight * scale}px`;
  }
}
function draw() {
  for (const frame of frames) {
    frame.innerHTML = renderScreen(state.screen, state.lang);
    frame.dataset.theme = state.theme;
    frame.lang = state.lang;
    // The viewer always lays frames out from the left, so only the screen inside follows the language.
    frame.firstElementChild.dir = state.lang === "ar" ? "rtl" : "ltr";
    for (const control of frame.querySelectorAll("a, button, input, select")) control.tabIndex = -1;
  }
  for (const group of document.querySelectorAll("[data-control]"))
    for (const button of group.children) button.setAttribute("aria-pressed", String(state[group.dataset.control] === button.value));
  fit();
}
document.querySelector(".viewer-controls").addEventListener("click", ({ target }) => {
  const button = target.closest("button");
  if (!button) return;
  state[button.parentElement.dataset.control] = button.value;
  draw();
});
for (const frame of frames) frame.addEventListener("click", (event) => event.preventDefault());
addEventListener("resize", fit);
draw();
document.fonts.ready.then(fit);
