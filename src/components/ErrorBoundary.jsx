import React from "react";
import { tx } from "../i18n/index.js";

/* Si algo falla al pintar una pantalla, React desmonta todo y deja la
   página en blanco sin salida. Esto lo sustituye por una pantalla con
   las dos salidas útiles: volver al menú (la partida se guarda sola al
   empezar cada ronda y durante los GP, así que basta con cargarla) o
   recargar el juego, y con los detalles del fallo a mano para mandarlos. */
export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null, info: null, attempt: 0, copied: false };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    this.setState({ info });
    // eslint-disable-next-line no-console
    console.error("[Motorbike Manager] Fallo de interfaz:", error, info?.componentStack);
  }

  details() {
    const { error, info } = this.state;
    return [
      `${error?.name || "Error"}: ${error?.message || String(error)}`,
      `URL: ${window.location.href}`,
      `Fecha: ${new Date().toISOString()}`,
      `Navegador: ${navigator.userAgent}`,
      "",
      (error?.stack || "").split("\n").slice(0, 12).join("\n"),
      (info?.componentStack || "").split("\n").slice(0, 12).join("\n"),
    ].join("\n");
  }

  backToMenu = () => {
    this.setState((s) => ({ error: null, info: null, copied: false, attempt: s.attempt + 1 }));
  };

  reload = () => {
    window.location.reload();
  };

  copy = async () => {
    try {
      await navigator.clipboard.writeText(this.details());
      this.setState({ copied: true });
    } catch {
      this.setState({ copied: "manual" });
    }
  };

  render() {
    const { error, attempt, copied } = this.state;
    if (!error) return <React.Fragment key={attempt}>{this.props.children}</React.Fragment>;

    return (
      <div className="min-h-screen w-full flex items-center justify-center px-4 py-10" style={{ background: "#0d0f14", color: "#e8eaf0" }}>
        <div className="w-full max-w-[520px] rounded-2xl overflow-hidden" style={{ background: "#161a22", border: "1px solid #262c38" }}>
          <div style={{ height: 4, background: "linear-gradient(90deg, #e10600 0%, #e10600 60%, transparent 100%)" }} />
          <div className="p-6 md:p-8">
            <h1 className="text-2xl md:text-3xl font-bold italic uppercase leading-tight" style={{ fontFamily: '"MGP Display", "Inter", sans-serif' }}>
              {tx("Algo ha fallado en esta pantalla")}
            </h1>
            <p className="mt-4 text-sm leading-relaxed" style={{ color: "#aab1c0" }}>
              {tx("La partida se guarda sola al empezar cada ronda y durante los grandes premios, así que lo normal es que no hayas perdido nada. Vuelve al menú y carga tu partida.")}
            </p>
            <p className="mt-3 text-sm leading-relaxed" style={{ color: "#aab1c0" }}>
              {tx("Si vuelve a pasar en el mismo sitio, copia los detalles y envíalos para poder arreglarlo.")}
            </p>

            <div className="mt-6 flex flex-col sm:flex-row gap-3">
              <button type="button" onClick={this.backToMenu} className="flex-1 rounded-xl px-4 py-3 text-sm font-bold uppercase tracking-wide transition-transform active:scale-[0.98]" style={{ background: "#e10600", color: "#fff" }}>
                {tx("Volver al menú")}
              </button>
              <button type="button" onClick={this.reload} className="flex-1 rounded-xl px-4 py-3 text-sm font-bold uppercase tracking-wide transition-transform active:scale-[0.98]" style={{ background: "#232936", color: "#e8eaf0", border: "1px solid #313949" }}>
                {tx("Recargar el juego")}
              </button>
            </div>

            <button type="button" onClick={this.copy} className="mt-4 text-xs underline underline-offset-4" style={{ color: "#8d95a6" }}>
              {copied === true ? tx("Detalles copiados") : tx("Copiar detalles del error")}
            </button>
            {copied === "manual" && (
              <textarea readOnly value={this.details()} className="mt-3 w-full h-40 rounded-lg p-3 text-[11px] font-mono" style={{ background: "#0d0f14", color: "#aab1c0", border: "1px solid #262c38" }} onFocus={(e) => e.target.select()} />
            )}
            <p className="mt-4 text-[11px] break-words" style={{ color: "#5f6778" }}>
              {String(error?.message || error).slice(0, 220)}
            </p>
          </div>
        </div>
      </div>
    );
  }
}
