import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { Provider } from "react-redux";
import "cleanplate/dist/index.css";
import "material-symbols/outlined.css";
import "./styles/theme.css";
import App from "./App";
import { bootstrap } from "./bootstrap";

const store = bootstrap();
if (import.meta.env.DEV || import.meta.env.MODE === "test") {
  (window as unknown as { __store: typeof store }).__store = store;
}

createRoot(document.getElementById("root") as HTMLElement).render(
  <StrictMode>
    <Provider store={store}>
      <App />
    </Provider>
  </StrictMode>,
);
