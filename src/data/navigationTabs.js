import { tx } from "../i18n/index.js";
import { Users, Wrench, Flag, MapPin, Briefcase } from "lucide-react";

export const SEASON_TABS = [
  { key: "pilotos", label: tx("Pilotos"), icon: Users },
  { key: "escuderia", label: tx("Escudería"), icon: Wrench },
  { key: "inicio", label: tx("Inicio"), icon: Flag },
  { key: "info", label: tx("Info"), icon: MapPin },
  { key: "ajustes", label: tx("Mánager"), icon: Briefcase },
];
