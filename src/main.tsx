import ReactDOM from "react-dom/client";
import App from "./App";
import "@ironcalc/workbook/dist/ironcalc.css";
import "./styles.css";

ReactDOM.createRoot(document.getElementById("app") as HTMLElement).render(
  // No StrictMode: it double-invokes effects in dev, which would init the WASM engine twice.
  <App />,
);
