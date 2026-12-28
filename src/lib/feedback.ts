/** What the page says back after a click: the toast at the bottom, and copying to the clipboard. Browser only. */

let timer: number | undefined;

/** Shows a short message in the toast region (layouts/Base.astro). */
export function toast(message: string) {
  const el = document.getElementById("toast");
  if (!el) return;
  el.textContent = message;
  el.classList.add("is-visible");
  clearTimeout(timer);
  timer = window.setTimeout(() => el.classList.remove("is-visible"), 2200);
}

async function toClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Fallback for non-secure contexts
    const focused = document.activeElement;
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.cssText = "position:fixed;opacity:0";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    ta.remove();
    if (focused instanceof HTMLElement) focused.focus({ preventScroll: true });
    return ok;
  }
}

/** Copies the text and says so (or that it didn't work). */
export async function copyText(text: string, message = "Copied") {
  toast((await toClipboard(text)) ? message : "Couldn't copy — select it manually");
}
