# Cascos de MotoGP 26 en local

La vista 3D puede usar los cascos de MotoGP 26: el modelo de cada marca y el diseño de cada piloto. Solo funcionan en tu ordenador. La carpeta `public/cascos-locales/` está en `.gitignore`, así que nunca se sube a GitHub ni a la web pública. Allí, o si falta algún archivo, sale el casco de serie.

## Instalarlos

1. Ten la carpeta `Documentos\MotoGP26_Cascos_Pilotos` con `MotoGP`, `Moto2`, `Moto3` y `Modelos`.
2. Abre **Instalar cascos.cmd**. Copia esa carpeta tal cual en `public\cascos-locales`. También vale copiarla a mano.
3. Abre el juego en local con **Probar Jerez.cmd** o `npm run dev`.

Para añadir o cambiar un casco, cambia los archivos en Documentos y vuelve a abrir **Instalar cascos.cmd**.

## Qué lee el juego

- `MotoGP/_correspondencia.csv` (y lo mismo en `Moto2` y `Moto3`). Por cada piloto se usan las columnas **Piloto**, **Modelo casco** y **Visera cerrada**. El nombre del piloto se compara sin acentos ni mayúsculas.
- `MotoGP/<Piloto>.png`: el diseño del casco, la textura base de MotoGP 26.
- `MotoGP/mapas/<Piloto>_N.png`, `_PBR.png` y `_ClearcoatMask.png`, si existen: el relieve, el brillo y el metal (R oclusión, G rugosidad, B metal) y las zonas con barniz.
- `Modelos/helmetNNN/...glb`: el modelo de cada casco y su visera, tal como los exportó FModel.

Las texturas se cargan a 1024 px y solo cuando el piloto está cerca de la cámara. Las variantes como «(Gulf)» no se usan: cada piloto lleva su primera fila del CSV.

## Detalles técnicos

- Código: `src/components/race3d/localHelmets.js`.
- El casco sigue la misma pose que el de serie: la inclinación de la cabeza en curva, el desplazamiento al colgarse y el gesto al incorporarse en la frenada. Mientras se muestra, el casco de serie de ese piloto se oculta en el sombreador (`helmetColor.r < 0`).
- Se usa en los niveles de detalle cercanos. De lejos y en las caídas sigue el casco de serie.
