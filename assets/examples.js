// Live examples on tool pages. Each <section class="ex" data-frame="..." data-code="..."> holds one .exbox.
// The frame loads when it is close to the screen, tells us its height, and can replay how it was built.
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

  const load = (ex) => {
    const box = ex.querySelector(".exbox");
    const frame = document.createElement("iframe");
    frame.title = ex.querySelector("h3").textContent + " (live example)";
    frame.src = ex.dataset.frame + "&theme=" + theme();
    box.prepend(frame);
    const bar = ex.querySelector(".exbar");
    const replay = button("Watch it build", () => frame.contentWindow.postMessage({ replay: true }, "*"));
    const whole = button("Show the whole example", (b) => {
      const cut = box.classList.toggle("cut");
      if (cut) delete box.dataset.open;
      else box.dataset.open = "1";
      b.textContent = cut ? "Show the whole example" : "Show less";
    });
    whole.hidden = true;
    const code = button("See the code", async (b) => {
      let pre = ex.querySelector(".excode");
      if (!pre) {
        pre = document.createElement("pre");
        pre.className = "excode";
        pre.tabIndex = 0;
        pre.hidden = true;
        ex.append(pre);
        try {
          const res = await fetch(ex.dataset.code);
          if (!res.ok) throw new Error(res.status);
          pre.textContent = await res.text();
        } catch (_) {
          pre.textContent = "The code could not load. Reload the page and try again.";
        }
      }
      pre.hidden = !pre.hidden;
      b.setAttribute("aria-expanded", String(!pre.hidden));
      b.textContent = pre.hidden ? "See the code" : "Hide the code";
    });
    code.setAttribute("aria-expanded", "false");
    bar.append(replay, code, whole);
    boxes.set(frame, { box, replay, whole });
  };

  addEventListener("message", (e) => {
    for (const [frame, { box, replay, whole }] of boxes) {
      if (e.source !== frame.contentWindow || !e.data?.openui) continue;
      const { height, building, error } = e.data;
      const wait = box.querySelector(".exwait");
      if (error && wait) wait.textContent = "This example could not load. Reload the page to try again.";
      // Keep the height while a replay runs, so the page doesn't jump.
      if (height > 40 && !(box.dataset.building && height < parseFloat(box.style.getPropertyValue("--h")))) {
        wait?.remove();
        box.style.setProperty("--h", height + "px");
        const tall = height > 900;
        whole.hidden = !tall;
        box.classList.toggle("cut", tall && !box.dataset.open);
      }
      if (building !== undefined) {
        if (building) box.dataset.building = "1";
        else delete box.dataset.building;
        replay.disabled = building;
        replay.textContent = building ? "Building…" : "Watch it build";
      }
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
}
