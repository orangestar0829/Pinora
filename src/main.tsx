import { createRoot } from "react-dom/client";
import { App } from "./app/App";
import "./styles/app.css";
import "./styles/classic.css";
import "./styles/glass.css";
import "./styles/bento.css";
createRoot(document.getElementById("root")!).render(<App />);
