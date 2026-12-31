/* global document, Element, Event */
// Moves rows, features tools and shows the preview. The server checks everything again.

const button = (text, label, onClick) => {
  const element = document.createElement("button");
  Object.assign(element, { type: "button", textContent: text, className: "small", onclick: onClick });
  element.setAttribute("aria-label", label);
  return element;
};
const changed = (element) => element.closest("form").dispatchEvent(new Event("input"));
const nameOf = (row) => (row.querySelector(".name a") ?? row.querySelector(".name")).textContent.trim();

function addMoves(row) {
  const name = nameOf(row);
  const move = (step) => (event) => {
    const other = step < 0 ? row.previousElementSibling : row.nextElementSibling;
    if (!other) return;
    if (step < 0) other.before(row);
    else other.after(row);
    event.currentTarget.focus();
    changed(row);
  };
  row.append(button("↑", `Move ${name} up`, move(-1)), button("↓", `Move ${name} down`, move(1)));
}

const featured = document.querySelector(".featured");
if (featured) {
  const most = Number(featured.dataset.most);
  const find = (slug) => featured.querySelector(`[data-slug="${slug}"]`);
  const rows = [...document.querySelectorAll(".rows:not(.featured) > li")];
  const buttons = new Map();
  const refresh = () => {
    for (const [slug, own] of buttons) {
      const chosen = Boolean(find(slug));
      own.setAttribute("aria-pressed", String(chosen));
      own.disabled = !chosen && (featured.children.length >= most || !own.closest("li").querySelector('[name="on"]').checked);
    }
  };
  const addRemove = (row) => {
    addMoves(row);
    row.append(button("Remove", `Remove ${nameOf(row)} from the featured tools`, () => {
      const own = buttons.get(row.dataset.slug);
      row.remove();
      refresh();
      own.focus();
      changed(own);
    }));
  };
  for (const row of rows) {
    const { slug } = row.dataset;
    const own = button("Feature", `Feature ${nameOf(row)}`, () => {
      const existing = find(slug);
      if (existing) existing.remove();
      else {
        const line = document.createElement("li");
        line.dataset.slug = slug;
        const value = Object.assign(document.createElement("input"), { type: "hidden", name: "featured", value: slug });
        const name = Object.assign(document.createElement("span"), { className: "name", textContent: nameOf(row) });
        line.append(value, name);
        featured.append(line);
        addRemove(line);
      }
      refresh();
      changed(row);
    });
    buttons.set(slug, own);
    row.append(own);
    addMoves(row);
    row.querySelector('[name="on"]').addEventListener("change", ({ target }) => {
      if (!target.checked) find(slug)?.remove();
      refresh();
    });
  }
  for (const row of [...featured.children]) addRemove(row);
  refresh();
}

for (const form of document.querySelectorAll("form[data-watch]")) {
  const status = form.querySelector(".unsaved");
  form.addEventListener("input", () => {
    status.textContent = "Not published yet";
    for (const preview of form.querySelectorAll(".preview")) {
      preview.querySelector("span").textContent = form.elements[preview.dataset.from].value;
      preview.dataset.tone = form.elements.tone.value;
    }
  });
}

const wrong = document.querySelector('[aria-invalid="true"], .problem');
if (wrong instanceof Element) (wrong.matches("input, textarea") ? wrong : wrong.closest("section"))?.scrollIntoView({ block: "center" });
