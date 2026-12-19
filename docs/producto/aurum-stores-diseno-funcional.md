# AURUM STORES — Diseño funcional y plan de implementación

**Repositorio:** `Midex09021993/tallerdeljoyero`  
**Rama:** `main`  
**Commit auditado:** `dd1edf6d36025b229ec56e36cabaeb194031dfcf`  
**Fecha:** 2026-12-19  
**Estado:** diseño aprobado como base de implementación; no incluye cambios de aplicación ni de base de datos.

---

## 1. Decisiones comerciales

| Concepto | Precio | Regla |
|---|---:|---|
| Catálogo digital AURUM STORES | Incluido en Taller y Profesional | Sin cuota adicional de catálogo; límites técnicos de productos según cada plan |
| Integración en el sitio web existente | Incluida en Profesional | Inserción mediante iframe/código de integración, si el sitio anfitrión lo permite |
| Dominio personalizado | S/ 25 al mes | Complemento de Profesional, por cada catálogo/dominio activo |
| Configuración inicial | S/ 120, pago único | Preparación, validación DNS, vinculación y puesta en marcha |

### Alcance del precio de dominio

- El cliente debe ser titular del dominio y conservar el control de su registrador/DNS.
- Los S/ 25 mensuales cubren la vinculación, resolución y operación del catálogo bajo ese dominio; no incluyen compra ni renovación del dominio en un registrador externo.
- Los S/ 120 se cobran una sola vez por la configuración inicial de cada dominio.
- El cobro recurrente comienza cuando el dominio queda verificado, con HTTPS operativo y catálogo accesible.
- Si el dominio vence o el complemento deja de pagarse, el catálogo original bajo `tallerdeljoyero.com/{slug}` no se elimina ni pierde sus datos. La suspensión afecta únicamente el dominio personalizado, con periodo de gracia y aviso previo por definir en la política comercial.

### Segmentos de cliente

1. **Tiene web y dominio:** conserva su web; integra el catálogo AURUM STORES en una página propia. Profesional incluye la integración estándar. Puede añadir dominio personalizado si quiere una URL propia independiente, por ejemplo `catalogo.cliente.com`.
2. **Tiene dominio, pero no una web operativa:** puede usar el dominio personalizado para abrir directamente el catálogo, sujeto al complemento mensual y configuración inicial.
3. **No tiene web ni dominio:** utiliza el catálogo público bajo `www.tallerdeljoyero.com/{slug}`, incluido en los planes Taller y Profesional. No necesita pagar el complemento de dominio.

El precio vigente del plan Profesional no se modifica en este proyecto. Los importes del complemento se expresan en soles peruanos y deben mantenerse separados de la tarifa base del plan.

---

## 2. Auditoría del código existente

### 2.1 Capacidades que ya existen

| Área | Evidencia en `main` | Resultado |
|---|---|---|
| Identidad y propiedad | `catalogo_configuracion.participante_id` | Un catálogo por participante/taller; es la identidad canónica. |
| Slug público | `catalogo_configuracion.slug` + validación/índice único | URL pública estable por slug, con protección de rutas reservadas. |
| Gestión de catálogo | `src/routes/_authenticated/catalogo.tsx` | Alta/edición, publicación, categorías, colecciones, imágenes y configuración de portada. |
| Catálogo público | `src/routes/$slug.index.tsx` | Vitrina pública con productos, colecciones, contacto, redes, carrusel y carrito/solicitud. |
| Ficha de producto | `src/routes/$slug.$producto.tsx` | Página pública de producto y solicitud de cotización. |
| Contenido 3D | `supabase/functions/catalogo-modelo-3d-publico/index.ts` y visor público | Existe una vía para entregar modelos 3D publicados con validación de catálogo. |
| Cuota de productos | `aurum_plan_quotas.productos_catalogo_max` y trigger SQL | El plan Profesional ya tiene una cuota configurada de 1.000 productos. |
| Planes | `src/routes/index.tsx` | La página comercial consulta cuotas; Profesional ya existe como plan. |

### 2.2 Hallazgos que condicionan AURUM STORES

**A. El catálogo ya tiene una URL propia dentro de AURUM LAB.**  
El patrón actual es `https://www.tallerdeljoyero.com/{slug}`, con ficha en `/{slug}/{producto}`. No se debe crear otro catálogo ni duplicar productos.

**B. El catálogo pertenece al participante, no a la sede.**  
La migración canónica `20260928130000_catalogo_joyas_participante_canonico.sql` establece `participante_id` como fuente de propiedad. El mapeo de dominios debe referenciar ese mismo identificador.

**C. La integración externa todavía no está habilitada para catálogos.**  
`src/server.ts` aplica `X-Frame-Options: SAMEORIGIN` por defecto. Solo tiene excepciones concretas para `/aurum-render-public` y `/v/{token}`. Por ello, un iframe de catálogo en una web de terceros será bloqueado hoy.

**D. El SEO presupone el dominio principal.**  
La ruta pública construye canonical, Open Graph y datos estructurados con `https://www.tallerdeljoyero.com`. Para dominios personalizados se debe resolver el host y generar las URLs con el origen público correcto, sin romper el canonical de la URL original.

**E. No se encontró un registro de dominios personalizados ni un ciclo de verificación DNS.**  
No aparece una entidad/tabla de dominio de catálogo ni un flujo de verificación de propiedad, estado TLS, renovación, suspensión o historial de cambios en el código auditado.

**F. La cuota de catálogo ya está conectada a la metadata del participante.**  
El trigger `aurum_validar_cuota_catalogo` lee `ecosistema_participantes.metadata.plan_comercial` y consulta `aurum_plan_quotas`. La elegibilidad de Taller y Profesional debe validarse en servidor/DB; ocultar botones en frontend no es suficiente. Emprendedor no incluye AURUM STORES.

**G. No se debe abrir la política de iframe globalmente.**  
La solución debe permitir únicamente el origen de la web que el propietario del catálogo haya autorizado. No utilizar `frame-ancestors *`, ni retirar la protección de rutas autenticadas.

**H. El hosting usa el target Cloudflare de Nitro a través de la configuración de Lovable.**  
`vite.config.ts` documenta el target Cloudflare por defecto. La resolución multi-dominio, los registros DNS, la emisión TLS y el enrutamiento del host deben validarse con la configuración real del despliegue antes de diseñar el mecanismo definitivo. No asumir que añadir un dominio en el panel del proyecto habilita automáticamente dominios de clientes.

### 2.3 Archivos de referencia auditados

- `src/routes/_authenticated/catalogo.tsx`
- `src/routes/$slug.index.tsx`
- `src/routes/$slug.$producto.tsx`
- `src/server.ts`
- `src/routes/index.tsx`
- `src/lib/auth.ts`
- `src/routes/_authenticated/route.tsx`
- `src/components/PublicCatalogViewer.tsx`
- `supabase/migrations/20260928130000_catalogo_joyas_participante_canonico.sql`
- `supabase/migrations/20261014193000_aurum_plan_quotas.sql`
- `supabase/migrations/20261015100000_aurum_catalogo_cuota.sql`
- `supabase/migrations/20261009200000_catalogo_solicitudes_cotizacion.sql`
- `supabase/functions/catalogo-modelo-3d-publico/index.ts`
- `vite.config.ts`
- `.github/workflows/quality.yml`

---


### 2.4 Estado de calidad de la rama durante la auditoría

En la verificación del HEAD previo a este documento (`dd1edf6d36025b229ec56e36cabaeb194031dfcf`), GitHub Actions confirmó:

- El paso **Build** terminó antes de la comprobación TypeScript.
- El job **edge-functions** terminó correctamente.
- El paso **TypeScript** falló en `src/components/AurumParamsManager.tsx`, con errores TS2322, TS4111 y TS2538 relacionados con accesos a `PARAMETER_HELP` tipado como `Record<string, string>` y claves posiblemente indefinidas.
- ESLint y las pruebas posteriores quedaron omitidos por el fallo de TypeScript.

Por tanto, la rama no debe considerarse con CI verde ni lista para ampliar funcionalidades. La primera tarea técnica antes de Fase 1 será restablecer el baseline de calidad, revisar todas las claves de `PARAMETER_HELP` y confirmar build + TypeScript + ESLint + pruebas. Este saneamiento es independiente de AURUM STORES y no autoriza cambios en AURUM RENDER.

## 3. Diseño funcional

### 3.1 Experiencia del cliente

En el módulo **Mi Nube y catálogo digital** se mostrará una entrada clara a **AURUM STORES** con dos capacidades:

- **Mi catálogo:** administrar productos, colecciones, imágenes, datos de contacto y publicación.
- **Llevar mi catálogo a mi web:** asistente de integración con instrucciones y código listo para copiar.

La pantalla de AURUM STORES debe mostrar:

- Estado del plan: Profesional activo / requiere Profesional.
- Estado del catálogo: borrador, publicado o pausado.
- URL pública AURUM LAB y botón para abrir/copiar.
- Estado de integración: no configurada, pendiente de prueba o activa.
- Dominio personalizado: no contratado, pendiente de configuración, verificando DNS, pendiente de HTTPS, activo, vencido o suspendido.
- Resumen comercial: S/ 120 de configuración inicial y S/ 25 al mes por dominio.
- Ayuda contextual y pasos concretos, evitando exponer términos DNS al usuario que solo quiere incrustar el catálogo.

### 3.2 Integración en un sitio existente

El cliente podrá crear una página en su sitio (por ejemplo `cliente.com/catalogo`) y pegar el fragmento generado por AURUM LAB.

Fragmento conceptual:

```html
<iframe
  src="https://www.tallerdeljoyero.com/slug-del-taller?embed=true"
  title="Catálogo de joyería"
  loading="lazy"
  style="width:100%;min-height:900px;border:0;display:block"
  allow="fullscreen"
></iframe>
```

Requisitos:

- `?embed=true` presenta una vista de catálogo limpia, sin navegación global ni pie de página duplicado.
- Debe conservar la navegación interna a colecciones y fichas de producto dentro del contexto embebido.
- El botón de WhatsApp, solicitudes y visor 3D deben continuar funcionando.
- El alto debe ser adaptable y la experiencia usable en móvil.
- El asistente explica que Wix, Shopify, WordPress u otro proveedor puede aplicar restricciones propias a iframes.
- La URL normal del catálogo sigue funcionando sin el parámetro `embed`.

### 3.3 Dominio personalizado

Se recomienda comenzar con un subdominio del cliente, por ejemplo `catalogo.cliente.com`, apuntado mediante CNAME al destino técnico que se defina para el hosting.

Flujo:

1. El cliente solicita activar dominio personalizado desde AURUM STORES.
2. El sistema comprueba que el plan Profesional esté activo.
3. Se crea una solicitud de configuración pendiente y se registra el pago único de S/ 120.
4. AURUM LAB muestra el registro DNS requerido y un token TXT de verificación.
5. El cliente configura DNS en su proveedor.
6. El sistema verifica titularidad y destino DNS.
7. Se registra el dominio y se inicia/provisiona HTTPS mediante el proveedor de hosting.
8. Una vez que el dominio responde con certificado válido y resuelve al participante correcto, se activa el complemento de S/ 25/mes.
9. Se ejecutan comprobaciones de catálogo, producto, recursos, canonical y redirecciones.
10. El panel muestra el estado activo y permite probar/copiar el dominio.

No activar un dominio solo porque exista un CNAME: debe validarse la propiedad mediante TXT y comprobarse que no esté vinculado a otro participante.

### 3.4 Resolución de dominios y aislamiento

- El host recibido debe normalizarse (minúsculas, sin puerto, sin punto final).
- El host debe resolverse a un único `participante_id` mediante un registro verificado y activo.
- El slug continúa siendo la ruta canónica interna para el catálogo; el dominio es un alias de publicación.
- Un dominio no verificado, duplicado, vencido o suspendido no debe resolver a un catálogo ajeno.
- Las rutas autenticadas, ERP, API, AURUM RENDER y demás rutas internas no se deben servir bajo el dominio de un cliente.
- La asignación debe ser única y transaccional.
- No permitir dominios públicos reservados, localhost, IPs privadas ni sufijos no válidos.
- Conservar el acceso original `tallerdeljoyero.com/{slug}` como URL de recuperación y origen SEO canónico configurable.

### 3.5 Seguridad de integración (iframe)

- Mantener `X-Frame-Options: SAMEORIGIN` en rutas privadas y no autorizadas.
- Autorizar `frame-ancestors` solo para los orígenes web declarados y verificados por el participante.
- No confiar en parámetros enviados por el navegador para autorizar un dominio padre.
- Las políticas CSP deben construirse desde datos verificados en servidor y no permitir inyección de directivas.
- La integración puede registrar múltiples orígenes autorizados, con límite razonable y proceso de revocación.
- Validar rutas de catálogo, ficha de producto, colección, 3D y recursos auxiliares.
- La vista embebida no debe exponer datos privados ni controles de administración.

### 3.6 SEO

- Catálogo normal: canonical en `tallerdeljoyero.com/{slug}`, salvo que el cliente active una estrategia SEO de dominio propio aprobada.
- Dominio personalizado: decidir si se usa canonical en el dominio del cliente o canonical al dominio principal; no publicar dos versiones indexables duplicadas.
- Fichas de producto y Open Graph deben usar el origen elegido de forma consistente.
- La versión embebida debe llevar `noindex` y canonical hacia la URL pública principal.
- Mantener JSON-LD y metadatos del catálogo con URLs absolutas correctas.
- No hacer redirecciones automáticas hasta completar la verificación del host.

---

## 4. Arquitectura propuesta

### Reutilizar

- `catalogo_configuracion` como configuración de la vitrina.
- `catalogo_productos`, categorías y colecciones como inventario publicado.
- `participante_id` como tenant/propietario.
- `obtener_catalogo_publico` y RPCs existentes para lectura pública controlada.
- El visor 3D y la entrega pública existente.
- La cuota actual de productos de cada plan.

### Añadir en una fase posterior

1. **Configuración de integración** asociada a participante: origen anfitrión verificado, estado, fecha de verificación y revocación.
2. **Registro de dominios**: dominio normalizado, participante, estado de verificación, token TXT, destino DNS, estado TLS, fechas de activación/renovación y auditoría.
3. **Suscripción del complemento**: importe en PEN, ciclo mensual, estado, fechas de periodo y referencia al sistema de pagos existente.
4. **Orden de configuración inicial**: importe único, estado de pago, responsable y trazabilidad del trabajo.
5. **Resolución de host** en la capa de servidor/proxy, antes de renderizar la ruta pública.

No crear tablas definitivas ni SQL hasta cerrar el mecanismo real de cobro y el proveedor/arquitectura de dominios. La implementación de esquema se entregará como migración SQL para que el propietario la aplique manualmente en Supabase.

### Decisión de hosting pendiente de prueba

Antes de implementar dominios de clientes se debe confirmar si la infraestructura activa permite múltiples dominios personalizados sobre el mismo deployment de Cloudflare/Nitro y quién provisiona certificados TLS. Si no lo soporta de forma nativa, evaluar una capa Cloudflare Worker/Custom Hostnames o proxy de dominio con resolución por Host. No crear un deployment por cliente.

---

## 5. Plan de implementación por fases

### Fase 0 — Validación técnica y de cobro

- Confirmar hosting activo, DNS, TLS y capacidad multi-host.
- Identificar proveedor actual de cobros recurrentes y forma de añadir un complemento en PEN sin alterar la tarifa base del plan.
- Confirmar cómo se determina el plan efectivo y el estado de pago.
- Verificar que la cuota actual de catálogo y sus reglas son consistentes.
- Preparar matriz de pruebas de iframe, dominios, SEO y aislamiento.
- **Salida:** arquitectura técnica elegida y contratos aprobados.

### Fase 1 — AURUM STORES para Taller y Profesional

- Añadir elegibilidad de catálogo al plan Profesional en servidor/DB.
- No romper catálogos existentes ni ocultar datos cuando un cliente cambie de plan.
- Incorporar la página/panel AURUM STORES en el área autenticada.
- Mostrar URL pública, estado, compartir y guía de integración.
- Añadir `embed=true` con layout limpio.
- Añadir gestión de orígenes anfitriones autorizados.
- Ajustar CSP por ruta, manteniendo cerradas las rutas privadas.
- **Salida:** un cliente Profesional integra su catálogo en un sitio de prueba y las rutas privadas siguen bloqueadas.

### Fase 2 — Dominio personalizado

- Crear migración SQL para registro de dominios, verificación, estados y auditoría.
- Implementar solicitud, token TXT y verificación DNS desde backend.
- Resolver Host → participante de forma segura.
- Provisionar y comprobar HTTPS.
- Corregir canonical, Open Graph, JSON-LD y enlaces internos para el host activo.
- Implementar desactivación, revocación, renovación y recuperación al dominio AURUM.
- **Salida:** un dominio de prueba apunta al catálogo correcto, con TLS válido y sin acceso cruzado entre talleres.

### Fase 3 — Monetización

- Integrar S/ 120 como pago único de configuración.
- Integrar S/ 25/mes como complemento recurrente independiente del plan Profesional.
- Activar el cargo mensual solo cuando dominio y HTTPS estén operativos.
- Gestionar pago pendiente, renovación, fallos, cancelación, periodo de gracia y reactivación.
- Mantener registro de facturación y trazabilidad por participante.
- **Salida:** cobro y estado del servicio coinciden; una baja no elimina el catálogo ni los productos.

### Fase 4 — Lanzamiento controlado

- Piloto con un taller que ya tenga web (integración iframe).
- Piloto con un taller que use dominio personalizado.
- Pruebas en Wix/WordPress/Shopify y móvil.
- Verificación de SEO, rendimiento, privacidad, CSP y aislamiento multi-tenant.
- Manual breve para el cliente y checklist operativo para soporte.
- Activar comercialización solo tras pruebas satisfactorias y autorización expresa de publicación.

---

## 6. Criterios de aceptación

- Un participante Profesional puede publicar y gestionar su catálogo desde el panel actual.
- El catálogo y sus fichas siguen funcionando bajo `tallerdeljoyero.com/{slug}`.
- La integración se puede copiar y pegar sin duplicar catálogo ni productos.
- Solo los dominios anfitriones verificados pueden embeber el catálogo.
- Un dominio personalizado verificado resuelve exclusivamente al participante propietario.
- No hay acceso a ERP, administración o rutas internas desde un dominio de cliente.
- TLS es válido y se renueva sin intervención manual del cliente.
- El catálogo no se pierde si el complemento se cancela.
- Los importes son exactamente S/ 120 por configuración inicial y S/ 25 mensuales por dominio activo.
- La tarifa base del plan Profesional permanece sin cambios.
- CI: build, TypeScript, ESLint, pruebas existentes y nuevas pruebas específicas pasan.
- No se modifica ni despliega AURUM RENDER.

---

## 7. Pruebas técnicas obligatorias

1. Catálogo publicado/no publicado.
2. Cliente Profesional y cliente de otro plan.
3. Cambio de Profesional a otro plan: preservar contenido y bloquear solo las capacidades que correspondan según política aprobada.
4. Slug duplicado y dominio duplicado.
5. TXT incorrecto, CNAME incorrecto, DNS propagando y dominio ya asociado a otro participante.
6. Certificado TLS pendiente, válido y vencido.
7. Catálogo, colección, ficha, solicitud y visor 3D en dominio principal, embed y dominio propio.
8. CSP: origen permitido, origen no permitido, subdominio no autorizado y origen revocado.
9. Intentos de acceder a rutas privadas desde el dominio personalizado.
10. Canonical, Open Graph, JSON-LD y `noindex` en embed.
11. Pago inicial, mensualidad, fallo de renovación, cancelación, gracia y reactivación.
12. Responsive, Safari/iPad y navegadores de escritorio.

---

## 8. Restricciones de implementación

- Trabajar exclusivamente en `main`.
- Inspeccionar antes de modificar y reutilizar la arquitectura existente.
- No usar Lovable para editar ni ejecutar cambios.
- No modificar directamente Supabase ni Lovable Cloud.
- Toda modificación de base de datos se entrega como SQL para aplicación manual por el propietario.
- No crear ramas alternativas.
- No publicar ni desplegar sin autorización expresa.
- Proteger AURUM RENDER y su candado; no tocar shaders, BVH, HDRI, calibración ni motor óptico.
- Tras cada fase, verificar build, TypeScript, ESLint, pruebas y CI disponibles.
- No declarar una fase terminada sin evidencia real de sus criterios de aceptación.

## 9. Estado actual

**Auditoría completada; diseño y plan documentados.**  
Este commit añade únicamente este documento. No modifica componentes, rutas, migraciones, datos, configuración de hosting ni servicios externos.

**Siguiente paso recomendado:** ejecutar la Fase 0, empezando por verificar el soporte multi-dominio y TLS de la infraestructura activa, y auditar el mecanismo de cobro recurrente antes de escribir código o SQL.
