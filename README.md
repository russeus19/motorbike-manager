# Motorbike Manager 2026

Proyecto React + Vite + Tailwind. Manager de motociclismo con siete categorías:
MotoGP, Moto2 y Moto3, y el Mundial de Superbikes (WorldSBK, WorldSSP, WorldSPB
y WorldWCR). Incluye desarrollo de moto, mercado de fichajes, lesiones y
sustitutos, almacén de componentes, patrocinadores y notificaciones por
categoría. El juego está en castellano y en inglés.

Cada Gran Premio se puede simular rápido o gestionar: en un GP gestionado se
eligen los neumáticos (nuevos o usados, limitados por fin de semana) y, en la
carrera en directo con mapa 2D, el modo de pilotaje, las entradas a boxes con
el clima cambiante, las órdenes de equipo y cuándo cumplir las penalizaciones.

## Cómo ejecutarlo

```bash
npm install
npm run dev
```

Abre la URL que muestre la terminal (por defecto `http://localhost:5173`).

## Estructura del proyecto

```
src/
├── App.jsx              Componente raíz: estado global de la partida y navegación entre fases
├── main.jsx             Punto de entrada de React
├── components/          Piezas de UI reutilizables (paneles, modales, mapa 2D de carrera...)
├── pages/               Pantallas completas (Menú, Temporada, Neumáticos, Carrera en directo...)
├── data/                Datos estáticos: circuitos y sus trazados GPS, equipos, neumáticos, puntos...
├── utils/               Funciones puras: simulación de carreras, estrategia, mercado, evolución...
├── i18n/                Traducciones (castellano → inglés)
├── services/            Guardado/carga de partidas (localStorage, comprimido)
├── hooks/               Hooks de React reutilizables
├── styles/              Hoja de estilos global (Tailwind)
└── assets/              Imágenes empaquetadas con el código
```

## Notas

- El guardado usa `localStorage` a través de `src/services/storage.js`, con 5
  huecos de guardado y autoguardado. Las partidas se guardan comprimidas
  (gzip del navegador); las antiguas sin comprimir se siguen cargando.
- Las imágenes se sirven en .webp. Las originales (.png/.jpg) están en
  `originales/`, que no se despliega. Para añadir una imagen, déjala en su
  carpeta de `public/assets/` y ejecuta `python scripts/optimizar_imagenes.py`:
  crea la .webp y mueve la original a `originales/`.
- Los textos nuevos de la interfaz se escriben en castellano con `tx()` y su
  traducción se añade en `src/i18n/en.js`.
