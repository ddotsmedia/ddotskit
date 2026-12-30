// Demonstration A: each photograph gets one dot per width it is large enough for.
const packRows = [[480, 20], [960, 16], [1600, 10]];
const ltr = (text) => `<bdi dir="ltr">${text}</bdi>`;
const dots = (count, status) => Array.from({ length: count }, (_, at) => `<i data-status="${status(at)}"></i>`).join("");
const wordmark = `<a class="wordmark" href="#" dir="ltr"><i></i><i></i><i></i>ddotskit</a>`;

// An original drawing stands in for a customer's photograph.
const chair = (tone) => `<svg viewBox="0 0 480 320" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="480" height="320" fill="${tone.wall}"/><rect y="236" width="480" height="84" fill="${tone.floor}"/><circle cx="372" cy="86" r="40" fill="${tone.sun}"/><ellipse cx="236" cy="284" rx="112" ry="10" fill="${tone.shade}"/><g fill="none" stroke="${tone.leg}" stroke-width="9" stroke-linecap="round"><path d="M176 206 154 282M292 206l24 76M196 206l-6 70M274 206l8 70"/></g><path d="M166 92c0-24 20-38 70-38s70 14 70 38v78H166z" fill="${tone.back}"/><path d="M150 166h172c12 0 18 8 18 20s-6 24-18 24H150c-12 0-18-12-18-24s6-20 18-20z" fill="${tone.seat}"/><path d="M206 60v108M236 56v112M266 60v108" stroke="${tone.seat}" stroke-width="3"/></svg>`;
const photoTones = { wall: "#e9dcc9", floor: "#c9ab88", sun: "#f3c56b", shade: "#a98a68", leg: "#5a3b28", back: "#c8553d", seat: "#a63f2b" };

const header = (t) => `<header class="top">${wordmark}<label class="search"><span>${t.search}</span><kbd dir="ltr">Ctrl K</kbd></label><nav>${t.nav.map((item) => `<a href="#">${item}</a>`).join("")}<a href="#" class="lang">${t.other}</a></nav><button class="menu">${t.menu}</button></header>`;

function home(t) {
  const marks = [
    `<span class="mark mark-pack">${[1, 2, 3].map((size) => `<i data-size="${size}"></i>`.repeat(5 - size)).join("")}</span>`,
    `<span class="mark mark-compare"><b><i></i><i></i><i></i><i class="gap"></i></b><b><i></i><i class="off"></i><i class="gap"></i><i></i></b></span>`,
    `<span class="mark mark-pdf" dir="ltr"><b>B1</b><b>A1</b><b class="turned">A2</b></span>`,
  ];
  return `<div class="screen home">
  <div class="hero">${header(t)}
    <div class="hero-body">
      <div class="hero-copy"><h1>${t.headline.map((line) => `<span>${line}</span>`).join(" ")}</h1><p>${t.intro}</p><div class="hero-actions"><button class="primary">${t.choose}</button><span>${t.drop}</span></div></div>
      <figure class="fanout" aria-hidden="true">${packRows.map(([, count], row) => `<div data-size="${row + 1}"><small>${ltr(t.artRows[row])}</small><span>${"<i></i>".repeat(count)}</span></div>`).join("")}<figcaption>${t.artLabel}</figcaption></figure>
    </div>
  </div>
  <section class="recipes"><h2>${t.recipesTitle}</h2><div>${t.recipes.map(([name, text], at) => `<a href="#">${marks[at]}<h3>${name}</h3><p>${text}</p></a>`).join("")}</div></section>
  <section class="studios"><h2>${t.studiosTitle}</h2><dl>${t.studios.map(([name, tools]) => `<div><dt>${name}</dt>${tools.map((tool) => `<dd><a href="#">${tool}</a></dd>`).join("")}</div>`).join("")}</dl></section>
  <section class="proof"><h2>${t.proofTitle}</h2><div><p>${t.proof}</p><a href="#">${t.proofLink}</a></div></section>
</div>`;
}

function workspace(t) {
  const files = ["chair-front.jpg", "chair-side.jpg", "chair-side.jpg", "lamp.jpg", "oak-table.jpg", "shelf-01.jpg", "shelf-02.jpg"];
  const status = (at) => (at < 12 ? "checked" : at === 12 ? "running" : "waiting");
  return `<div class="screen work">
  ${header(t)}
  <div class="title-row"><h1>${t.pack}</h1><p class="local"><i></i>${t.local}</p><span class="tools"><button>${t.undo}</button><button>${t.reset}</button></span></div>
  <div class="bench">
    <aside class="files"><h2>${t.sources}</h2><ul>${files.map((file, at) => `<li${at === 0 ? ' class="on"' : ""}>${ltr(file)}</li>`).join("")}</ul><button>${t.add}</button></aside>
    <div class="view">
      <div class="matrix"><p class="count">${t.progress}</p>${packRows.map(([width, count]) => `<div><small>${ltr(`${width} px`)}</small><span class="dots">${dots(count, status)}</span></div>`).join("")}<p class="key">${["checked", "running", "waiting"].map((name, at) => `<span class="dots"><i data-status="${name}"></i></span>${t.key[at]}`).join("")}</p></div>
      <figure class="compare" aria-label="${t.preview}"><div>${chair(photoTones)}<b class="start">${t.before}</b><b class="end">${t.after}</b><span class="handle"></span></div></figure>
    </div>
    <aside class="settings"><h2>${t.settings}</h2>
      <fieldset><legend>${t.widths}</legend><div class="chips"><span>480</span><span>960</span><span>1600</span><button aria-label="${t.add}">+</button></div><p class="tick"><i></i>${t.enlarge}</p></fieldset>
      <fieldset><legend>${t.format}</legend><div class="segments"><span class="on">WebP</span><span>JPEG</span><span>PNG</span></div></fieldset>
      <fieldset><legend>${t.quality}<output>82</output></legend><div class="slider"><i></i></div></fieldset>
      <fieldset><legend>${t.names}</legend><p class="field">${ltr("{base}-{width}")}</p><p class="hint">${ltr(t.namesHint)}</p></fieldset>
      <button>${t.save}</button></aside>
  </div>
  <footer class="actions"><button>${t.cancel}</button><button class="primary">${t.exportNow}</button></footer>
</div>`;
}

function results(t) {
  const lines = [["chair-front-480.webp", "480 × 320", "31 KB"], ["chair-front-960.webp", "960 × 640", "94 KB"], ["chair-front-1600.webp", "1600 × 1067", "212 KB"], ["chair-side-480.webp", "480 × 320", "28 KB"], ["chair-side-2-480.webp", "480 × 320", "30 KB"]];
  return `<div class="screen done">
  ${header(t)}
  <div class="outcome"><div class="matrix" aria-hidden="true">${packRows.map(([, count]) => `<span class="dots">${dots(count, () => "checked")}</span>`).join("")}<span class="dots"><i data-status="failed"></i></span></div>
    <div><h1>${t.done}</h1><p>${t.oneFailed}</p></div>
    <div class="take"><button class="primary">${t.exportZip}</button><small>${t.manifest}</small></div></div>
  <div class="report">
    <section class="receipt"><h2>${t.receipt}</h2><table><thead><tr>${t.columns.map((name) => `<th>${name}</th>`).join("")}</tr></thead><tbody>${lines.map(([file, dimensions, size]) => `<tr><td>${ltr(file)}</td><td>${ltr(dimensions)}</td><td>${ltr(size)}</td><td><span class="dots"><i data-status="checked"></i></span><em>${t.checked}</em></td></tr>`).join("")}</tbody></table><button>${t.more}</button></section>
    <div class="aside">
      <section class="failed"><h2>${t.needs}</h2><p><span class="dots"><i data-status="failed"></i></span><strong>${ltr("shelf-damaged.jpg")}</strong></p><p>${t.failedReason}</p><button>${t.replace}</button><button>${t.skip}</button></section>
      <section class="next"><h2>${t.next}</h2>${t.nextTools.map((tool) => `<a href="#">${tool}</a>`).join("")}</section>
      <section class="again"><p>${t.savedAs}</p><button>${t.again}</button></section>
    </div>
  </div>
  <footer class="actions"><button class="primary">${t.exportZip}</button></footer>
</div>`;
}

const renderScreen = (screen, lang) => ({ home, workspace, results })[screen](copy[lang]);
