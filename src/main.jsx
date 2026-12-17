import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App.jsx";
import ErrorBoundary from "./components/ErrorBoundary.jsx";
import { installStorageDriver } from "./services/storage.js";
import "./styles/index.css";

const preview = new URLSearchParams(location.search).has("jerez");
const JerezPreview = preview ? React.lazy(() => import("./pages/JerezPreview.jsx")) : null;
if (!preview) installStorageDriver();

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <ErrorBoundary>
      {preview ? (
        <React.Suspense fallback={<div style={{padding:32,color:"white"}}>Jerez · Cargando circuito…</div>}>
          <JerezPreview />
        </React.Suspense>
      ) : <App />}
    </ErrorBoundary>
  </React.StrictMode>
);
