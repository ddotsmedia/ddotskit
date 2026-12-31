import { hasLegal, isShowing, type Notice, type Site } from "@ddotskit/site";
import { shortest } from "./account.ts";
import { arranged, local, mostFeatured, type Details, type Problems, type ToolSettings } from "./forms.ts";
import { html, type Html } from "./html.ts";
import type { Version } from "./store.ts";
import { company as usualCompany, nameOf, studios, tools } from "./tools.ts";

export interface Message {
  tone: "good" | "bad";
  text: string;
}
/** What the public website answers when the panel asks it for its settings. */
export type Reach = { state: "same" } | { state: "other"; revision: number } | { state: "silent" };

const when = (at: string | number) => new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Dubai" }).format(new Date(at));
const wordmark = html`<span class="wordmark"><i></i><i></i><i></i>ddotskit</span>`;

function document(title: string, body: Html): string {
  return html`<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${title} | DdotsKit admin</title>
<link rel="icon" href="/assets/icon.svg">
<link rel="stylesheet" href="/assets/tokens.css">
<link rel="stylesheet" href="/assets/admin.css">
<script src="/assets/admin.js" type="module"></script>
</head>
<body>${body}</body>
</html>`.code;
}
const say = (message: Message | undefined) => html`<div class="messages" role="status">${message && html`<p class="message" data-tone="${message.tone}">${message.text}</p>`}</div>`;

const links = [["/", "Overview"], ["/tools", "Tools"], ["/announcement", "Announcement"], ["/details", "Contact and terms"], ["/history", "History"], ["/password", "Password"]] as const;
function page(path: string, title: string, website: string, message: Message | undefined, content: Html): string {
  return document(
    title,
    html`<a class="skip" href="#content">Skip to content</a>
<div class="frame">
<header class="side">
  <a class="home" href="/" aria-label="DdotsKit admin, overview">${wordmark}</a>
  <nav aria-label="Main">${links.map(([href, label]) => html`<a href="${href}"${href === path && html` aria-current="page"`}>${label}</a>`)}</nav>
  <div class="side-end">
    <a href="${website}" target="_blank" rel="noopener">Open the website</a>
    <form method="post" action="/sign-out"><button class="plain">Sign out</button></form>
  </div>
</header>
<main id="content" tabindex="-1">
  <h1>${title}</h1>
  ${say(message)}
  ${content}
</main>
</div>`,
  );
}

const problem = (problems: Problems, name: string) => problems[name] && html`<p class="problem" id="${name}-problem">${problems[name]}</p>`;
const described = (problems: Problems, name: string, hint?: string) => {
  const ids = [hint && `${name}-hint`, problems[name] && `${name}-problem`].filter(Boolean).join(" ");
  return html`${ids && html` aria-describedby="${ids}"`}${problems[name] && html` aria-invalid="true"`}`;
};
interface Field {
  name: string;
  label: string;
  value?: string;
  hint?: string;
  type?: string;
  rows?: number;
  extra?: Html;
}
function field(problems: Problems, { name, label, value = "", hint, type = "text", rows, extra }: Field): Html {
  const arabic = name.endsWith("-ar") && html` dir="rtl" lang="ar"`;
  return html`<div class="field">
    <label for="${name}">${label}</label>
    ${hint && html`<p class="hint" id="${name}-hint">${hint}</p>`}
    ${rows ? html`<textarea id="${name}" name="${name}" rows="${rows}"${arabic}${described(problems, name, hint)}>
${value}</textarea>` : html`<input id="${name}" name="${name}" type="${type}" value="${value}"${arabic}${extra}${described(problems, name, hint)}>`}
    ${problem(problems, name)}
  </div>`;
}
const pair = (problems: Problems, name: string, label: string, value: { en: string; ar: string }, rows: number) =>
  html`<div class="pair">${field(problems, { name: `${name}-en`, label: `${label} in English`, value: value.en, rows })}${field(problems, { name: `${name}-ar`, label: `${label} in Arabic`, value: value.ar, rows })}</div>`;
const revision = (value: number) => html`<input type="hidden" name="revision" value="${value}">`;
const bar = (label: string, more?: Html) => html`<div class="bar"><button class="primary">${label}</button>${more}<span class="unsaved" role="status"></span></div>`;

function gate(title: string, message: Message | undefined, content: Html): string {
  return document(title, html`<main class="gate" id="content"><div>${wordmark}<h1>${title}</h1>${say(message)}${content}</div></main>`);
}
const newPassword = (problems: Problems) => html`${field(problems, { name: "password", label: "New password", type: "password", hint: `At least ${shortest} characters.`, extra: html` autocomplete="new-password" required` })}
${field(problems, { name: "again", label: "The same password again", type: "password", extra: html` autocomplete="new-password" required` })}`;

export const setupPage = (codeFile: string, problems: Problems = {}) =>
  gate("Set up the admin panel", undefined, html`<p>Only somebody with access to this computer can do this. Open the file below and copy the code from it.</p>
<p><code>${codeFile}</code></p>
<form method="post" action="/setup">
${field(problems, { name: "code", label: "Setup code", extra: html` autocomplete="off" spellcheck="false" required` })}
${newPassword(problems)}
<button class="primary">Set the password</button>
</form>`);

export const signInPage = (message?: Message) =>
  gate("Sign in", message, html`<form method="post" action="/sign-in">
<input type="text" name="username" value="owner" autocomplete="username" hidden>
${field({}, { name: "password", label: "Password", type: "password", extra: html` autocomplete="current-password" required autofocus` })}
<button class="primary">Sign in</button>
</form>`);

export function overviewPage(site: Site, versions: Version[], website: string, reach: Reach, message: Message | undefined, now = Date.now()): string {
  const on = tools.length - site.off.filter((slug) => tools.some((tool) => tool.slug === slug)).length;
  const { notice } = site;
  const showing = notice && isShowing(notice, now);
  return page("/", "Overview", website, message, html`
<section class="reach" data-state="${reach.state}">
  <i aria-hidden="true"></i>
  <div>
    <h2>${reach.state === "same" ? "The website shows your latest settings" : reach.state === "other" ? "The website shows other settings" : "The website does not answer"}</h2>
    <p>${reach.state === "same" ? html`Version ${site.revision} is live at <a href="${website}">${website}</a>.` : reach.state === "other" ? `It has version ${reach.revision}, and the latest is version ${site.revision}. Check that the website reads the file which this panel publishes.` : html`Nothing answered at <a href="${website}">${website}</a>. Your settings are saved, and the website reads them once it runs.`}</p>
  </div>
</section>
<section>
  <h2><a href="/tools">Tools</a></h2>
  <p>${on} of ${tools.length} are on${site.featured.length > 0 && html`, and ${site.featured.length} ${site.featured.length === 1 ? "is" : "are"} featured`}.</p>
  <div class="dots" aria-hidden="true">${studios.map(([studio, label]) => html`<div><small>${label}</small><span>${arranged(site).filter((tool) => tool.studio === studio).map(({ slug }) => html`<i${site.off.includes(slug) && html` data-off`}></i>`)}</span></div>`)}</div>
  ${on < tools.length && html`<p>Switched off: ${tools.filter(({ slug }) => site.off.includes(slug)).map(({ name }) => name).join(", ")}.</p>`}
</section>
<section>
  <h2><a href="/announcement">Announcement</a></h2>
  <p>${!notice ? "None." : showing ? html`On the website now: “${notice.en}”${notice.until && ` It ends on ${when(notice.until)}.`}` : Date.parse(notice.from) > now ? `It starts on ${when(notice.from)}: “${notice.en}”` : `It ended on ${when(notice.until)}.`}</p>
</section>
<section>
  <h2><a href="/details">Contact and terms</a></h2>
  <p>${hasLegal(site) ? html`Published: ${[site.company.email && "email address", site.company.phone && "phone number", site.company.details.en && "company details", site.terms.en && "terms"].filter(Boolean).join(", ")}.` : "Nothing is published yet, so the website has no link to a contact page."}</p>
</section>
<section>
  <h2><a href="/history">Latest changes</a></h2>
  ${versions.length === 0 ? html`<p>None yet.</p>` : html`<ul class="changes">${versions.slice(0, 5).map(({ at, what }) => html`<li><time datetime="${at}">${when(at)}</time> ${what}</li>`)}</ul>`}
</section>
<p class="hint">DdotsKit counts neither visitors nor files, so there are no visitor numbers here. Times are UAE time.</p>`);
}

export function toolsPage(current: Site, { off, featured, order }: ToolSettings, problems: Problems, website: string, message: Message | undefined): string {
  const list = arranged({ ...current, order });
  return page("/tools", "Tools", website, message, html`
<form method="post" action="/tools" data-watch>
${revision(current.revision)}
<section>
  <h2>Featured tools</h2>
  <p class="hint">These come first on the home page, in this order. Choose up to ${mostFeatured}.</p>
  ${problem(problems, "featured")}
  <ol class="rows featured" data-most="${mostFeatured}">${featured.map((slug) => html`<li data-slug="${slug}"><input type="hidden" name="featured" value="${slug}"><span class="name">${nameOf(slug)}</span></li>`)}</ol>
  <p class="none hint">No tool is featured.</p>
</section>
${problem(problems, "tools")}
${studios.map(([studio, label]) => html`<section>
  <h2>${label}</h2>
  <ol class="rows">${list.filter((tool) => tool.studio === studio).map(({ slug, name, arabic, page: address }) => html`<li data-slug="${slug}">
    <input type="hidden" name="order" value="${slug}">
    <label class="switch"><input type="checkbox" role="switch" name="on" value="${slug}"${!off.includes(slug) && html` checked`} aria-label="${name}"><i aria-hidden="true"></i></label>
    <span class="name"><a href="${new URL(address, website).href}" target="_blank" rel="noopener">${name}</a> <span lang="ar" dir="rtl">${arabic}</span></span>
  </li>`)}</ol>
</section>`)}
<p class="hint">A tool that is switched off disappears from the home page, the tool list and search. Its address says that it is switched off. Studios that people downloaded follow the next time they are online.</p>
${bar("Publish")}
</form>`);
}

export function noticePage(current: Site, notice: Notice, problems: Problems, website: string, message: Message | undefined, now = Date.now()): string {
  const live = current.notice;
  return page("/announcement", "Announcement", website, message, html`
<p>One line under the menu of every page. ${!live ? "None is published." : isShowing(live, now) ? "One is on the website now." : Date.parse(live.from) > now ? `One is published and starts on ${when(live.from)}.` : "The last one has ended."}</p>
<form method="post" action="/announcement" data-watch>
${revision(current.revision)}
${pair(problems, "text", "Announcement", notice, 3)}
<div class="previews" aria-hidden="true">${(["en", "ar"] as const).map((language) => html`<p class="preview" data-from="text-${language}" lang="${language}" dir="${language === "ar" ? "rtl" : "ltr"}" data-tone="${notice.tone}"><i></i><span>${notice[language]}</span></p>`)}</div>
<fieldset><legend>Kind</legend>
  <label><input type="radio" name="tone" value="info"${notice.tone === "info" && html` checked`}> News</label>
  <label><input type="radio" name="tone" value="warning"${notice.tone === "warning" && html` checked`}> Warning</label>
</fieldset>
${field(problems, { name: "link", label: "Link (optional)", value: notice.link, hint: "A page of the website, such as /tools/, or an address that starts with https://" })}
<div class="pair">
${field(problems, { name: "from", label: "Show from (optional, UAE time)", type: "datetime-local", value: local(notice.from) })}
${field(problems, { name: "until", label: "Show until (optional, UAE time)", type: "datetime-local", value: local(notice.until) })}
</div>
<div class="bar"><button class="primary" name="shown" value="yes">Publish</button>${live && html`<button name="shown" value="no" formnovalidate>Take it down</button>`}<span class="unsaved" role="status"></span></div>
</form>`);
}

export function detailsPage(current: Site, { company, terms }: Details, problems: Problems, website: string, message: Message | undefined): string {
  return page("/details", "Contact and terms", website, message, html`
<p>What you fill in appears on the page <a href="${new URL("/legal/", website).href}" target="_blank" rel="noopener">Contact and terms</a>. The website links to that page as soon as it has content.</p>
<form method="post" action="/details" data-watch>
${revision(current.revision)}
<section>
<h2>Company</h2>
${field(problems, { name: "name", label: "Company name", value: company.name, hint: `Also at the bottom of every page. Left empty, it is ${usualCompany}.` })}
<div class="pair">
${field(problems, { name: "email", label: "Email address", value: company.email, extra: html` inputmode="email" autocomplete="off"` })}
${field(problems, { name: "phone", label: "Phone number", value: company.phone, extra: html` inputmode="tel" autocomplete="off" dir="ltr"` })}
</div>
${pair(problems, "details", "Address and company details", company.details, 5)}
</section>
<section>
<h2>Terms of use</h2>
<p class="hint">Have a lawyer approve this text. A line that starts with # becomes a heading, and an empty line starts a new paragraph.</p>
${pair(problems, "terms", "Terms", terms, 18)}
</section>
<p class="hint">The Privacy page is part of the website’s code. It describes what the code does, so it changes only together with the code.</p>
${bar("Publish")}
</form>`);
}

export function historyPage(versions: Version[], website: string, message: Message | undefined): string {
  return page("/history", "History", website, message, html`
<p>The last 50 versions. Going back publishes the older settings as a new version, so nothing is lost.</p>
${versions.length === 0 ? html`<p class="hint">Nothing has been published yet.</p>` : html`<ol class="rows history">${versions.map(({ at, what, site }, index) => html`<li>
  <div><strong>${what}</strong><p class="hint">Version ${site.revision}, <time datetime="${at}">${when(at)}</time></p></div>
  ${index === 0 ? html`<span class="now">Published now</span>` : html`<form method="post" action="/history"><input type="hidden" name="current" value="${versions[0]!.site.revision}"><button name="revision" value="${site.revision}" aria-label="Go back to version ${site.revision}">Go back to this</button></form>`}
</li>`)}</ol>`}`);
}

export const passwordPage = (problems: Problems, website: string, message: Message | undefined) =>
  page("/password", "Password", website, message, html`
<p>Changing the password signs you out everywhere, here too.</p>
<form method="post" action="/password">
<input type="text" name="username" value="owner" autocomplete="username" hidden>
${field(problems, { name: "current", label: "Current password", type: "password", extra: html` autocomplete="current-password" required` })}
${newPassword(problems)}
<div class="bar"><button class="primary">Change the password</button></div>
</form>`);
