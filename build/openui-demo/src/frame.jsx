// One example, drawn by the real OpenUI renderer inside an iframe on tools/openui/.
// The page and this frame talk with postMessage: the page sends {theme}, the frame sends {height} or {error}.
import { Renderer } from "@openuidev/react-lang";
import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";

const EXAMPLES = {
  "contractor-report": () => import("./dashboard.jsx"),
  "setup-tests": () => import("./dashboard.jsx"),
  "trade-size": () => import("./ui.jsx"),
  "dinner-party": () => import("./ui.jsx"),
  "repair-quote": () => import("./ui.jsx"),
  "film-storyboard": () => import("./ui.jsx"),
  "morning-email": () => import("./email.jsx"),
};
const params = new URLSearchParams(location.search);
const name = params.get("x");
const tell = (data) => parent.postMessage({ example: name, ...data }, "*");

function Example({ library, Wrap, code }) {
  const [mode, setMode] = useState(params.get("theme") === "dark" ? "dark" : "light");
  const [note, setNote] = useState("");

  useEffect(() => {
    const onMessage = (e) => {
      if (e.source === parent && e.data?.theme) setMode(e.data.theme === "dark" ? "dark" : "light");
    };
    addEventListener("message", onMessage);
    return () => removeEventListener("message", onMessage);
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = mode;
  }, [mode]);

  return (
    <Wrap mode={mode}>
      <Renderer
        response={code}
        library={library}
        isStreaming={false}
        onAction={() => setNote("This is an example, so nothing was sent. In a real app, your answers go back to the AI or to your own system.")}
        onError={(errors) => errors.length && console.error("OpenUI", JSON.stringify(errors))}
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
