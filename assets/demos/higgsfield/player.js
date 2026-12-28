// A small player for the example videos. A clip shows from data-start for data-duration seconds,
// and its CSS animations follow the video time, so you can stop or drag to any moment.
addEventListener("DOMContentLoaded", () => {
  const stage = document.querySelector("[data-composition-id]"), clips = [...stage.querySelectorAll("[data-start]")], all = +stage.dataset.duration;
  const bar = document.createElement("div"), play = document.createElement("button"), line = document.createElement("input"), clock = document.createElement("span");
  let t = +stage.dataset.poster || 0, on = false, last = 0;
  bar.className = "player"; play.type = "button"; line.type = "range"; line.min = 0; line.max = all; line.step = .01; line.setAttribute("aria-label", "Time in the video");
  bar.append(play, line, clock); stage.after(bar);
  const draw = () => {
    for (const c of clips) {
      const from = +c.dataset.start, show = t >= from && t < from + +c.dataset.duration;
      if (c.hidden === show) c.hidden = !show;
      if (show) for (const a of c.getAnimations({ subtree: true })) { a.pause(); a.currentTime = (t - from) * 1000; }
    }
    line.value = t; clock.textContent = `${t.toFixed(1)} / ${all} s`; play.textContent = on ? "Pause" : "Play";
  };
  const step = (now) => { if (!on) return; t += Math.min(.1, (now - last) / 1000); last = now; if (t >= all) { t = all - .01; on = false; } draw(); requestAnimationFrame(step); };
  play.onclick = () => { on = !on; if (on) { if (t >= all - .05 || stage.dataset.fresh !== "no") t = 0; stage.dataset.fresh = "no"; last = performance.now(); requestAnimationFrame(step); } draw(); };
  line.oninput = () => { on = false; stage.dataset.fresh = "no"; t = Math.min(+line.value, all - .01); draw(); };
  draw();
});
