// Runs in every example frame: follows the page's light or dark look and tells the page how tall the frame is.
// Also runs simple tabs: buttons with data-show="id" inside [data-tabs].
{
  const set = (t) => (document.documentElement.dataset.theme = t === "dark" ? "dark" : "light");
  set(new URLSearchParams(location.search).get("theme"));
  addEventListener("message", (e) => {
    if (e.source !== parent || !e.data?.theme) return;
    set(e.data.theme);
    dispatchEvent(new Event("themechange"));
  });
  const start = () => {
    const tell = () => parent.postMessage({ example: document.title, height: Math.ceil(document.body.getBoundingClientRect().height) }, "*");
    new ResizeObserver(tell).observe(document.body);
    for (const bar of document.querySelectorAll("[data-tabs]")) {
      const buttons = [...bar.querySelectorAll("[data-show]")];
      const show = (b) => {
        for (const x of buttons) {
          x.setAttribute("aria-pressed", String(x === b));
          document.getElementById(x.dataset.show).hidden = x !== b;
        }
      };
      for (const b of buttons) b.addEventListener("click", () => show(b));
      show(buttons[0]);
    }
  };
  if (document.readyState === "loading") addEventListener("DOMContentLoaded", start);
  else start();
}
