# AURUM ASSISTANT — Arquitectura inicial de WhatsApp y conocimiento por catálogo

**Estado:** propuesta técnica documentada; no implementada.
**Rama objetivo:** `main`.
**Alcance de esta fase:** arquitectura y decisiones de diseño. No crea tablas, migraciones, Edge Functions, credenciales ni conexiones con Meta.

## 1. Objetivo

AURUM ASSISTANT permitirá que cada joyería atienda consultas de clientes por su propio número de WhatsApp Business. Las respuestas se basarán en el catálogo y la información comercial que esa joyería haya cargado en AURUM LAB. AURUM CONECT se conserva como integración CAD/3D existente y se incorpora al recorrido comercial cuando el cliente necesite conocer o visualizar una pieza.

El sistema será multi-tenant: una conversación, número, producto, regla comercial o documento de conocimiento siempre estará asociado a un único `participante_id`. Nunca se mezclará información entre joyerías.

## 1.1 Papel de AURUM CONECT (integración existente)

AURUM CONECT se reutiliza como el puente de diseño CAD que ya existe entre Rhino 7/8, AURUM LAB y AURUM RENDER. No se reemplaza ni se duplica.

Capacidades confirmadas en el código actual:
- Complemento nativo para Rhino 7 y Rhino 8.
- Selección y copia de geometría desde Rhino a un archivo temporal `.3dm`.
- Canal local efímero en loopback (`127.0.0.1`), con token aleatorio, caducidad de 3 minutos y transferencia de un solo uso.
- Apertura de AURUM RENDER en WebView2 y recepción del diseño desde el flujo autenticado.
- No almacena credenciales de AURUM LAB dentro de Rhino.

**Cómo encaja con AURUM ASSISTANT:** AURUM CONECT no es un gateway de WhatsApp ni un servidor de webhooks. Su función es aportar el flujo CAD/3D. AURUM ASSISTANT podrá explicar cómo usar AURUM CONECT, orientar al cliente a abrir el visor o catálogo y, en una fase posterior, enlazar una pieza ya publicada en el catálogo con el modelo 3D que la joyería haya decidido compartir. No debe recibir geometría CAD, archivos locales ni tokens de transferencia como contexto de conversación.

**Separación de responsabilidades:**
- AURUM CONECT: Rhino → transferencia local segura → AURUM RENDER.
- AURUM CATÁLOGO: publicación de productos y modelos compartibles.
- AURUM ASSISTANT: atención y respuestas comerciales por canal autorizado.
- WhatsApp Cloud API: transporte oficial de mensajes y webhooks.

No se modifica el complemento de Rhino ni el motor protegido de AURUM RENDER como parte de esta arquitectura.

## 2. Arquitectura lógica

```text
Cliente de la joyería
        |
        v
WhatsApp Business Platform (Cloud API)
        |
        | webhook HTTPS firmado por Meta
        v
Edge Function: aurum-assistant-whatsapp-webhook
        |
        | validar firma, tenant, idempotencia y guardar evento
        v
Cola persistente de mensajes (Supabase)
        |
        v
Edge Function: aurum-assistant-process-message
        |
        +--> Resolver canal -> participante_id
        |
        +--> Motor de conocimiento por participante
        |      +--> catalogo_configuracion
        |      +--> catalogo_productos publicados
        |      +--> catalogo_colecciones publicadas
        |      +--> preguntas frecuentes y políticas propias
        |
        +--> Motor de respuesta determinista (MVP)
        |      +--> coincidencia de producto/categoría
        |      +--> precio y moneda registrados
        |      +--> disponibilidad solo si existe dato fiable
        |      +--> derivación humana si falta información
        |
        v
Adaptador WhatsApp Cloud API
        |
        v
Respuesta al cliente / derivación a la joyería

Panel AURUM LAB
  -> conexión del canal, instrucciones, FAQ, horarios,
     conversaciones, pausa y transferencia a persona
```

## 3. Integración con el catálogo existente

La fuente inicial de verdad será el modelo actual:

- `catalogo_configuracion`: nombre público, descripción y WhatsApp configurado.
- `catalogo_productos`: nombre, código, categoría, descripción, imágenes, precio desde, moneda y estado publicado.
- `catalogo_colecciones`: nombre, descripción y estado publicado.
- `catalogo_productos_colecciones`: relación de productos y colecciones.

Reglas:
1. Consultar exclusivamente registros del `participante_id` resuelto desde el canal de WhatsApp; nunca aceptar ese identificador desde el mensaje entrante.
2. Responder solo con productos publicados y catálogo visible.
3. No mostrar datos internos, borradores, productos no publicados ni información de otras joyerías.
4. No afirmar stock, plazo, material, talla, garantía, envío o personalización si esos datos no están cargados y confirmados.
5. Si `precio_desde` es nulo, indicar que el precio debe confirmarse con la joyería; no inventar ni estimar.
6. Los enlaces de producto se construirán con el host canónico validado del catálogo, no con un dominio arbitrario enviado por el cliente.

## 4. Componentes propuestos

### 4.1 Conexión WhatsApp por joyería

Tabla propuesta: `aurum_assistant_channels`

Campos conceptuales:
- `id`, `participante_id`
- `provider` (inicialmente `meta_whatsapp_cloud`)
- `waba_id`, `phone_number_id`, `display_phone_number`
- `status` (pending, active, paused, disconnected)
- `access_token_ciphertext` (token cifrado; nunca texto plano)
- `token_expires_at`, `connected_at`, `created_at`, `updated_at`

Restricciones:
- `phone_number_id` único.
- Una joyería solo administra sus propios canales.
- Tokens y secretos nunca se envían al navegador, logs, respuestas ni tablas legibles por `anon`.
- Cifrado autenticado en servidor con clave maestra guardada como secreto de Edge Functions. Rotación y revocación previstas.
- Incorporación mediante el flujo oficial de Meta Embedded Signup/OAuth y consentimiento del propietario del número. No pedir ni almacenar contraseñas de Facebook.

### 4.2 Conocimiento y reglas comerciales

Tabla propuesta: `aurum_assistant_knowledge`

- `id`, `participante_id`
- `kind`: faq, shipping, returns, warranty, payment, customization, business_profile, tone
- `title`, `content`, `enabled`, `updated_at`

El propietario podrá cargar preguntas frecuentes, horarios, medios de pago, entregas, cambios, garantías y pautas de tono. Solo se utilizará conocimiento habilitado de esa joyería.

Para el MVP no se necesita embeddings ni una base vectorial: búsqueda textual/por términos sobre productos y FAQ es más económica, fácil de auditar y suficiente para validar la utilidad. Una recuperación semántica podrá añadirse después si las consultas reales lo justifican.

### 4.3 Conversaciones y mensajes

Tablas propuestas:
- `aurum_assistant_conversations`: canal, `participante_id`, identificador externo del contacto, estado (bot, human, closed), última actividad y asignación.
- `aurum_assistant_messages`: conversación, ID de mensaje de Meta, dirección, tipo, texto normalizado, estado de procesamiento, timestamps y respuesta asociada.
- `aurum_assistant_webhook_events`: identificador externo único, payload mínimo necesario, estado y timestamps; retención limitada.

Los identificadores de Meta y el contenido de conversaciones son datos sensibles. Aplicar RLS estricta, minimización, retención configurable y controles de exportación/borrado. No registrar tokens ni payloads completos en logs.

## 5. Flujo de mensajes

1. Meta envía el webhook.
2. La Edge Function valida el challenge de verificación y, para POST, verifica la firma HMAC de Meta sobre el cuerpo original.
3. Se extrae `phone_number_id` y se resuelve el canal activo y su `participante_id` en servidor.
4. Se valida idempotencia con el ID de mensaje externo; eventos repetidos no generan respuestas duplicadas.
5. Se persiste el evento y se responde rápidamente a Meta con HTTP 200.
6. Un procesador obtiene el evento pendiente y consulta solo el catálogo/conocimiento de ese participante.
7. El motor construye una respuesta basada en hechos recuperados y registra qué fuentes utilizó.
8. El adaptador envía la respuesta a través de Cloud API y guarda el estado de entrega.
9. Si la consulta no se puede contestar con certeza, se solicita aclaración o se deriva a una persona.

Los webhooks de estado (sent, delivered, read, failed) actualizan el estado del mensaje, sin disparar una nueva respuesta.

## 6. Motor de respuesta seguro

**Primera versión sin generación libre obligatoria.** Reglas y plantillas consultan los datos reales:
- búsqueda por nombre, referencia, categoría y colección;
- máximo de resultados por respuesta;
- resumen de producto con precio/moneda solo cuando están registrados;
- enlaces al producto público;
- pregunta aclaratoria cuando hay varios resultados;
- fallback: “No tengo ese dato confirmado. Puedo pasar tu consulta al equipo”.

Una IA generativa podrá redactar de forma más natural en una fase posterior, pero recibirá únicamente fragmentos recuperados de ese participante y tendrá prohibido inventar datos. El motor de políticas y permisos permanece fuera del modelo. La IA no ejecutará acciones de escritura ni prometerá reservas, descuentos o disponibilidad.

## 7. Transferencia a persona

Estados mínimos:
- `bot_active`
- `human_requested`
- `human_active`
- `closed`

Cuando el cliente pide una persona, el bot deja de responder automáticamente hasta que el operador reactive el modo automático. El panel debe mostrar claramente quién tiene el control. El propietario también podrá pausar el asistente en cualquier momento.

## 8. Seguridad y privacidad

- Aislamiento multi-tenant por `participante_id` y RLS.
- La relación entre número de WhatsApp y participante se resuelve exclusivamente en servidor.
- Verificación criptográfica de webhooks; no confiar en campos del JSON sin validar la firma.
- Idempotencia por ID externo de Meta.
- Rate limits por canal y contacto, límites de longitud y protección frente a abuso.
- Secretos cifrados en reposo y nunca expuestos al frontend.
- No enviar datos de pedidos, clientes internos, pagos ni documentos al asistente público.
- Política de privacidad, aviso de atención automatizada y consentimiento/opt-out cuando corresponda.
- Retención y borrado de conversaciones configurables.
- Auditoría de acciones de operadores y cambios de configuración.

## 9. Reglas de WhatsApp que debe respetar el producto

- Usar WhatsApp Business Platform oficial; no automatizar WhatsApp Web ni librerías no oficiales.
- Respetar la ventana de atención al cliente de 24 horas y las reglas vigentes de plantillas aprobadas para mensajes iniciados por la empresa o fuera de esa ventana.
- Gestionar opt-in, calidad del número, límites y plantillas desde la cuenta de Meta del negocio.
- Cada joyería conecta y autoriza su propio WABA/número, o se incorpora mediante el modelo de proveedor/partner permitido por Meta.
- La disponibilidad de Embedded Signup, permisos y revisión de Meta debe verificarse al implementar; no se presupone que una cuenta está habilitada.

## 10. Panel de configuración en AURUM LAB

Sección propuesta: **AURUM ASSISTANT → WhatsApp**

1. Conectar WhatsApp Business.
2. Estado de conexión y número asociado.
3. Activar/pausar respuestas automáticas.
4. Personalidad y saludo de la joyería.
5. Preguntas frecuentes y políticas.
6. Horario de atención y mensaje fuera de horario.
7. Bandeja de conversaciones con transferencia a persona.
8. Métricas básicas: conversaciones, consultas resueltas, derivaciones y productos consultados.

No mostrar credenciales ni permitir editar el `participante_id` desde el cliente.

## 11. Fases de implementación

### Fase 0 — Arquitectura (este documento)
- Revisar modelo de catálogo y patrones existentes de AURI/Edge Functions.
- Acordar alcance, seguridad y decisiones de producto.
- Sin cambios de base de datos ni conexión Meta.

### Fase 1 — Núcleo de conocimiento, sin WhatsApp
- Servicio de consulta de catálogo por participante.
- FAQ y políticas por participante.
- Motor determinista de respuestas y pruebas unitarias.
- Simulador interno de conversación en AURUM LAB.
- Sin credenciales ni llamadas externas.

### Fase 2 — Persistencia y panel
- Migración SQL para canales, conocimiento, conversaciones y mensajes.
- RLS, índices, restricciones y pruebas de aislamiento.
- Panel de configuración y bandeja de conversaciones.
- SQL se entrega al propietario para ejecución manual en Supabase.

### Fase 3 — WhatsApp Cloud API
- Embedded Signup/consentimiento.
- Webhook firmado e idempotente.
- Cola y procesador.
- Envío y estados de mensajes.
- Pruebas con número de prueba antes de conectar una joyería real.

### Fase 4 — Piloto con una joyería
- Activación voluntaria de un número de prueba/propio.
- Validación de respuestas, handoff, opt-out, errores y costes.
- Sin activación masiva hasta tener métricas satisfactorias.

### Fase 5 — IA opcional
- Evaluar si la búsqueda determinista no cubre preguntas reales.
- Añadir proveedor/modelo configurable, presupuesto y límites por joyería.
- Nunca usar IA para decidir permisos ni completar datos desconocidos.

## 12. Criterios de aceptación del MVP

- Una joyería no puede consultar datos de otra, incluso manipulando parámetros.
- Solo aparecen productos publicados de su catálogo.
- Precios, monedas y URLs coinciden con la fuente.
- Datos ausentes generan una respuesta de incertidumbre, no una invención.
- Webhooks duplicados no duplican respuestas.
- Firma inválida se rechaza.
- El propietario puede pausar el bot y tomar la conversación.
- Los tokens no aparecen en cliente ni logs.
- El flujo de pruebas no envía mensajes reales sin autorización.
- TypeScript, ESLint, build, pruebas y CI pasan antes de integrar.

## 13. Límites de esta propuesta

No se ha creado ni modificado ninguna tabla, función SQL, Edge Function, secreto, número de WhatsApp o configuración de Meta. No se ha desplegado nada. Esta especificación no autoriza cargos de Meta ni de proveedores de IA.

**Principio de producto:** empezar con respuestas fiables basadas en los datos que ya existen; añadir complejidad solo cuando las conversaciones reales demuestren que hace falta.
