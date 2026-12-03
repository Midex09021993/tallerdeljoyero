# FADILAB VIEWPORT — Estándar reutilizable

## Decisión
El módulo gráfico Three.js compartido por los laboratorios se denomina **FADILAB VIEWPORT**. Su nombre técnico es `FadilabViewport3D`.

Este estándar se limita al viewport 3D. No renombra FADILAB ni sustituye la estructura pedagógica de cada laboratorio.

## Fuente de referencia de navegación
El motor compartido canónico vive en:

- `src/components/aula/FadilabViewport3D.tsx`

El laboratorio de navegación de Sesión 01 conserva el import histórico mediante un adaptador de compatibilidad:

- `src/components/aula/RhinoViewportTrainer3D.tsx`

Los laboratorios deben importar directamente `FadilabViewport3D`. El adaptador histórico no debe contener una implementación gráfica propia.

No se debe reemplazar su comportamiento por los controles predeterminados de OrbitControls. Se deben conservar sus convenciones de navegación tipo Rhino.

## Gestos que debe respetar el viewport
En la vista de perspectiva:

- Botón izquierdo: queda libre para seleccionar objetos o puntos; no orbita la cámara.
- Botón derecho: orbita alrededor del objetivo.
- Mayús + botón derecho: desplaza cámara y objetivo en paralelo.
- Ctrl + botón derecho: zoom/dolly.
- Rueda: zoom hacia el cursor.
- Botón derecho: suprimir menú contextual del navegador durante la navegación.
- Mantener captura de puntero durante el desplazamiento manual para evitar interrupciones del gesto.
- En pantallas táctiles, conservar los gestos multitáctiles de OrbitControls y evitar el scroll accidental dentro del viewport.

En vistas ortográficas, cuando un laboratorio las incorpore:

- Botón izquierdo: reservado para selección.
- Botón derecho: desplazamiento.
- Ctrl + Mayús + botón derecho: órbita temporal.
- Rueda: zoom.

## Selección común tipo Rhino
Todos los laboratorios que utilicen FADILAB VIEWPORT deben compartir estas reglas:

- Clic izquierdo: seleccionar el objeto o punto bajo el cursor.
- Arrastrar de izquierda a derecha: selección por ventana (azul); solo entran elementos completamente contenidos en el rectángulo.
- Arrastrar de derecha a izquierda: selección por captura (verde); entran elementos cuyos límites proyectados intersectan el rectángulo.
- Ctrl + clic: alternar un elemento en la selección sin perder el resto.
- Ctrl + arrastre: añadir los elementos encontrados a la selección actual.
- Esc: cancelar el rectángulo de selección activo sin alterar la selección anterior.
- La selección debe tener realimentación visual y mostrar cuántos elementos están seleccionados.
- Cada escena registra explícitamente qué objetos son seleccionables; ejes, cuadrícula, etiquetas y ayudas no participan.

La selección pertenece al viewport compartido, no a cada ejercicio. Cada laboratorio decide qué geometrías expone como seleccionables, mientras FADILAB VIEWPORT gestiona los gestos, la ventana/captura y la realimentación común.

## Controles visuales comunes
- Cuadrícula configurable.
- Ejes X rojo, Y verde, Z azul.
- Encuadre/restablecimiento de cámara.
- Visualización alámbrica/sombreada cuando la geometría lo permita.
- Orientación Z-up compatible con Rhino.
- ResizeObserver, limpieza de recursos GPU y renderizado sin bucles permanentes innecesarios.

## Arquitectura
El viewport proporciona navegación, cámara, cuadrícula, selección por clic/ventana/captura y controles visuales. Cada laboratorio conserva la propiedad de su escena, geometría, ejercicios, evaluación y progreso; solo marca los objetos que pueden seleccionarse. Los cambios en el viewport compartido no deben modificar la geometría de los archivos 3DM ni el motor óptico protegido de AURUM RENDER.

## Implementación inicial
- Plantilla de referencia: `src/components/aula/GeometryLabViewport3D.tsx`
- Integración inicial: Geometry Lab de Sesión 02 dentro de `src/routes/_authenticated/aula-formacion.tsx`
- Fuente de gestos: `RhinoViewportTrainer3D.tsx` de Sesión 01.
