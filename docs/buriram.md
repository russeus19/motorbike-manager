# Buriram en 3D

La vista de carrera carga Chang International Circuit al seleccionar 3D en una prueba con `track.id === "thailand"`. En una partida mantiene los participantes, las posiciones, las vueltas, los tiempos y la meteorología del simulador. La exhibición usa una parrilla de 22 motos con diferencias y adelantamientos de ejemplo.

## Probar la pista

Con las dependencias del proyecto instaladas (`npm ci` en una copia limpia), abre **Probar Buriram.cmd** en Windows. También puedes ejecutar `npm run dev -- --host 127.0.0.1 --port 5187` en la raíz y usar los siguientes enlaces. Si Vite indica otro puerto, sustituye el 5187 por el que haya elegido.

- [Exhibición en la recta](http://127.0.0.1:5187/?buriram) en pausa con los controles de cámara.
- [Vuelta completa a bordo](http://127.0.0.1:5187/?buriram&t=0&cam=onboard&solo&play) desde el pórtico de salida.
- [Horquilla de la curva 3](http://127.0.0.1:5187/?buriram=3&cam=tv&play) en TV y [en mojado](http://127.0.0.1:5187/?buriram=3&lluvia&play) con seguimiento.
- [Detalle a la salida de la última curva](http://127.0.0.1:5187/?buriram&cam=detail&angulo=-112&t=84.1) con órbita regulable.
- [Planta general](http://127.0.0.1:5187/?buriram&cam=general) y [salida con el directo del juego](http://127.0.0.1:5187/?buriram&carrera) a tres vueltas.

El visor evita abrir una partida o guardarla. Requiere WebGL 2. El botón **Carrera** aplica el piloto y las condiciones elegidas al directo de prueba. La cruz regresa al visor. Con 3D desactivado o no disponible, el directo puede mostrar la vista 2D original.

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

El visor admite `?buriram=1` hasta `?buriram=12` y el alias `?thailand`. Añade `&t=` para indicar un segundo de la vuelta, `&m=` para acceder por distancia en metros o `&piloto=` para elegir un dorsal. Las cámaras son `&cam=follow`, `onboard`, `tv`, `tactical`, `general` y `detail`. Esta última admite `&angulo=` de −180 a 180 grados. Puedes combinar `&solo`, `&lluvia`, `&play`, `&limpio`, `&ligero` y `&stats`.

## Comparar con la vuelta a bordo

La referencia de cámara es [la vuelta compartida por el usuario](https://youtu.be/GxWV2xR79SE?t=11). La estimación entre dos pasos bajo el mismo pórtico es de 88,72 s, desde aproximadamente 0:11,00 hasta 1:39,72. Marca el ritmo de la exhibición. El velocímetro de prueba se interpola entre lecturas del vídeo. La inclinación combina el radio de la trazada y la velocidad con la lectura aproximada de la aguja de inclinación del vídeo. Se interpola una curva cerrada de 336 muestras filtradas para mantener el apoyo a la salida de los giros y anticipar los cambios de lado. El modelo limita la inclinación a unos 58° y la reduce gradualmente al entrar en boxes, arrancar o detenerse. Los indicadores y alturas son aproximaciones visuales, sin telemetría oficial ni escaneo láser.

| Vídeo a bordo | Vista en Motorbike Manager | Referencias visuales |
| --- | --- | --- |
| [0:11](https://youtu.be/GxWV2xR79SE?t=11) | [Salida](http://127.0.0.1:5187/?buriram&t=0&cam=onboard&solo) | Pórtico, muro izquierdo, garajes y grada elevada |
| [0:16](https://youtu.be/GxWV2xR79SE?t=16) | [Curva 1](http://127.0.0.1:5187/?buriram&t=4.81&cam=onboard&solo) | Piano interior azul y blanco, salida a la recta |
| [0:25](https://youtu.be/GxWV2xR79SE?t=25) | [Curva 2](http://127.0.0.1:5187/?buriram&t=14.43&cam=onboard&solo) | Piano exterior azul y blanco a la izquierda, asfalto de seguridad y marcador de 300 m |
| [0:33](https://youtu.be/GxWV2xR79SE?t=33) | [Curva 3](http://127.0.0.1:5187/?buriram&t=22.53&cam=onboard&solo) | Tres graderíos blancos en la frenada, horquilla de dos apoyos y salida bajo la pasarela |
| [0:48](https://youtu.be/GxWV2xR79SE?t=48) | [Curva 4](http://127.0.0.1:5187/?buriram&t=36.83&cam=onboard&solo) | Entrada rápida a izquierdas con el complejo de meta a la derecha |
| [0:54](https://youtu.be/GxWV2xR79SE?t=54) | [Curva 5](http://127.0.0.1:5187/?buriram&t=43.26&cam=onboard&solo) | Enlace junto a las lagunas y pórtico antes de la 6 |
| [1:10](https://youtu.be/GxWV2xR79SE?t=70) | [Curva 8](http://127.0.0.1:5187/?buriram&t=59.24&cam=onboard&solo) | Rejillas en el borde y gradas exteriores |
| [1:24](https://youtu.be/GxWV2xR79SE?t=84) | [Curva 11](http://127.0.0.1:5187/?buriram&t=73.42&cam=onboard&solo) | Cambio de dirección y salida a la recta corta |
| [1:33](https://youtu.be/GxWV2xR79SE?t=93) | [Curva 12](http://127.0.0.1:5187/?buriram&t=82.03&cam=onboard&solo) | Panel elevado, carpas, desvío de boxes por el exterior y entrada a meta |

## Construcción y alcance

- `src/components/race3d/buriram/axis.js` describe una curva cerrada de Bézier, muestreada a distancia constante en 2048 puntos. Son 4554 m, siete giros de derecha y cinco de izquierda. El origen longitudinal es el pórtico de salida. La línea de control está 156 m antes. El perfil de la llanura de Isan es una estimación con unos cuatro metros de variación.
- `course.js` define las estaciones de giro, la trazada de mínima curvatura aproximada, la anchura variable y la calle de boxes. La entrada bordea C12 y desemboca a la izquierda de la recta. La proyección vuelve a calcular la separación lateral en el radio interior de las curvas. Solo modifica las copias destinadas al dibujo.
- `pace.js` integra las lecturas de velocidad en el tiempo y adapta la distancia al eje. Las funciones inversas conservan el número de vuelta, incluso en parrilla y al cruzar el origen. El modelo original de la simulación y la vista 2D conservan sus 360 puntos y 4517 m. El recorrido 3D tiene 4554 m. La diferencia se absorbe mediante la transformación del progreso. No cambia el cálculo de las clasificaciones, estrategias o paradas.
- `ribbon.js`, `links.js` y `equipment.js` construyen el firme, las huellas, la pintura gastada, las rejillas de drenaje, las casillas de salida, la grava, los viales de servicio, las vallas y seis pórticos. El de meta se apoya a ambos lados de la calzada. Los otros cinco salen en voladizo de una sola torre, incluida la de la frenada de la curva 8. La banda interior de C11 pasa de azul a verde y el drenaje de los pianos se integra en las piezas pintadas. Los materiales reaccionan al agua de la carrera. El ramal de entrada cruza entre los carteles de 150 y 100 m antes de la 12. La torre de TV se encuentra a la derecha del pórtico de salida. `assistance.js` coloca vehículos de apoyo estacionados tras las protecciones.
- `paddock.js`, `grandstands.js` y `surroundings.js` sitúan 30 garajes, la terraza acristalada y una grada con 10 440 asientos modelados sobre el edificio. Hay otros nueve graderíos, incluidos tres módulos desmontables en la frenada de la curva 3, además de paneles de clasificación y el estadio al fondo. Las dimensiones de los edificios, la capacidad simulada y la decoración se han estimado visualmente.
- `landscape.js`, `water.js`, `vegetation.js` y `shadows.js` añaden arcenes, cultivos, árboles tropicales, seis balsas de drenaje con orillas y sombras de los elementos estáticos.
- El código compartido bajo `race3d/common` mantiene la proyección espacial, las cámaras, las motos, los pilotos, la resolución y la interacción de Jerez. Las ubicaciones de las cámaras fijas, el balanceo a bordo y los módulos del entorno son específicos de Buriram. Los recursos de cada sede se cargan al abrirla.

## Exportación y pruebas

El [exportador de Buriram](http://127.0.0.1:5187/tools/buriram/captura.html) permite elegir **Resumen**, **Motos y tribunas** o **Vuelta a bordo**. En Chrome con WebCodecs pulsa **Exportar**, mantén visible la pestaña y, cuando termine, pulsa **Guardar MP4**. Exporta la escena a 1280 × 720 y 60 imágenes por segundo sin audio. El montaje usa dorsales ficticios y los mismos modelos que la carrera. Los efectos de sonido de los vídeos de presentación se añadieron al preparar las copias de distribución.

Ejecuta `node --test tests/*.test.mjs` y `npm run build` desde la raíz del proyecto. Para comprobar la visibilidad de las cámaras de TV y el apoyo en el asfalto con más muestras, ejecuta en PowerShell

```powershell
$env:BURIRAM_VISIBILIDAD = "1"
$env:JEREZ_VISIBILIDAD = "1"
node --test tests/buriram.test.mjs tests/jerez.test.mjs
```

La prueba extendida de Buriram comprueba la visibilidad de TV y la superficie cada metro, el seguimiento en vertical cada tres metros y la parada en boxes con un piloto del simulador. Las pruebas miden las distancias de las carpas, los viales, los paneles y los vehículos al asfalto. También comprueban adelantamientos y separación de las 22 motos a 15 muestras por segundo en las carreras de ejemplo.

## Fuentes y atribución

Se emplearon el [plano del circuito de TSL Timing](https://www.gt-world-challenge-asia.com/documents/notice/968/Chang%2BInternational%2BTrack%2BMap.pdf) para dimensiones y líneas de referencia, el [briefing de Buriram](https://www.gt-world-challenge-asia.com/documents/notice/186/Buriram%2BBriefing%2BSlides.pdf) para boxes y señalización, y la [ficha del GP de Tailandia](https://www.motogp.com/en/calendar/2026/event/thailand/364a0bd9-d3c2-4ab3-a4cd-211ff469953e). El vídeo enlazado se usó como referencia de observación. El juego no descarga sus fotogramas ni su pista de audio.

Datos geográficos © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), disponibles bajo [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Referencias de [planta](https://www.openstreetmap.org/way/400713789), [calle de boxes](https://www.openstreetmap.org/way/677379784), [balsa](https://www.openstreetmap.org/way/1489057472) y [edificios](https://www.openstreetmap.org/way/442694158). Las adaptaciones de datos geográficos se ofrecen bajo la misma licencia en las tablas de coordenadas de los módulos del circuito. Conserva la atribución en el visor y en las capturas distribuidas.
