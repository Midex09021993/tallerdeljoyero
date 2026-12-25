# AURUM STORES — Diseño funcional y plan de implementación

**Repositorio:** `Midex09021993/tallerdeljoyero`  
**Rama:** `main`  
**Fecha de actualización:** 2026-12-20  
**Estado:** documento de diseño; no incluye cambios de aplicación ni de base de datos.

---

## 1. Modalidades y decisiones comerciales vigentes

AURUM STORES reutiliza el catálogo existente de cada joyería. No se crea una segunda tienda ni se duplican productos.

| Modalidad | Descripción | Condición comercial |
|---|---|---|
| 1. Catálogo público AURUM LAB | Catálogo publicado bajo `https://www.tallerdeljoyero.com/{slug}` | Incluido en los planes que ofrecen catálogo público, incluido Emprendedor. Se aplican los límites técnicos de cada plan. |
| 2. Integración en web existente | El catálogo se muestra dentro de una página del sitio que ya tiene la joyería, por ejemplo `cliente.com/catalogo`. | US$35 de configuración e instalación, pago único. Sin mensualidad adicional. |
| 3. Dominio propio | El catálogo se abre directamente con el dominio o subdominio de la joyería, por ejemplo `catalogo.cliente.com`. | US$35 de configuración e instalación, pago único. Sin mensualidad adicional de AURUM LAB. El dominio se paga anualmente al proveedor registrador. |

### Reglas operativas y de cobro

- Los US$35 corresponden a la configuración e instalación de la modalidad 2 o 3. No son una suscripción mensual.
- Cuando el cliente contrata la instalación, **AURUM LAB realiza el trabajo técnico**: configuración, integración, pruebas y entrega. No se limita a entregar un fragmento de código para que el cliente lo instale por su cuenta.
- Para dominio propio, el dominio se compra y renueva anualmente con el proveedor registrador. El cliente puede comprarlo directamente o solicitar que AURUM LAB gestione la compra, acordando previamente titularidad y acceso.
- No existe una mensualidad adicional de AURUM LAB por integrar el catálogo ni por usar dominio propio.
- El cliente conserva la propiedad y el control de su sitio web y dominio. AURUM LAB debe solicitar únicamente los accesos técnicos necesarios, preferentemente temporales y de alcance limitado.
- La elegibilidad de las modalidades 2 y 3 por plan debe validarse contra la matriz comercial vigente antes de habilitar controles o restricciones en la aplicación. No inferirla de reglas antiguas de este documento.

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
| Cuota de productos | `aurum_plan_quotas.productos_catalogo_max` y trigger SQL | Los límites técnicos de catálogo se gestionan por plan. |
| Planes | `src/routes/index.tsx` | La página comercial consulta cuotas y planes. |

### 2.2 Hallazgos que condicionan AURUM STORES

**A. El catálogo ya tiene una URL pública dentro de AURUM LAB.**  
El patrón actual es `https://www.tallerdeljoyero.com/{slug}`, con ficha en `/{slug}/{producto}`. No se debe crear otro catálogo ni duplicar productos.

**B. El catálogo pertenece al participante, no a la sede.**  
La migración canónica `20260928130000_catalogo_joyas_participante_canonico.sql` establece `participante_id` como fuente de propiedad. Las configuraciones de integración y dominio deben referenciar ese mismo identificador.

**C. La integración externa requiere autorización por origen.**  
`src/server.ts` aplica `X-Frame-Options: SAMEORIGIN` por defecto. Solo tiene excepciones concretas para `/aurum-render-public` y `/v/{token}`. Un iframe de catálogo en una web de terceros será bloqueado mientras no exista una política explícita y segura.

**D. El SEO presupone el dominio principal.**  
La ruta pública construye canonical, Open Graph y datos estructurados con `https://www.tallerdeljoyero.com`. Para dominios propios se debe resolver el host y generar URLs con el origen público correcto, sin romper el canonical de la URL original.

**E. Ya existe una base de datos y un flujo inicial de verificación DNS para dominios.**  
La migración `20261220120000_aurum_stores_integraciones_externas.sql` crea `catalogo_solicitudes_integracion` y `catalogo_integraciones_dominios`. `src/lib/aurum-stores-integraciones.functions.ts` permite registrar un dominio pendiente, comprobar su TXT `_aurum-stores.<dominio>`, marcarlo verificado y revocarlo. Estas operaciones administrativas están restringidas al propietario. La tabla todavía no garantiza unicidad global del dominio entre participantes y no almacena estado de provisión TLS.

**F. No se debe abrir la política de iframe globalmente.**  
La solución debe permitir únicamente el origen web que el propietario del catálogo haya autorizado y que AURUM LAB haya verificado. No utilizar `frame-ancestors *`, ni retirar la protección de rutas autenticadas.

**G. La infraestructura multi-dominio debe validarse antes de la modalidad 3.**  
`vite.config.ts` documenta el target Cloudflare de Nitro a través de la configuración existente. La resolución multi-dominio, los registros DNS, la emisión TLS y el enrutamiento del host deben validarse con la infraestructura activa. No asumir que añadir un dominio en el panel del proyecto habilita automáticamente dominios de clientes.

### 2.3 Archivos de referencia auditados

- `src/routes/_authenticated/catalogo.tsx`
- `src/routes/$slug.index.tsx`
- `src/routes/$slug.$producto.tsx`
- `src/routes/$slug/categoria/$categoria.tsx`
- `src/routes/$slug/coleccion/$coleccion.tsx`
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

## 3. Estado de calidad de la rama durante el trabajo

El commit `cd9ee4cdf234b38ea3f54b02412aadf05a5ca053` corrigió los tipos de parámetros opcionales `returnTo` en enlaces del catálogo. La ejecución CI correspondiente debe confirmarse antes de declarar la rama con calidad verde. No se considera suficiente que Build haya pasado: también deben completarse TypeScript, ESLint y las pruebas configuradas.

---

## 4. Diseño funcional

### 4.1 Experiencia del cliente

En el módulo de catálogo se debe distinguir claramente entre:

- **Mi catálogo:** administrar productos, colecciones, imágenes, datos de contacto y publicación.
- **Integrar en mi web:** solicitud de instalación en el sitio existente.
- **Usar dominio propio:** solicitud de configuración para abrir el catálogo bajo un dominio o subdominio del cliente.

La pantalla debe mostrar:
- URL pública actual del catálogo.
- Modalidad seleccionada y estado de la solicitud.
- Dominio u origen anfitrión registrado.
- Estado de verificación, instalación y pruebas.
- Resumen de los pasos que realizará AURUM LAB.
- Estado de pago de configuración, cuando corresponda.
- Ayuda contextual sin exponer detalles DNS innecesarios al cliente.

No mostrar precios antiguos ni mensualidades adicionales. La configuración de US$35 es un pago único para las modalidades 2 y 3.

### 4.2 Integración en un sitio existente

El cliente indica la dirección de la página donde desea mostrar su catálogo. AURUM LAB realiza la instalación y prueba el resultado.

Fragmento técnico conceptual:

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

- `?embed=true` presenta una vista limpia, sin navegación global ni pie de página duplicado.
- La URL pública normal funciona sin el parámetro `embed`.
- Navegación interna a colecciones y fichas conserva el contexto embebido.
- WhatsApp, solicitudes y visor 3D continúan funcionando.
- Alto adaptable y experiencia usable en móvil.
- La autorización del iframe depende de una lista de orígenes verificados en servidor, no de parámetros enviados por el navegador.
- Wix, Shopify, WordPress u otro proveedor pueden aplicar restricciones propias que deben probarse durante la instalación.

### 4.3 Dominio propio

La modalidad 3 permite abrir el catálogo directamente desde el dominio o subdominio del cliente.

Flujo propuesto:

1. El cliente solicita dominio propio desde AURUM STORES.
2. AURUM LAB confirma la elegibilidad y el alcance del servicio.
3. Se acuerda la compra/uso del dominio y se confirma el pago único de configuración de US$35.
4. Se verifica la titularidad y se configura DNS.
5. Se valida que el proveedor de hosting admita el host y que TLS/HTTPS esté operativo.
6. Se vincula el host al participante correcto.
7. AURUM LAB prueba catálogo, fichas, recursos, enlaces y experiencia móvil.
8. Se entrega el dominio funcionando al cliente.

La renovación anual del dominio se paga al proveedor registrador. No se debe implementar un cargo mensual adicional de AURUM LAB por esta modalidad.

No activar un dominio solo porque exista un CNAME: debe validarse la propiedad y comprobarse que no esté vinculado a otro participante.

### 4.4 Resolución de dominios y aislamiento

- Normalizar el host recibido (minúsculas, sin puerto, sin punto final).
- Resolver el host a un único `participante_id` mediante un registro verificado y activo.
- El slug continúa siendo la ruta canónica interna del catálogo; el dominio es un alias de publicación.
- Un dominio no verificado, duplicado o revocado no debe resolver a un catálogo ajeno.
- Las rutas autenticadas, ERP, API, AURUM RENDER y demás rutas internas no se deben servir bajo el dominio de un cliente.
- La asignación debe ser única y transaccional.
- No permitir localhost, IPs privadas ni sufijos no válidos.
- Conservar el acceso original `tallerdeljoyero.com/{slug}` como URL de recuperación.

### 4.5 Seguridad de integración (iframe)

- Mantener `X-Frame-Options: SAMEORIGIN` en rutas privadas y no autorizadas.
- Autorizar `frame-ancestors` solo para los orígenes declarados y verificados por el participante.
- No confiar en parámetros del navegador para autorizar un dominio padre.
- Construir CSP desde datos verificados en servidor y evitar inyección de directivas.
- Permitir revocación de orígenes autorizados.
- Validar rutas de catálogo, ficha de producto, colección, 3D y recursos auxiliares.
- La vista embebida no debe exponer datos privados ni controles de administración.

### 4.6 SEO

- Catálogo normal: canonical en `tallerdeljoyero.com/{slug}`, salvo que se apruebe una estrategia SEO de dominio propio.
- Dominio propio: decidir si se usa canonical en el dominio del cliente o canonical al dominio principal; no publicar dos versiones indexables duplicadas.
- Fichas de producto y Open Graph deben usar el origen elegido de forma consistente.
- La versión embebida debe llevar `noindex` y canonical hacia la URL pública principal.
- Mantener JSON-LD y metadatos con URLs absolutas correctas.
- No hacer redirecciones automáticas hasta completar la verificación del host.

---

## 5. Arquitectura propuesta

### Reutilizar

- `catalogo_configuracion` como configuración de la vitrina.
- `catalogo_productos`, categorías y colecciones como inventario publicado.
- `participante_id` como tenant/propietario.
- `obtener_catalogo_publico` y RPCs existentes para lectura pública controlada.
- El visor 3D y la entrega pública existente.
- La cuota actual de productos de cada plan.

### Añadir en una fase posterior

1. Configuración de integración asociada a participante: origen anfitrión verificado, estado, fecha de verificación y revocación.
2. Registro de dominios propios: dominio normalizado, participante, estado de verificación, token TXT, destino DNS, estado TLS y auditoría.
3. Solicitud de instalación: modalidad, URL de destino, plataforma, dominio/origen, estado del trabajo y trazabilidad.
4. Registro de pago único de configuración y referencia al sistema de pagos existente, sin crear una mensualidad de servicio inexistente.
5. Resolución de host en la capa de servidor/proxy, antes de renderizar la ruta pública.

No crear tablas definitivas ni SQL hasta cerrar el mecanismo real de verificación, instalación y hosting. Cualquier cambio de base de datos se entregará como migración SQL para aplicación manual por el propietario en Supabase.

### Decisión de hosting pendiente de prueba

Antes de implementar dominios propios se debe confirmar si la infraestructura activa permite múltiples dominios personalizados sobre el mismo deployment de Cloudflare/Nitro y quién provisiona certificados TLS. Si no lo soporta de forma nativa, evaluar una capa Cloudflare Worker/Custom Hostnames o proxy con resolución por Host. No crear un deployment por cliente sin justificarlo.

---

## 6. Plan de implementación por fases

### Fase 0 — Validación técnica

- Confirmar hosting activo, DNS, TLS y capacidad multi-host.
- Identificar cómo registrar y verificar orígenes autorizados para iframe.
- Confirmar el mecanismo de registro del pago único de US$35.
- Confirmar matriz de elegibilidad por plan para modalidades 2 y 3.
- Preparar matriz de pruebas de iframe, dominios, SEO y aislamiento.
- **Salida:** arquitectura técnica elegida y reglas comerciales confirmadas.

### Fase 1 — Integración en web existente

- Reutilizar el catálogo público existente.
- Completar y probar `embed=true` en homepage, categorías, colecciones y fichas.
- Diseñar solicitud de instalación y seguimiento del trabajo realizado por AURUM LAB.
- Añadir gestión de orígenes anfitriones autorizados.
- Ajustar CSP por ruta, manteniendo cerradas las rutas privadas.
- Probar escritorio, móvil, navegación interna, WhatsApp, solicitudes y visor 3D.
- **Salida:** un catálogo integrado en un sitio de prueba, con origen autorizado y rutas privadas protegidas.

### Fase 2 — Dominio propio

- Confirmar capacidad multi-host y TLS del proveedor.
- Preparar migración SQL de dominios, verificación, estados y auditoría.
- Implementar verificación DNS y resolución Host → participante.
- Corregir canonical, Open Graph, JSON-LD y enlaces internos para el host activo.
- Implementar revocación y recuperación al dominio AURUM.
- **Salida:** dominio de prueba apunta al catálogo correcto, con TLS válido y sin acceso cruzado entre talleres.

### Fase 3 — Operación y entrega

- Registrar pago único de configuración de US$35.
- Gestionar el trabajo interno de AURUM LAB: revisión, instalación, pruebas y entrega.
- Documentar titularidad, renovación anual con el registrador y responsable del dominio.
- Mantener trazabilidad de cambios y revocaciones.
- **Salida:** instalación entregada y verificable, sin cargos mensuales adicionales de AURUM LAB.

### Fase 4 — Lanzamiento controlado

- Piloto con un taller que ya tenga web (integración iframe).
- Piloto con un taller que use dominio propio.
- Pruebas en Wix/WordPress/Shopify y móvil.
- Verificación de SEO, rendimiento, privacidad, CSP y aislamiento multi-tenant.
- Manual breve para el cliente y checklist operativo para soporte.
- Activar comercialización solo tras pruebas satisfactorias y autorización expresa de publicación.

---

## 7. Criterios de aceptación

- El catálogo público actual sigue funcionando bajo `tallerdeljoyero.com/{slug}`.
- Las rutas de catálogo y fichas conservan navegación coherente en modo embed.
- La integración se instala y prueba por AURUM LAB después de contratar el servicio.
- Solo los dominios anfitriones verificados pueden embeber el catálogo.
- Un dominio propio verificado resuelve exclusivamente al participante propietario.
- No hay acceso a ERP, administración o rutas internas desde el dominio de un cliente.
- TLS es válido y se renueva mediante el proveedor de hosting.
- El cliente conserva control del sitio y dominio.
- La configuración de las modalidades 2 y 3 cuesta US$35 una sola vez.
- No existe mensualidad adicional de AURUM LAB por integración o dominio.
- La renovación del dominio propio se paga anualmente al proveedor registrador.
- CI: build, TypeScript, ESLint y pruebas existentes/nuevas pasan.
- No se modifica ni despliega AURUM RENDER.

---

## 8. Pruebas técnicas obligatorias

1. Catálogo publicado/no publicado.
2. Elegibilidad por plan de cada modalidad.
3. Cambio de plan: preservar contenido y aplicar únicamente las restricciones aprobadas.
4. Slug duplicado y dominio duplicado.
5. TXT incorrecto, CNAME incorrecto, DNS propagando y dominio ya asociado a otro participante.
6. Certificado TLS pendiente, válido y vencido.
7. Catálogo, colección, ficha, solicitud y visor 3D en dominio principal, embed y dominio propio.
8. CSP: origen permitido, origen no permitido, subdominio no autorizado y origen revocado.
9. Intentos de acceder a rutas privadas desde el dominio personalizado.
10. Canonical, Open Graph, JSON-LD y `noindex` en embed.
11. Estado de solicitud, instalación, pruebas y entrega.
12. Responsive, Safari/iPad y navegadores de escritorio.

---

## 9. Restricciones de implementación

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

---

## 10. Estado actual

La auditoría de arquitectura y el diseño funcional están documentados. La corrección reciente de los parámetros `embed` y `returnTo` está en la rama `main`; la ejecución CI debe confirmarse. La siguiente fase de trabajo es completar la modalidad de integración en web existente, empezando por la autorización segura de orígenes y el flujo de instalación gestionado por AURUM LAB.

Este documento no modifica componentes, rutas, migraciones, datos, configuración de hosting ni servicios externos.

---

## 11. Auditoría de preparación para dominio propio (actualización)

**Fecha:** 2026-12-25  
**Alcance:** inspección de `main`; sin cambios de runtime, base de datos, DNS, Lovable Cloud ni despliegue.

### 11.1 Lo que ya existe

- `catalogo_solicitudes_integracion`: solicitud del servicio por participante, dominio y estado de instalación/pago.
- `catalogo_integraciones_dominios`: dominio asociado al participante, token TXT, estado pendiente/verificado/revocado y marcas de tiempo.
- `registrarDominioIntegracionAurumStores`: crea el registro pendiente y genera token de verificación.
- `verificarDominioIntegracionAurumStores`: consulta DNS TXT mediante Cloudflare DNS-over-HTTPS y verifica el token.
- `revocarDominioIntegracionAurumStores`: revoca un registro.
- `src/server.ts`: consulta dominios verificados para construir la política CSP de integración en iframe.

### 11.2 Lo que todavía falta para servir un catálogo directamente por dominio

1. **Resolución del host entrante:** `src/server.ts` todavía no resuelve `Host`/`request.url` a un participante y slug de catálogo. La verificación TXT sólo acredita control del dominio; no conecta el tráfico al catálogo.
2. **Infraestructura multi-host y TLS:** el proyecto usa TanStack Start/Nitro con target Cloudflare configurado por `@lovable.dev/vite-tanstack-config`. El repositorio no demuestra que la infraestructura actualmente conectada acepte hostnames de clientes ni que emita/renueve sus certificados. Esto requiere confirmación externa antes de programar una integración dependiente del proveedor.
3. **Unicidad global:** la restricción actual es `unique (participante_id, dominio)`, por lo que no impide que el mismo dominio se registre para dos participantes distintos. Antes de activar resolución se necesita una restricción global para dominios activos/pendientes y una comprobación transaccional.
4. **SEO por host:** canonical, Open Graph, JSON-LD y enlaces absolutos del catálogo se construyen actualmente con `www.tallerdeljoyero.com`. Deben usar el host personalizado sólo cuando el registro esté verificado y el host haya sido resuelto de forma segura.
5. **Aislamiento de rutas:** un dominio de cliente debe servir únicamente su catálogo, fichas, colecciones y recursos públicos relacionados. Nunca debe abrir ERP, autenticación ni rutas internas.
6. **Caché:** las claves de caché deben conservar el hostname, y la respuesta de un dominio no debe reutilizarse para otro participante.
7. **Dominio raíz y www:** definir si se acepta un dominio raíz, un subdominio o ambos; cada hostname que se sirva necesita registro, validación y TLS propios.

### 11.3 Arquitectura de piloto recomendada

- Elegir un único hostname de prueba propiedad del usuario.
- Confirmar primero que el proveedor de hosting/edge permite asociar ese hostname al mismo deployment y provisionar TLS.
- Mantener el registro de dominio y su verificación TXT existentes.
- Añadir una resolución server-side estricta: hostname normalizado → dominio verificado → participante activo → slug de catálogo visible.
- Reescribir internamente sólo las rutas públicas permitidas, preservando el host original para canonical y Open Graph.
- Devolver una respuesta no-encontrado/host no autorizado para hosts desconocidos; nunca mostrar el catálogo de otro participante ni la homepage de AURUM LAB por defecto.
- Mantener `www.tallerdeljoyero.com/{slug}` como dirección de recuperación.
- No redirigir automáticamente ni cambiar canonical hasta validar el piloto.

### 11.4 Condiciones previas al código de resolución

No implementar todavía la resolución `Host → catálogo` hasta conocer:
- el dominio exacto de prueba;
- quién administra sus DNS;
- si el deployment actual admite custom hostnames y cómo se aprovisiona TLS;
- si el piloto se realizará en el dominio raíz o en un subdominio.

**Conclusión:** el registro y la verificación de propiedad ya están parcialmente implementados. La pieza crítica que falta no es volver a crear la tabla o el TXT, sino confirmar la infraestructura multi-host y añadir la resolución segura del hostname en el servidor.