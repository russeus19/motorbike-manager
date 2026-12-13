# Gradas 3D de Motorbike Manager

## Usar el editor

Abre **Gradas-3D.html** en un navegador con WebGL 2. El archivo incluye el catálogo y los 27 trazados. Funciona sin conexión. Si el navegador bloquea WebGL, seguirás viendo las miniaturas y podrás editar el plano.

1. Elige un circuito y pulsa **Ver en 3D**. Elige el modelo para la próxima grada y pulsa **Aplicar**.
2. En **Seguir pista**, marca dos puntos del asfalto. La primera fila sigue el tramo corto entre ellos, incluso si pasa por meta. Con **Recta**, marca directamente los dos extremos de la primera fila.
3. Ajusta la separación y el lado. Comprueba hacia dónde apuntan las flechas. Revisa los avisos de proximidad a la pista o a los boxes.
4. Selecciona la grada y pulsa **Ver en 3D**. Alterna entre **Grada** y **En pista**. Arrastra para girar, usa la rueda o dos dedos para acercar, y mueve el plano con dos dedos o Mayús y arrastre. La flecha circular restablece la vista.
5. Ajusta filas, altura en metros, ocupación, color y publicidad. Cambiar de modelo carga sus valores iniciales y conserva la ocupación. **Cancelar** descarta los cambios del visor. **Aplicar** los guarda en la grada seleccionada.
6. Pulsa **+ Grada** para añadir otra. **Exportar JSON** descarga todos los circuitos editados en un solo archivo. Guarda una copia. El almacenamiento del navegador puede variar al mover el HTML o cambiar de dispositivo. **Abrir** recupera los formatos 1, 2 y 3. Importa tu plano anterior antes de ampliar un diseño existente.

El visor muestra carteles de ejemplo. En carrera se utilizan los patrocinadores disponibles en la parrilla. La posición de los boxes en el plano es orientativa porque en el juego cambia con el zoom. Las gradas manuales conservan las coordenadas elegidas. Comprueba los espacios a ambos lados de la meta antes de exportar.

## Integrar en la rama de carrera 3D

El ZIP de actualización incluye el editor listo para abrir en la raíz y los archivos modificados desde `849e940` de `feature/live-race-3d`. Utiliza esa rama o una copia de trabajo compatible. Si hay cambios posteriores en un archivo, integra sus diferencias para conservarlos. Los módulos antiguos `motorcycle.js` y `racingSuit.js` se pueden borrar tras aplicar la actualización.

- Para usar tu diseño, coloca **gradas.json** en `src/data/gradas.json` y reinicia Vite o vuelve a compilar. El HTML se usa por separado, sin añadirlo a la interfaz de carrera.
- Cada circuito con un plano válido utiliza solo sus gradas manuales. En los demás se mantiene la distribución automática. Las guías grises del mapa son orientativas y quedan fuera de la exportación.
- El editor incluye los planos disponibles al compilarlo. Si ya hay cambios guardados en el navegador para un circuito, se conservan. Puedes restaurar la versión del ZIP con **Abrir** y el archivo `src/data/gradas.json`.
- En Jerez se han incorporado las siete gradas del plano. El zoom cambia la separación del carril de boxes. En seguimiento se oculta temporalmente una grada si se interpone entre la cámara y el piloto. Al despejarse la vista vuelve a aparecer en sus coordenadas originales.

## Desarrollo

Con las dependencias del proyecto instaladas, ejecuta desde la raíz del repositorio

```sh
node tools/gradas/build.mjs
node --test tests/*.test.mjs
npm run build
```

El primer comando genera `tools/gradas/Gradas-3D.html`. La carrera y el editor comparten la geometría de las gradas, las bandas publicitarias y la pista. Las miniaturas en `tools/gradas/thumbs/` son capturas de los modelos con sus valores iniciales.
