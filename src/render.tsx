import { renderToString } from "react-dom/server";
import App from "./App";

export function render() {
  return renderToString(<App />);
}

export { CSP } from "../functions/_lib/http";
export { renderNotFound } from "../functions/_lib/render";
