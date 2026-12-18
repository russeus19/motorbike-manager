# Valencia en 3D

El GP de la Comunitat Valenciana abre el Circuit Ricardo Tormo de Cheste al seleccionar **3D** en la carrera con `track.id === "valencia"`. El visor de prueba permite comparar una vuelta con el vídeo de referencia y probar la salida con 22 motos sin abrir una partida.

## Probar la pista

En Windows, abre **Probar Valencia.cmd** en la raíz del proyecto. También puedes iniciar Vite con `npm run dev -- --host 127.0.0.1 --port 5187`. En una copia limpia, instala antes las dependencias con `npm ci`. Si Vite selecciona otro puerto, sustituye el 5187 en los enlaces. El modo 3D necesita WebGL 2.

- [Seguimiento en la recta](http://127.0.0.1:5187/?valencia&cam=follow&play) y [salida desde parrilla con la interfaz de carrera](http://127.0.0.1:5187/?valencia&carrera).
- [Vuelta en solitario desde la cámara a bordo](http://127.0.0.1:5187/?valencia&t=0&cam=onboard&solo&play) y [el mismo recorrido con los colores de 2015](http://127.0.0.1:5187/?valencia&t=0&cam=onboard&solo&pianos=2015&play).
- [Aspar en TV](http://127.0.0.1:5187/?valencia&t=7.71&cam=tv), [frenada en Doohan](http://127.0.0.1:5187/?valencia=2&play), [Terol en detalle](http://127.0.0.1:5187/?valencia&t=26.3&cam=detail&angulo=-112), [paso bajo el pórtico de la Afición](http://127.0.0.1:5187/?valencia&cam=onboard&t=44.81&solo) y [última curva con lluvia](http://127.0.0.1:5187/?valencia=14&lluvia&play).
- [Planta general](http://127.0.0.1:5187/?valencia&cam=general), [rendimiento en marcha](http://127.0.0.1:5187/?valencia&stats&play) y [modo ligero](http://127.0.0.1:5187/?valencia&ligero&stats&play).

| Tecla | Acción en el visor |
| --- | --- |
| P | Iniciar la vuelta o hacer una pausa |
| 1 a 6 | Seguimiento, a bordo, TV, táctica, general y detalle |
| ← / → | Mover medio segundo. Con Mayús, cinco segundos |
| B | Alternar la pintura de los pianos sin cambiar la posición ni reiniciar la escena |
| L | Alternar el modo ligero |
| F | Ver rendimiento, mapas cargados y resolución efectiva |
| H / Esc | Ocultar o mostrar la interfaz / volver a mostrarla |

El selector de curva salta a la entrada. Para ir a un punto exacto usa `?valencia=7` con `&m=1970` para indicar una distancia en metros o `&t=44.81` para indicar segundos. El tiempo tiene prioridad. También se aceptan `?cheste` y `?tormo`. El selector de piloto cambia la moto de referencia. El botón **Carrera** abre el directo de prueba. La salida espera al primer fotograma de Valencia para mostrar la secuencia completa de los cinco semáforos. Si cambias de 2D a 3D en plena carrera, el reloj del directo se mantiene durante la carga. Volver a 2D o perder WebGL libera esa espera y respeta la pausa manual. El asfalto mojado, la evolución de la luz y los indicadores de carrera responden a la escena activa.

## Geometría y carrera

La [ficha del circuito](https://www.circuitricardotormo.com/circuito/) y los [datos de MotoGP](https://www.motogp.com/en/calendar/2026/event/valencia/6ad2859f-51c4-459e-9714-338814e7537f?tab=circuit-info) sirven de referencia para los nombres y la configuración del GP. La planta de 4.005 m discurre en sentido antihorario, con nueve curvas a izquierdas, cinco a derechas y una recta principal de 876 m. El ancho modelado pasa de unos 12 m en las curvas a unos 13 m en la recta.

- `valencia/axis.js` describe el eje con Bézier cúbicas y cotas interpoladas a partir del modelo digital del terreno. El origen local está en la recta. La primera coordenada aumenta hacia Aspar y la segunda hacia los boxes, a la derecha. `CONTROL` señala la línea de control situada 17 m antes del origen. `course.world(m, lateral, altura)` permite situar elementos en metros respecto al eje. `local(u,v)` transforma las coordenadas del recinto al plano del motor.
- `elevation.js`, `soil.js` y `landscape.js` conectan la superficie con el terreno y el relieve del horizonte. La diferencia de altura en el eje ronda los 19 m. Los taludes, el paso por boxes, las uniones con la pista y el borde de la balsa se ajustan localmente para mantener la continuidad del suelo.
- `layout.js`, `runoff.js` y `ribbon.js` sitúan las defensas, los arcenes, la grava, los pianos y los abanicos de las curvas 1, 2, 6, 11 y 14. Los límites tienen en cuenta la cercanía de las otras ramas del circuito en las horquillas.
- `course.js` y `line.js` definen la trazada. El ramal derecho de boxes comienza 318 m antes del origen y termina a los 490 m de la siguiente vuelta. La moto recupera la inclinación durante la salida de la isleta, antes del vértice de Aspar.
- `launch.js` enlaza cada casilla con la vuelta lanzada a 252 m del origen. En la primera salida interpola desde reposo hasta la velocidad de cada moto justo antes del segundo pórtico. El cálculo depende de la posición, el tiempo de vuelta y la separación de las filas, y se puede reproducir al saltar de cámara o cargar una partida. La postura de espera se activa solo en Cheste. La puntera se apoya en la pista, ambas piernas se pliegan al arrancar y el giro de las ruedas sigue el avance de la moto en 3D.
- `common/filmedCourse.js` y `common/pace.js` proyectan la parrilla, las vueltas, los adelantamientos, las paradas y las caídas sobre la escena de Valencia. La transformación de progreso es reversible. El reloj, la clasificación y los resultados siguen en manos del simulador. La ficha utiliza `eventLayout`. Se conservan el perfil previo de la simulación y el recorrido 2D de 3.913 m para evitar cambios en las partidas.

### Comparación con la cámara a bordo

La [vuelta de 2015](https://youtu.be/GCVFNM0PmhY) permite estimar la trazada, la inclinación a partir del horizonte y el ritmo entre puntos reconocibles. En el visor usa el piloto seleccionado al abrir, en solitario. El intervalo de referencia va aproximadamente del segundo 14,88 al 107,24 del vídeo. Se usa una vuelta de 92,36 s. El encuadre, las velocidades, las rasantes y los ángulos son aproximaciones para el juego. La referencia carece de telemetría de velocidad.

| Paso bajo la estructura | Estación del modelo | Tiempo de vuelta aprox. | Segundo del vídeo |
| --- | ---: | ---: | ---: |
| Meta, con semáforo | 20 m | 0,30 s | 15,18 |
| Recta de boxes | 257 m | 3,30 s | 18,18 |
| Afición | 1.970 m | 45,10 s | 59,98 |
| Interior, antes de C12 | 2.860 m | 68,08 s | 82,96 |

La carrera usa los pianos naranjas y blancos del GP. El circuito documenta [el cambio de pintura de 2017](https://www.circuitricardotormo.com/sabias-la-pintura-la-pista-especial-antideslizante/). **Pianos 2015** recupera los tonos amarillo y naranja con la franja azul para facilitar la comparación. Los edificios, tribunas y escapatorias se mantienen en ambas vistas.

## Recinto y entorno

El [plano del GP de 2026](https://www.circuitricardotormo.com/wp-content/uploads/2026/11/FanGuide_ValenciaGP_2026.pdf#page=6) guía la distribución de los accesos. En `grandstands.js` se definen Morada Boxes (1–8), Naranja (9–13), Amarilla (14–30), Azul (31–36), Verde (37–42), Roja (43–48) y Blanca (49–51). Los 51 sectores siguen el contorno del estadio. La geometría de cada grada incluye talud, escaleras, filas y accesos. En calidad alta se dibujan las butacas cercanas por instancias. Los colores de las filas y el público se conservan a distancia. Durante la práctica individual las gradas quedan vacías.

`paddock.js` construye la torre, el podio, los 48 boxes, la tribuna sobre los garajes, los palcos y las cuatro pasarelas hacia el paddock. La [vista aérea de las instalaciones](https://www.circuitricardotormo.com/wp-content/uploads/2026/05/PDF_MotoGP_Orange-VIP.pdf#page=2) ayuda a interpretar los desniveles entre fachadas. El interior incluye la balsa junto al curvón, los jardines con el nombre del circuito, pantallas, asistencia y vías de servicio. En el hueco central del pórtico de salida, dos filas de cinco luces siguen la secuencia del semáforo y el reloj inferior muestra el tiempo del directo.

El conjunto es una recreación visual. Las dimensiones de detalle de los edificios, el público, los carteles, el mobiliario y la vegetación son interpretaciones. Las posiciones de los patrocinadores pueden variar entre ediciones.

## Materiales y presupuesto gráfico

La escena se importa al entrar en Valencia. `textures.js` selecciona un único grupo de seis mapas WebP. Los archivos se sirven con el juego. La pista funciona sin consultas a servicios de mapas ni a YouTube.

| Material | Calidad alta | Calidad reducida |
| --- | ---: | ---: |
| Asfalto, caliza y pradera | 4.096 × 4.096 por mapa | 1.024 × 1.024 por mapa |
| Ortofoto de Cheste | 4.096 × 4.096 | 2.048 × 2.048 |
| Cielo despejado | 4.096 × 1.024 | 2.048 × 512 |
| Cielo cubierto | 4.096 × 1.024 | 1.024 × 256 |

El grupo de alta calidad ocupa unos 20,9 MB en disco y el reducido unos 2,25 MB. El consumo de memoria gráfica es superior al tamaño comprimido. Se selecciona el conjunto reducido en modo ligero, en equipos con un máximo de textura inferior a 4.096 px, con 4 GB o menos de memoria publicada por el navegador o en pantallas táctiles con el lado corto inferior a 820 px.

Los mapas de firme almacenan altura, reflectancia con oclusión y rugosidad en los canales R, G y B. Se muestrean en espacio lineal. La capa de rodadura suma huellas, pasadas de asfaltado, pintura y juntas. El sol, los cristales de los boxes, el agua y las zonas de brillo del asfalto comparten la orientación del cielo. El estado de lluvia modula el brillo y la iluminación.

El orden de dibujo permite que la GPU descarte los fragmentos ocultos antes de calcular el material del terreno o del cielo. Se dibujan primero el asfalto y los objetos opacos, seguidos de los arcenes de hierba, la malla del terreno y el cielo a profundidad máxima. Ante un empate de profundidad se conserva el firme. Las redes, el agua pulverizada y los demás elementos transparentes se componen después.

La resolución de las texturas es independiente de la resolución de salida. La carrera adapta el lienzo hasta 2,11 millones de píxeles. El modo ligero limita el lienzo a 670.000 píxeles y desactiva las sombras dinámicas. Los recursos a 4K mantienen su detalle en los primeros planos incluso cuando baja la resolución de salida. Solo el estudio con tiempo fijo puede solicitar un lienzo de 3.840 × 2.160.

La planta, el relieve y la textura exterior derivan de PNOA 2024, MDT05 y MDT25 bajo licencia CC BY 4.0 de [scne.es](https://www.scne.es/). Las superficies y los cielos proceden de recursos CC0 de [Poly Haven](https://polyhaven.com/license). Conserva los [créditos y modificaciones](../public/credits/valencia.txt) y el crédito visible en las capturas distribuidas.

## Capturas y comprobaciones

- [Estudio de fotografía](http://127.0.0.1:5187/tools/valencia/fotos.html). Selecciona una serie, el encuadre y la resolución. **Salida de carrera** permite ver de perfil cómo se recogen las botas. **Fotografiar** prepara un JPG y **Hoja de contactos** reúne las tomas de la serie. **Medir 90 cuadros** mide esa vista fija después del calentamiento.
- [Exportador de vídeo](http://127.0.0.1:5187/tools/valencia/captura.html). Ofrece un resumen de 45 s, un recorrido de detalle de 42 s, una salida de 21 s con el semáforo de carrera y una vuelta a bordo. Usa [UHD](http://127.0.0.1:5187/tools/valencia/captura.html?uhd) para 3.840 × 2.160 o añade `pianos=2015` para cambiar la pintura. El navegador debe admitir WebCodecs y H.264 en la resolución elegida. En equipos con poca memoria conviene usar 1.920 × 1.080.
- `tools/valencia/session.js` define las cámaras, cortes y dorsales ficticios de los montajes. **Exportar** compone cada fotograma del juego a un tiempo fijo y **Guardar MP4** descarga una pista de vídeo sin audio a 60 fps. El tiempo de cálculo depende de la GPU y del codificador.

Desde la raíz, ejecuta las pruebas con Node y comprueba la compilación.

```powershell
$env:VALENCIA_VISIBILIDAD="1"
node --test tests/valencia.test.mjs tests/adaptive.test.mjs
node --test tests/*.test.mjs
npm run build
```

La variable activa muestreo más denso de posiciones, apoyo de las ruedas y cámaras en recta, curvas y boxes. Las pruebas también cubren lluvia, parrilla, adelantamientos, entrada y salida de boxes, caídas, referencia temporal, semáforos, recursos ausentes y dimensiones reales de los WebP.

Para repetir el barrido de cámaras más largo, cambia el valor a `$env:VALENCIA_VISIBILIDAD="total"` antes de ejecutar la prueba de Valencia. Recorre la vuelta cada metro en formato horizontal y cada tres metros en vertical con las cámaras de TV, seguimiento y a bordo. También comprueba la táctica y 24 ángulos de detalle cada 23 m, y todas esas vistas metro a metro al pasar por boxes. Este modo realiza 45.399 comprobaciones de línea de visión, además de las específicas de los pórticos. Desde las 22 casillas se comprueba la visibilidad de las diez lentes y de tres puntos del reloj de salida, con otros 286 rayos.
