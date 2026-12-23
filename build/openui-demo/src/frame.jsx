// One example, drawn by the real OpenUI renderer inside an iframe on tools/openui/.
// The page and this frame talk with postMessage: the page sends {theme} or {replay: true},
// the frame sends {openui: name, height, building, error}.
import { Renderer } from "@openuidev/react-lang";
import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";

const EXAMPLES = {
  "contractor-report": () => import("./dashboard.jsx"),
  "setup-tests": () => import("./dashboard.jsx"),
  "trade-size": () => import("./ui.jsx"),
  "repair-quote": () => import("./ui.jsx"),
  "film-storyboard": () => import("./ui.jsx"),
  "morning-email": () => import("./email.jsx"),
};
const params = new URLSearchParams(location.search);
const name = params.get("x");
const tell = (data) => parent.postMessage({ openui: name, ...data }, "*");

function Example({ library, Wrap, code }) {
  const [mode, setMode] = useState(params.get("theme") === "dark" ? "dark" : "light");
  const [shown, setShown] = useState(code.length);
  const [run, setRun] = useState(0);
  const [note, setNote] = useState("");
  const building = shown < code.length;

  useEffect(() => {
    const onMessage = (e) => {
      if (e.source !== parent) return;
      if (e.data?.theme) setMode(e.data.theme === "dark" ? "dark" : "light");
      if (e.data?.replay) {
        setNote("");
        setRun((n) => n + 1);
        setShown(0);
      }
    };
    addEventListener("message", onMessage);
    return () => removeEventListener("message", onMessage);
  }, []);

  // Replay: feed the saved answer in small pieces, the way a model sends it.
  useEffect(() => {
    if (!building) return;
    const step = Math.ceil(code.length / 90);
    const t = setTimeout(() => setShown((n) => Math.min(code.length, n + step)), 60);
    return () => clearTimeout(t);
  }, [building, shown, code]);

  useEffect(() => tell({ building }), [building]);
  useEffect(() => {
    document.documentElement.dataset.theme = mode;
  }, [mode]);

  return (
    <Wrap mode={mode}>
      <Renderer
        key={run}
        response={code.slice(0, shown)}
        library={library}
        isStreaming={building}
        onAction={() => setNote("This is an example, so nothing was sent. In a real app, your answers go back to the AI or to your own system.")}
        onError={(errors) => !building && errors.length && console.error("OpenUI", JSON.stringify(errors))}
      />
      {note && <p className="note" role="status">{note}</p>}
    </Wrap>
  );
}

async function start() {
  if (!Object.hasOwn(EXAMPLES, name)) throw new Error("Unknown example");
  const [{ library, Wrap, styles }, res] = await Promise.all([EXAMPLES[name](), fetch(`examples/${name}.txt`)]);
  if (!res.ok) throw new Error(`Example file: ${res.status}`);
  const code = (await res.text()).trim();
  if (styles) {
    const link = Object.assign(document.createElement("link"), { rel: "stylesheet", href: styles });
    await new Promise((done) => {
      link.onload = link.onerror = done;
      document.head.prepend(link);
    });
  }
  const root = document.getElementById("root");
  createRoot(root).render(<Example library={library} Wrap={Wrap} code={code} />);
  new ResizeObserver(() => tell({ height: Math.ceil(root.getBoundingClientRect().height) })).observe(root);
}
start().catch((e) => {
  console.error(e);
  tell({ error: true });
});
