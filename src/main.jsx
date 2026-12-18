import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App.jsx";
import ErrorBoundary from "./components/ErrorBoundary.jsx";
import { installStorageDriver } from "./services/storage.js";
import "./styles/index.css";

const search = new URLSearchParams(location.search);
const buriram = search.has("buriram") || search.has("thailand");
const Preview = buriram ? React.lazy(() => import("./pages/BuriramPreview.jsx"))
  : search.has("jerez") ? React.lazy(() => import("./pages/JerezPreview.jsx")) : null;
if (!Preview) installStorageDriver();

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <ErrorBoundary>
      {Preview ? (
        <React.Suspense fallback={<div style={{padding:32,color:"white"}}>{buriram ? "Buriram" : "Jerez"} · Cargando circuito…</div>}>
          <Preview />
        </React.Suspense>
      ) : <App />}
    </ErrorBoundary>
  </React.StrictMode>
);
