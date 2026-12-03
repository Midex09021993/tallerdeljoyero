# FADILAB VIEWPORT — Estándar reutilizable

## Decisión
El módulo gráfico Three.js compartido por los laboratorios se denomina **FADILAB VIEWPORT**. Su nombre técnico es `FadilabViewport3D`.

Este estándar se limita al viewport 3D. No renombra FADILAB ni sustituye la estructura pedagógica de cada laboratorio.

## Fuente de referencia de navegación
La referencia funcional obligatoria es el laboratorio de navegación de la Sesión 01, implementado en:

- `src/components/aula/RhinoViewportTrainer3D.tsx`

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

## Controles visuales comunes
- Cuadrícula configurable.
- Ejes X rojo, Y verde, Z azul.
- Encuadre/restablecimiento de cámara.
- Visualización alámbrica/sombreada cuando la geometría lo permita.
- Orientación Z-up compatible con Rhino.
- ResizeObserver, limpieza de recursos GPU y renderizado sin bucles permanentes innecesarios.

## Arquitectura
El viewport proporciona navegación, cámara, cuadrícula y controles visuales. Cada laboratorio conserva la propiedad de su escena, geometría, ejercicios, selección, evaluación y progreso. Los cambios en el viewport compartido no deben modificar la geometría de los archivos 3DM ni el motor óptico protegido de AURUM RENDER.

## Implementación inicial
- Plantilla de referencia: `src/components/aula/GeometryLabViewport3D.tsx`
- Integración inicial: Geometry Lab de Sesión 02 dentro de `src/routes/_authenticated/aula-formacion.tsx`
- Fuente de gestos: `RhinoViewportTrainer3D.tsx` de Sesión 01.
