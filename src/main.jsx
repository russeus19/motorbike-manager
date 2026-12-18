import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App.jsx";
import ErrorBoundary from "./components/ErrorBoundary.jsx";
import { installStorageDriver } from "./services/storage.js";
import "./styles/index.css";

const search = new URLSearchParams(location.search);
const buriram = search.has("buriram") || search.has("thailand");
const goiania = ["goiania","brazil","brasil","goiana"].some(k => search.has(k));
const valencia = ["valencia","cheste","tormo"].some(k => search.has(k));
const austin = ["austin","americas","cota"].some(k => search.has(k));
const Preview = austin ? React.lazy(() => import("./pages/AustinPreview.jsx"))
  : valencia ? React.lazy(() => import("./pages/ValenciaPreview.jsx"))
  : goiania ? React.lazy(() => import("./pages/GoianiaPreview.jsx"))
  : buriram ? React.lazy(() => import("./pages/BuriramPreview.jsx"))
  : search.has("jerez") ? React.lazy(() => import("./pages/JerezPreview.jsx")) : null;
if (!Preview) installStorageDriver();

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <ErrorBoundary>
      {Preview ? (
        <React.Suspense fallback={<div style={{padding:32,color:"white"}}>{austin ? "Austin" : valencia ? "Valencia" : goiania ? "Goiânia" : buriram ? "Buriram" : "Jerez"} · Cargando circuito…</div>}>
          <Preview />
        </React.Suspense>
      ) : <App />}
    </ErrorBoundary>
  </React.StrictMode>
);
