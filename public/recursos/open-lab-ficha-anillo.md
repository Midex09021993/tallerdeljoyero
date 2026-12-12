# FADILAB · Open Lab
## Ficha de práctica: estructura básica de un anillo

**Objetivo:** reconocer las dimensiones principales que describen un anillo antes de modelarlo en CAD.

### 1. Identifica las dimensiones

- **Diámetro interior (mm):** dimensión de la abertura del anillo.
- **Ancho del aro (mm):** dimensión de banda medida de un borde lateral al otro.
- **Espesor de sección (mm):** dimensión del material desde la superficie interior hasta la exterior, en la sección elegida.

> Las medidas del simulador son un ejercicio didáctico. No constituyen una recomendación de fabricación ni verifican tolerancias, talla comercial o resistencia mecánica.

### 2. Antes de modelar

1. Confirma la unidad del archivo: milímetros.
2. Define el diámetro interior según la talla que se haya especificado para el proyecto.
3. Decide el ancho del aro y el espesor de sección.
4. Comprueba que el perfil sea coherente y que no existan autointersecciones.
5. En Rhino, construye la geometría con las herramientas que correspondan y valida el sólido antes de exportar.

### 3. Comandos que conviene reconocer

- `Circle`: crea un círculo.
- `Curve`: crea una curva mediante puntos de control.
- `ExtrudeCrv`: extruye una curva.
- `Revolve`: genera una forma mediante revolución de un perfil alrededor de un eje.
- `ShowEdges`: ayuda a revisar bordes desnudos o no-manifold según el caso.

### 4. Lista de revisión

- [ ] El documento está en milímetros.
- [ ] El diámetro interior corresponde a la especificación del ejercicio.
- [ ] El ancho y el espesor están definidos.
- [ ] El modelo no presenta aberturas no deseadas.
- [ ] El archivo se guarda con un nombre identificable.

### 5. Preguntas de autoevaluación

1. ¿Qué dimensión describe la abertura del anillo? **Diámetro interior.**
2. ¿Qué dimensión describe la banda de un borde lateral al otro? **Ancho del aro.**
3. ¿Un simulador visual sustituye la comprobación del sólido en Rhino? **No.**

**Importante:** esta ficha es material didáctico original de FADILAB. No reproduce páginas ni ilustraciones de manuales de terceros.
