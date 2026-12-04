import { tx } from "../i18n/index.js";
import { Users, Wrench, Flag, Trophy, UserCircle } from "lucide-react";

export const SEASON_TABS = [
  { key: "pilotos", label: tx("Pilotos"), icon: Users },
  { key: "escuderia", label: tx("Escudería"), icon: Wrench },
  { key: "inicio", label: tx("Inicio"), icon: Flag },
  { key: "info", label: tx("Competición"), icon: Trophy },
  { key: "ajustes", label: tx("Mi Perfil"), icon: UserCircle },
];
