# Jerez en 3D

Este piloto solo se activa cuando el identificador de circuito es `jerez`. La vista 2D y los resultados de la simulación del mánager conservan su modelo. La escena nueva se carga al abrir la vista 3D de Jerez o entrar en la prueba.

## Cómo probarlo

Con Node y las dependencias del proyecto instaladas, abre **Probar Jerez.cmd** o ejecuta `npm run dev -- --host 127.0.0.1 --port 5187` desde la carpeta del proyecto. Si Vite elige otro puerto, usa el que muestre en la terminal.

- [Vuelta de exhibición](http://127.0.0.1:5187/?jerez) con los 22 pilotos de la base del juego. Empieza en pausa, en la recta de meta.
- [Vuelta a bordo en solitario](http://127.0.0.1:5187/?jerez&cam=onboard&solo&play) sin público. Las cámaras y las motos se calculan en 3D en cada fotograma.
- [Salida con el grafismo del juego](http://127.0.0.1:5187/?jerez&carrera) con semáforos y tres vueltas de exhibición. El botón **Carrera** inicia esta prueba con el piloto y las condiciones seleccionadas. La cruz regresa al visor.
- [Primer plano del dorsal 93](http://127.0.0.1:5187/?jerez&cam=detail&angulo=-112&piloto=93&t=97) en la recta. Desliza **Girar cámara** para ver el otro lateral.
- [Lluvia en la curva 11](http://127.0.0.1:5187/?jerez=11&lluvia) y [TV en la última horquilla](http://127.0.0.1:5187/?jerez=13&cam=tv).

El visor no abre ni guarda una partida. Usa tiempos y diferencias de ejemplo sobre el motor de trayectorias del juego. En solitario se usa la trazada libre. Con la parrilla completa, el tráfico desplaza a los pilotos durante el giro. La vuelta de prueba dura 100 s y se repite. El interruptor de lluvia del visor permite comparar la misma posición en seco y mojado. La prueba con la interfaz de carrera usa 110 s en mojado. Las velocidades e inclinaciones del visor son estimaciones visuales. El cronómetro de la referencia de vídeo es independiente.

Dentro de una partida, selecciona **3D**, elige un piloto y pulsa **Tiempo real** o selecciona **1:1** en las velocidades. El habitual **x1** del mánager comprime cada vuelta en seis segundos. La cámara general y la táctica muestran los dorsales. Las demás dejan la pista despejada. **Detalle** permite girar alrededor de la moto seleccionada en plena carrera.

### Mandos de la vuelta de exhibición

| Tecla o control | Acción |
|---|---|
| P | Reproducir o pausar |
| 1, 2, 3, 4, 5 y 6 | Seguimiento, a bordo, TV, táctica, general y detalle |
| Flechas izquierda y derecha | Retroceder o avanzar medio segundo. Con Mayús, cinco segundos |
| H o doble clic en la pista | Mostrar u ocultar los mandos |
| L | Alternar resolución automática y modo ligero sin sombras dinámicas |
| F | Mostrar FPS, resolución interna, llamadas de dibujo y tiempo de CPU |
| Números de la barra de progreso | Saltar a la aproximación de cada curva |
| Nombre del piloto | Seleccionar otra moto |

Los enlaces aceptan `?jerez=1` hasta `?jerez=13`, `&t=32.7` para abrir la vuelta en un segundo concreto, `&m=58` para indicar una estación en metros desde meta, `&piloto=63` para un dorsal y `&cam=follow`, `onboard`, `tv`, `tactical`, `general` o `detail`. La vista de detalle acepta `&angulo=` entre −180 y 180 grados. Las opciones `&solo`, `&lluvia`, `&play`, `&limpio`, `&ligero` y `&stats` se pueden combinar. El visor necesita WebGL 2.

## Puntos de comparación

| Vídeo de Alex Lowes | Vista del piloto | Referencias visuales |
|---|---|---|
| [0:11](https://youtu.be/BxGieCeoT8s?t=11) | [Expo 92](http://127.0.0.1:5187/?jerez=1&cam=onboard&solo) | Subida de la recta, paso del azul de boxes al piano, giro a la derecha |
| [0:21](https://youtu.be/BxGieCeoT8s?t=21) | [Antes de Michelin](http://127.0.0.1:5187/?jerez&cam=onboard&solo&m=472) | Paso bajo la cercha de publicidad |
| [0:25](https://youtu.be/BxGieCeoT8s?t=25) | [Michelin](http://127.0.0.1:5187/?jerez&cam=onboard&solo&m=607) | Carpas y cambio de dirección |
| [0:42](https://youtu.be/BxGieCeoT8s?t=42) | [Sito Pons](http://127.0.0.1:5187/?jerez=5&cam=onboard&solo) | Piano de entrada, ladera exterior y rasante |
| [0:55](https://youtu.be/BxGieCeoT8s?t=55) | [Recta larga](http://127.0.0.1:5187/?jerez&cam=onboard&solo&m=1860) | Bajada, pórtico y carteles de frenada |
| [1:01](https://youtu.be/BxGieCeoT8s?t=61) | [Dani Pedrosa](http://127.0.0.1:5187/?jerez=6&cam=onboard&solo) | Horquilla y escapatoria de grava |
| [1:40](https://youtu.be/BxGieCeoT8s?t=100) | [Álex Crivillé](http://127.0.0.1:5187/?jerez=11&cam=onboard&solo) | Mosaico azul de butacas y franja roja superior |
| [1:56](https://youtu.be/BxGieCeoT8s?t=116) | [Salida de Lorenzo](http://127.0.0.1:5187/?jerez&cam=onboard&solo&m=4125) | Torre, pórtico y franja verde |
| [1:59](https://youtu.be/BxGieCeoT8s?t=119) | [Tribuna de meta](http://127.0.0.1:5187/?jerez&cam=onboard&solo&t=97.2) | Bloques azules y blancos a la derecha, con pilares y palco acristalado al fondo |
| [2:02](https://youtu.be/BxGieCeoT8s?t=122) | [Ovni](http://127.0.0.1:5187/?jerez&cam=onboard&solo&m=45) | Dirección de carrera, soportes perforados, línea a cuadros y pasarela de boxes |

## Qué se ha modelado

- La [tribuna de meta](https://album.mediaset.es/eimg/2026/05/26/imagen-del-circuito-de-jerez-angel-nieto-16-9-aspect-ratio-default-1043771_da39.jpg) tiene once tramos alternos de asientos azules y blancos, una galería posterior acristalada con visera corta y una planta inferior con persianas. Las 3.146 butacas usan una misma geometría instanciada.
- La [grada de Álex Crivillé](https://newsgpcdn.vshcdn.net/i/images/2384/jerez-cirucit-1_f.jpg) tiene 6.864 butacas en el modelo. El color de cada una se calcula a partir de su fila y columna. La frase «CIRCUITO DE JEREZ» está en las filas inferiores. Encima del pasillo hay un grupo de butacas rojas. El modo en solitario oculta el público y conserva todas las butacas. Medidas, reparto y cantidades corresponden a esta recreación visual. El aforo real puede diferir.
- La moto de primer plano añade piezas de los frenos, el basculante, los conductos de refrigeración, el escape y las alas. Los perfiles de carenado por fabricante, los colores y los gráficos de los cascos son interpretaciones del equipo. Las motos siguen compartiendo los ejes y los puntos de contacto del prototipo base. La rotulación de los dos patrocinadores sigue los laterales sin invadir las tomas de aire. La visera, la cúpula, el tejido del mono y la goma de los slicks responden de forma distinta a la luz.
- En la vista 3D de Jerez se elige entre tres niveles de detalle según la cámara, la distancia y el piloto seleccionado. El modo ligero prescinde del nivel más alto y de las sombras dinámicas. La sombra de la moto sigue el movimiento de las ruedas, la inclinación y la postura de frenada.
- La grava, las lomas de caliza, los árboles, los cristales y los interiores de boxes combinan texturas del juego y materiales generados localmente. La vista de Jerez espera a que se carguen las seis texturas base antes de dibujar el primer fotograma. Si falla una, usa un color de reserva. El césped y el matorral se distribuyen sobre el relieve. El control de posición impide que árboles y rocas invadan la escapatoria del tramo más cercano.

## Exportar una grabación local

Con Vite en marcha, abre el [exportador de Jerez](http://127.0.0.1:5187/tools/jerez/captura.html) en un navegador con WebCodecs y H.264. Selecciona el montaje y comprueba el encuadre con el control **Fotograma**. Pulsa **Exportar** y mantén la pestaña visible. Al terminar, pulsa **Guardar MP4**. El vídeo se genera localmente a 1280 × 720 y 60 fotogramas por segundo sin audio. El tiempo de exportación depende del equipo. No se captura el escritorio ni se requiere acceso a la cámara o al micrófono.

| Montaje | Duración | Tomas |
|---|---|---|
| Motos y tribunas | 42 s | Dorsal 93, meta desde 4,8 s, Crivillé desde 10 s, acercamiento a las butacas desde 15,8 s, dorsales 73, 72, 37 y 63, y recta desde el aire |
| Resumen | 43 s | Seguimiento, cámara a bordo, TV y detalle, con la última horquilla en mojado |
| Vuelta a bordo | 100 s | Vuelta completa en solitario con las gradas vacías |

Los primeros planos de los pilotos van a cámara lenta para ver los movimientos, con la velocidad de la simulación en el grafismo. Al exportar, la resolución interna se mantiene estable y la lluvia sigue el tiempo de cada fotograma. El exportador lee los colores RGBA del lienzo ya compuesto y prueba primero el codificador H.264 por software. El juego en directo conserva su ajuste automático de resolución.

## Comparar dos vídeos

Con Vite en marcha, abre el [comparador de vueltas](http://127.0.0.1:5187/tools/jerez/comparar.html). Elige el vídeo completo de referencia de Lowes de 2:07 y el archivo **Vuelta a bordo** de 1:40 generado por el exportador. El navegador los reproduce localmente y el repositorio no incluye ninguna grabación.

Hay 37 correspondencias temporales aproximadas. El reloj del juego marca el ritmo y la velocidad de la referencia se ajusta por tramos. Puedes comparar en paralelo, superponer las vistas y mover el separador, o elegir una de las seis referencias visuales. **Ver este punto en 3D** abre el visor en pausa en el mismo segundo. Las flechas permiten avanzar y retroceder un cuarto de segundo.

## Datos, alcance y créditos

- Obra derivada de **MDT05 y PNOA-MA © Instituto Geográfico Nacional · CC BY 4.0 scne.es**. Servicios del [Sistema Cartográfico Nacional](https://www.scne.es/) consultados el 17 de diciembre de 2026 bajo [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). [Ortofotos PNOA](https://pnoa.ign.es/pnoa-imagen/ortofotos-pnoa-maxima-actualidad) y [servicio de elevaciones](https://datos.gob.es/es/catalogo/e0dat0002-wcs-de-modelos-digitales-del-terreno-de-espana1). Se digitalizó el eje sobre la ortofoto y se derivaron elevaciones y clases de superficie. La malla de terreno y las alturas se suavizaron para evitar escalones. La ortofoto del IGN se proyecta en el paisaje distante y se funde con la malla modelada cerca de la pista. [Condiciones de uso de los datos](https://www.ign.es/resources/licencia/Condiciones_licenciaUso_IGN.pdf).
- [Ficha del Circuito de Jerez](https://circuitodejerez.com/circuito/) y [actuaciones en escapatorias](https://circuitodejerez.com/2025/04/23/el-gran-premio-de-espana-2025-estrena-grandes-novedades-a-la-altura-de-su-40-aniversario/). Las estaciones se expresan sobre 4.423 m de longitud de referencia. El eje digitalizado mide aproximadamente 4.451 m. El recorrido oficial y la trayectoria individual de una moto difieren.
- [Vuelta a bordo facilitada por el usuario](https://youtu.be/BxGieCeoT8s). Solo se usó como referencia. El juego no incluye fotogramas ni sonido del vídeo.
- Edificios, grada, mobiliario, árboles, señalización, pianos, anchuras y escapatorias se modelan por aproximación. El peralte y las medidas de detalle siguen pendientes de un levantamiento específico. El aspecto de los anuncios depende de los equipos del juego. El perfil vertical se aplica a la representación 3D. No modifica la física ni la clasificación.

## Reproducir los datos y verificar

El directorio `src/components/race3d/jerez/` contiene las cotas en `survey.json` y la ortofoto original en `pnoa-jerez.jpg`. El juego los carga desde el propio proyecto. Solo hace falta Python con NumPy, SciPy y Pillow si se quiere regenerar. Los dos recortes de entrada usan ETRS89 / UTM 30N (EPSG 25830). Guarda las respuestas originales en la misma carpeta.

1. [Elevación MDT05 en GeoTIFF](https://servicios.idee.es/wcs-inspire/mdt?SERVICE=WCS&VERSION=2.0.1&REQUEST=GetCoverage&COVERAGEID=Elevacion25830_5&SUBSET=x%28227700,230500%29&SUBSET=y%284065500,4068000%29&FORMAT=image/tiff) como `elev.tif` (560 × 500).
2. [Ortofoto PNOA-MA](https://www.ign.es/wms-inspire/pnoa-ma?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&LAYERS=OI.OrthoimageCoverage&STYLES=&CRS=EPSG:25830&BBOX=228000,4065900,230200,4067700&WIDTH=2200&HEIGHT=1800&FORMAT=image/jpeg) como `aerea.jpg` (2200 × 1800). Puedes usar la copia incluida como `aerea.jpg`. El mosaico de máxima actualidad puede cambiar con nuevos vuelos.
3. Ejecuta `python tools/jerez/survey.py RUTA_DE_LOS_RECORTES` para generar las 1.080 estaciones y el terreno a intervalos de 10 m.
4. Ejecuta `node --test tests/*.test.mjs` y `npm run build` para verificar el juego. Las pruebas comprueban los colores y cantidades de butacas, la posición de las plantas y las rocas y el contacto de los dos neumáticos en los tres niveles de detalle. La prueba de la cámara de detalle recorre 30 ángulos de las 22 motos en la parrilla y verifica el encuadre y la distancia al muro en cuatro tamaños de pantalla. La prueba de visibilidad cubre tres tamaños de pantalla y el paso por los cuatro pórticos en las cámaras de seguimiento, táctica y TV.
5. Para comprobar también la visual de las cámaras fijas de TV a cada metro de la vuelta, define `JEREZ_VISIBILIDAD=1` antes de ejecutar `node --test tests/jerez.test.mjs`. La prueba usa las mallas del circuito y la posición del piloto de referencia.
