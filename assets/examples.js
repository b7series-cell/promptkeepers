// Live examples on tool pages. Each <section class="ex" data-frame="..."> holds one .exbox.
// The frame loads when it is close to the screen and tells us its height with postMessage({example, height}).
// Add data-code="file" for a button that shows that file, and data-code-label="..." to name it.
{
  const theme = () => (document.documentElement.dataset.theme === "dark" ? "dark" : "light");
  const boxes = new Map();

  const button = (label, onClick) => {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = label;
    b.addEventListener("click", () => onClick(b));
    return b;
  };

  const codeButton = (ex) => {
    const label = ex.dataset.codeLabel || "the code";
    let pre;
    const b = button("See " + label, async () => {
      if (!pre) {
        pre = document.createElement("pre");
        pre.className = "excode";
        pre.tabIndex = 0;
        pre.hidden = true;
        ex.append(pre);
        fetch(ex.dataset.code)
          .then((res) => (res.ok ? res.text() : Promise.reject(res.status)))
          .catch(() => "This text could not load. Reload the page and try again.")
          .then((text) => (pre.textContent = text));
      }
      pre.hidden = !pre.hidden;
      b.setAttribute("aria-expanded", String(!pre.hidden));
      b.textContent = (pre.hidden ? "See " : "Hide ") + label;
    });
    b.setAttribute("aria-expanded", "false");
    return b;
  };

  const load = (ex) => {
    const box = ex.querySelector(".exbox");
    const src = new URL(ex.dataset.frame, location.href);
    src.searchParams.set("theme", theme());
    const frame = document.createElement("iframe");
    frame.title = ex.querySelector("h3").textContent + " (live example)";
    frame.src = src;
    box.prepend(frame);
    const whole = button("Show the whole example", (b) => {
      const cut = box.classList.toggle("cut");
      if (cut) delete box.dataset.open;
      else box.dataset.open = "1";
      b.textContent = cut ? "Show the whole example" : "Show less";
    });
    whole.className = "exwhole";
    whole.hidden = true;
    // Mobile view: the same frame, as narrow as a phone. The example then uses its own phone layout.
    const phone = button("Show in mobile view", (b) => {
      const on = box.classList.toggle("phone");
      b.textContent = on ? "Show in computer view" : "Show in mobile view";
      box.scrollIntoView({ block: "nearest" });
    });
    phone.className = "exphone";
    const bar = ex.querySelector(".exbar");
    bar.append(phone);
    if (ex.dataset.code) bar.append(codeButton(ex));
    bar.append(whole);
    boxes.set(frame, { box, whole });
  };

  addEventListener("message", (e) => {
    for (const [frame, { box, whole }] of boxes) {
      if (e.source !== frame.contentWindow || !e.data?.example) continue;
      const { height, error } = e.data;
      const wait = box.querySelector(".exwait");
      if (error && wait) wait.textContent = "This example could not load. Reload the page to try again.";
      if (!(height > 40)) continue;
      wait?.remove();
      box.style.setProperty("--h", height + "px");
      const tall = height > 1100;
      whole.hidden = !tall;
      box.classList.toggle("cut", tall && !box.dataset.open);
    }
  });

  new MutationObserver(() => {
    for (const frame of boxes.keys()) frame.contentWindow?.postMessage({ theme: theme() }, "*");
  }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

  const near = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        near.unobserve(e.target);
        load(e.target);
      }
    },
    { rootMargin: "500px" },
  );
  document.querySelectorAll(".ex").forEach((ex) => near.observe(ex));

  // "More ideas to try": a copy button for each request.
  for (const idea of document.querySelectorAll(".idea")) {
    const b = button("Copy", async () => {
      try {
        await navigator.clipboard.writeText(idea.textContent);
        b.textContent = "Copied";
      } catch (_) {
        getSelection().selectAllChildren(idea);
        b.textContent = "Selected. Now copy it";
      }
      setTimeout(() => (b.textContent = "Copy"), 2500);
    });
    b.setAttribute("aria-label", "Copy: " + idea.previousElementSibling.textContent);
    idea.after(b);
  }
}
