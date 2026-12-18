# Goiânia en 3D

El GP de Brasil carga el Autódromo Internacional Ayrton Senna al activar **3D** en la carrera de una partida con `track.id === "brazil"`. El visor de prueba también permite recorrerlo en solitario o con 22 motos sin abrir ni guardar una partida.

## Probar el circuito

Con las dependencias instaladas (`npm ci` en una copia limpia), abre **Probar Goiania.cmd** en Windows. También puedes iniciar Vite con `npm run dev -- --host 127.0.0.1 --port 5187` en la raíz y usar estos enlaces. Si Vite elige otro puerto, sustituye el 5187 por el que muestre la consola.

- [Exhibición en la recta](http://127.0.0.1:5187/?goiania&cam=follow) en pausa, con selección de dorsal, cámara y clima.
- [Vuelta a bordo](http://127.0.0.1:5187/?goiania&t=0&cam=onboard&solo&play) desde la línea de meta.
- [Doble vértice de la 4](http://127.0.0.1:5187/?goiania=4&cam=tv&play) en TV y [detalle lateral](http://127.0.0.1:5187/?goiania&cam=detail&angulo=-112&t=29.2) en órbita.
- [Frenada de la 13 en mojado](http://127.0.0.1:5187/?goiania=13&lluvia&play), [planta general](http://127.0.0.1:5187/?goiania&cam=general) y [salida desde parrilla](http://127.0.0.1:5187/?goiania&carrera) en el directo de prueba.

En modo automático, la resolución se ajusta durante la vuelta y recupera el detalle al pausar, dentro del límite de 2,11 millones de píxeles. Al reanudar, vuelve al ajuste anterior. El modo ligero mantiene su propio límite de 670 000 píxeles incluso en pausa.

La presentación requiere WebGL 2. La carrera conserva la opción 2D. El botón **Carrera** abre el directo de prueba y la cruz permite volver al visor.

| Control | Función |
| --- | --- |
| P | Reproducción y pausa |
| 1 a 6 | Seguimiento, a bordo, TV, táctica, general y detalle |
| Flechas izquierda y derecha | Retroceder o avanzar 0,5 s. Con Mayús, 5 s |
| H o doble clic | Mostrar u ocultar los controles |
| L | Alternar resolución automática y modo ligero |
| F | Ver rendimiento, tamaño de imagen y llamadas de dibujo |
| Número de curva | Saltar a su aproximación |
| Nombre del piloto | Seleccionar otra moto |

El visor admite `?goiania=1` hasta `?goiania=14` y los alias `?brazil`, `?brasil` y `?goiana`. Añade `&t=` para indicar un segundo de la vuelta, `&m=` para acceder por distancia en metros o `&piloto=` para elegir un dorsal. Las cámaras son `&cam=follow`, `onboard`, `tv`, `tactical`, `general` y `detail`. Esta última admite `&angulo=` de −180 a 180 grados. Puedes combinar `&solo`, `&lluvia`, `&play`, `&limpio`, `&ligero` y `&stats`.

## Comparar las dos vueltas

Se estimaron 90,68 s entre dos pasos por meta en [la toma vertical](https://youtu.be/ytXi2ObYrc8?t=3), desde 3,40 hasta 94,08 s. El indicador permitió reconstruir la velocidad, la inclinación y 16 cambios de marcha. Las lecturas son orientativas. La [segunda vuelta](https://youtu.be/MmKiw2RDTzc?t=12) tiene otro ritmo y varios cambios de cámara. Sus tiempos se localizaron por el plano superpuesto y el paisaje. Las entradas a las curvas son aproximadas y los enlaces de YouTube se redondean hacia abajo al segundo.

| Juego | Toma 1 | Toma 2 | Zona |
| --- | --- | --- | --- |
| [Meta](http://127.0.0.1:5187/?goiania&solo&cam=onboard&t=0) | [0:03](https://youtu.be/ytXi2ObYrc8?t=3) | [0:12](https://youtu.be/MmKiw2RDTzc?t=12) | Recta de meta |
| [C1](http://127.0.0.1:5187/?goiania&solo&cam=onboard&t=7) | [0:10](https://youtu.be/ytXi2ObYrc8?t=10) | [0:19](https://youtu.be/MmKiw2RDTzc?t=19) | Frenada al final de la recta de meta |
| [C2](http://127.0.0.1:5187/?goiania&solo&cam=onboard&t=14) | [0:17](https://youtu.be/ytXi2ObYrc8?t=17) | [0:27](https://youtu.be/MmKiw2RDTzc?t=27) | Segunda derecha junto a las tribunas |
| [C3](http://127.0.0.1:5187/?goiania&solo&cam=onboard&t=20) | [0:23](https://youtu.be/ytXi2ObYrc8?t=23) | [0:32](https://youtu.be/MmKiw2RDTzc?t=32) | El punto más bajo de la vuelta |
| [C4](http://127.0.0.1:5187/?goiania&solo&cam=onboard&t=26.4) | [0:29](https://youtu.be/ytXi2ObYrc8?t=29) | [0:39](https://youtu.be/MmKiw2RDTzc?t=39) | Derecha de doble vértice |
| [C5](http://127.0.0.1:5187/?goiania&solo&cam=onboard&t=36.4) | [0:39](https://youtu.be/ytXi2ObYrc8?t=39) | [0:49](https://youtu.be/MmKiw2RDTzc?t=49) | Cambio de apoyo a izquierdas |
| [C6](http://127.0.0.1:5187/?goiania&solo&cam=onboard&t=41.4) | [0:44](https://youtu.be/ytXi2ObYrc8?t=44) | [0:55](https://youtu.be/MmKiw2RDTzc?t=55) | Frenada en la subida hacia el interior |
| [C7](http://127.0.0.1:5187/?goiania&solo&cam=onboard&t=47.5) | [0:50](https://youtu.be/ytXi2ObYrc8?t=50) | [1:02](https://youtu.be/MmKiw2RDTzc?t=62) | Salida del giro a izquierdas |
| [C8](http://127.0.0.1:5187/?goiania&solo&cam=onboard&t=50.75) | [0:54](https://youtu.be/ytXi2ObYrc8?t=54) | [1:05](https://youtu.be/MmKiw2RDTzc?t=65) | Aceleración hacia el sector central |
| [C9](http://127.0.0.1:5187/?goiania&solo&cam=onboard&t=55.55) | [0:58](https://youtu.be/ytXi2ObYrc8?t=58) | [1:10](https://youtu.be/MmKiw2RDTzc?t=70) | Entrada en la zona de las palmeras |
| [C10](http://127.0.0.1:5187/?goiania&solo&cam=onboard&t=59.42) | [1:02](https://youtu.be/ytXi2ObYrc8?t=62) | [1:14](https://youtu.be/MmKiw2RDTzc?t=74) | Giro cerrado a izquierdas |
| [C11](http://127.0.0.1:5187/?goiania&solo&cam=onboard&t=62.47) | [1:05](https://youtu.be/ytXi2ObYrc8?t=65) | [1:17](https://youtu.be/MmKiw2RDTzc?t=77) | Paso de izquierda a derecha |
| [C12](http://127.0.0.1:5187/?goiania&solo&cam=onboard&t=66.84) | [1:10](https://youtu.be/ytXi2ObYrc8?t=70) | [1:22](https://youtu.be/MmKiw2RDTzc?t=82) | Salida hacia la pasarela |
| [Pasarela](http://127.0.0.1:5187/?goiania&solo&cam=onboard&t=72.27) | [1:15](https://youtu.be/ytXi2ObYrc8?t=75) | [1:27](https://youtu.be/MmKiw2RDTzc?t=87) | Pasarela |
| [C13](http://127.0.0.1:5187/?goiania&solo&cam=onboard&t=76.8) | [1:20](https://youtu.be/ytXi2ObYrc8?t=80) | [1:32](https://youtu.be/MmKiw2RDTzc?t=92) | Frenada tras la pasarela |
| [C14](http://127.0.0.1:5187/?goiania&solo&cam=onboard&t=81.97) | [1:25](https://youtu.be/ytXi2ObYrc8?t=85) | [1:37](https://youtu.be/MmKiw2RDTzc?t=97) | Última derecha antes de meta |

## Construcción y alcance

- En `src/components/race3d/goiania`, `axis.js` describe la planta de 3835 m en sentido horario, con nueve giros a la derecha y cinco a la izquierda. Se remuestrea por distancia a 2048 puntos. El origen coincide con la línea de meta. El relieve de `elevation.js` se ha suavizado sobre muestras del modelo de elevación de 30 m. El desnivel de la pista recreada ronda los 19 m.
- `course.js` define anchuras, protecciones, sectores y el paso por boxes a la derecha. `line.js` interpola una trazada que pasa por los dos apoyos de la curva 4. `pace.js` transforma el progreso del simulador en distancia visual y conserva la vuelta al cruzar el origen, retroceder o cambiar de cámara.
- La ficha muestra las medidas del GP mediante `displayCircuitProfile`. El perfil base que interviene en la simulación mantiene sus 4,3 km y el plano 2D conserva los 3787 m. Cambiar esos valores alteraría los tiempos o la distancia de carrera de las partidas. Los 90,68 s y el indicador de marcha corresponden a la vuelta de prueba.
- `ribbon.js`, `runoff.js`, `rubber.js` y `verge.js` construyen la calzada, las zonas de frenada, los pianos, las transiciones de grava y hierba y las franjas con estrellas de Goiás. `sky.js` combina relieve, albedo, oclusión ambiental y rugosidad de asfalto con las texturas compartidas. El agua cambia el brillo y la reflectancia. El pavimento y los ventanales comparten el cielo de la escena.
- `paddock.js`, `grandstands.js` y `equipment.js` separan el Grid Club, la tribuna histórica, la grada azul descubierta y las tres estructuras cubiertas de las primeras curvas. Hay boxes abiertos, torre de control, depósito de agua, pasarela peatonal, pantallas y un pórtico con semáforo y reloj ligados a la carrera.
- `landscape.js`, `links.js`, `districts.js` y `vegetation.js` combinan los viales, el kartódromo, la vegetación y los barrios cercanos. El entorno se reconstruye a partir de imágenes de satélite, referencias aéreas y patrones de edificación. Los edificios, las alturas, la publicidad y la posición individual de los árboles son aproximaciones artísticas.
- Los módulos compartidos en `race3d/common` resuelven la conversión de distancias, las sombras estáticas, las asistencias y el equipamiento de pista. Los materiales, las cámaras y el ajuste dinámico de la resolución aprovechan el trabajo de Jerez y Buriram. Las cuatro texturas propias de Brasil se cargan localmente al entrar en este circuito. No hace falta acceder a los vídeos ni a servidores cartográficos durante la carrera.

## Exportación y pruebas

El [exportador](http://127.0.0.1:5187/tools/goiania/captura.html) de desarrollo requiere un navegador con WebCodecs y H.264. Permite generar el resumen, el vídeo de detalles y la vuelta a bordo en MP4 a 1920 × 1080 y 60 fotogramas por segundo. Usa la escena real y dorsales de prueba. Mantén la pestaña visible durante la captura. El audio de los vídeos de presentación se sintetiza aparte.

Para revisar las cámaras de TV, el firme y boxes metro a metro en PowerShell, ejecuta desde la raíz

```powershell
$env:GOIANIA_VISIBILIDAD = "1"
$env:BURIRAM_VISIBILIDAD = "1"
$env:JEREZ_VISIBILIDAD = "1"
node --test tests/*.test.mjs
npm run build
```

Las pruebas de Goiânia verifican la longitud, los giros, la relación entre el tiempo y la distancia, las marchas, la parrilla, las salidas de pista, los adelantamientos, las paradas, el reloj y el semáforo. También comprueban la línea de visión de las cámaras alrededor de ambos pórticos en horizontal y vertical y la órbita lateral junto a los puestos de cronometraje de boxes. Las pruebas sin navegador utilizan geometría de Three.js y un lienzo simulado. Para revisar el color, las sombras y la lluvia, abre la exhibición con WebGL.

## Fuentes y atribución

Para las medidas y la disposición se consultaron la [ficha de MotoGP](https://www.motogp.com/en/calendar/2026/event/brasil/11588b5a-f76c-4c8e-ae06-acba82ff1303), el [plano del GP de Michelin, p. 3](https://dgaddcosprod.blob.core.windows.net/cxf-multisite/clsnd2leu002711ow8tgx7mfc/attachments/j0ivyzzxmx6z323urm2b3xki-racecard-motogp-2026-rd-2-brazil.pdf#page=3), el [plano de boxes, p. 7](https://www.chronon.com.br/wp-content/uploads/2026/05/SP26_4_RPP_TN.pdf#page=7) y [la vista aérea del recinto](https://www.youtube.com/watch?v=zU_OY3ufP0o). Los vídeos sirven como referencias visuales. Los fotogramas y las grabaciones de audio no se distribuyen con el juego.

Geometría orientativa © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) bajo [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Referencias de [planta](https://www.openstreetmap.org/relation/15921950), [calle de boxes](https://www.openstreetmap.org/way/879890871) y [edificio de boxes](https://www.openstreetmap.org/way/879890747). Las adaptaciones de datos geográficos se ofrecen bajo la misma licencia en las tablas de coordenadas del circuito.

El relieve procede de Copernicus DEM GLO-30, las clases de terreno de Sentinel-2 L2A, tesela 22KFG de abril de 2026, y los cielos y el asfalto de Poly Haven (CC0). Consulta los [créditos y licencias](../public/credits/goiania.txt). Conserva estas atribuciones al distribuir la escena y sus capturas.
