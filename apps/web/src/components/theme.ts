export const themes = ["system", "light", "dark"] as const;
export type Theme = (typeof themes)[number];

const key = "theme";

/** Runs before the page is drawn, so a dark page never flashes white. */
export const themeScript = `(()=>{let t;try{t=localStorage.getItem("${key}")}catch{}const m=matchMedia("(prefers-color-scheme: dark)"),d=document.documentElement,a=()=>{const s=d.dataset.choice;d.dataset.theme=s==="light"||s==="dark"?s:m.matches?"dark":"light"};if(t)d.dataset.choice=t;a();m.addEventListener("change",a);addEventListener("themechange",a)})()`;

export function readTheme(): Theme {
  return themes.find((theme) => theme === document.documentElement.dataset.choice) ?? "system";
}

export function setTheme(theme: Theme): void {
  document.documentElement.dataset.choice = theme;
  dispatchEvent(new Event("themechange"));
  try {
    if (theme === "system") localStorage.removeItem(key);
    else localStorage.setItem(key, theme);
  } catch {
    // The choice still applies until the page is closed.
  }
}

export function subscribeToTheme(listener: () => void): () => void {
  addEventListener("themechange", listener);
  return () => removeEventListener("themechange", listener);
}
