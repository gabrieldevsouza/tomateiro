import React from "react";
import ReactDOM from "react-dom/client";

import App from "./App";
import { registerPomodoroAnimationProperties } from "./features/pomodoro/registerPomodoroAnimationProperties";

import "./styles/globals.css";
import "./styles/legacy-webkit.css";

// Older WebViews need the layout that does not depend on CSS container queries.
if (!CSS.supports("container-type", "inline-size")) {
  document.documentElement.classList.add("legacy-webkit");
}
registerPomodoroAnimationProperties();

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
