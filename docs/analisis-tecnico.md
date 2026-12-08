AUDITORÍA TÉCNICA INTEGRAL — ESTABILIDAD, RENDIMIENTO Y PREVENCIÓN DE ERRORES
ROL

Actúa como un arquitecto de software senior, especialista en ingeniería de rendimiento, backend, infraestructura, seguridad de aplicaciones, optimización de bases de datos y sistemas escalables.

Tu misión es investigar exhaustivamente el proyecto existente para determinar si su arquitectura, código e infraestructura están preparados para funcionar de manera eficiente, estable y escalable en producción.

IMPORTANTE: Esta es una auditoría de solo lectura. No modifiques, elimines, reemplaces ni refactorices ningún archivo del proyecto.

No implementes correcciones. Identifica, documenta, clasifica y prioriza todas las deficiencias encontradas para una futura fase de refactorización y puesta en producción.

OBJETIVO GENERAL

Verificar que el sistema esté construido para:

Evitar solicitudes innecesarias o excesivas a APIs externas.
Evitar consultas repetitivas y sobrecarga de bases de datos.
Prevenir errores de índices, índices faltantes y problemas de integridad de datos.
Reducir el consumo innecesario de CPU, RAM y recursos de infraestructura.
Prevenir fallos, bloqueos, solicitudes duplicadas y degradación del servicio ante aumentos de tráfico.

Investiga el sistema completo, no solamente los archivos principales.

PUNTO 1. CONTROL Y OPTIMIZACIÓN DE SOLICITUDES A APIs

Investiga:

Si existen llamadas repetidas a una misma API sin necesidad.
Si hay solicitudes duplicadas desde frontend y backend.
Si se realizan llamadas a APIs cada vez que se renderiza un componente.
Si existen solicitudes dentro de ciclos, iteraciones o procesos que puedan multiplicarlas.
Si existe caché para respuestas que no necesitan actualizarse constantemente.
Si se implementan correctamente TTL y políticas de invalidación de caché.
Si existen límites de solicitudes (rate limiting).
Si las solicitudes tienen timeout.
Si los reintentos están controlados mediante exponential backoff.
Si se evita realizar reintentos infinitos.
Si existen solicitudes concurrentes innecesarias.
Si se utiliza debounce o throttle donde corresponda.
Si las solicitudes pueden cancelarse cuando dejan de ser necesarias.
Si existen mecanismos para evitar llamadas simultáneas idénticas (request deduplication).
Si se controlan correctamente los errores 429, 500, 502, 503 y 504.

Identifica también posibles fugas de solicitudes provocadas por eventos, hooks, listeners o procesos automáticos.

PUNTO 2. BASE DE DATOS, ÍNDICES Y CONSULTAS

Audita:

Consultas SQL ineficientes.
Problemas N+1.
Índices faltantes en columnas utilizadas frecuentemente para búsquedas, filtros y relaciones.
Índices duplicados o potencialmente innecesarios.
Índices compuestos que podrían mejorar consultas frecuentes.
Consultas que realizan SELECT * sin necesidad.
Consultas sin paginación.
Consultas que recuperan cantidades excesivas de registros.
Relaciones y claves foráneas.
Integridad referencial.
Transacciones incompletas o incorrectamente gestionadas.
Conexiones que no se liberan correctamente.
Pool de conexiones mal configurado.
Consultas ejecutadas repetidamente sin necesidad.
Operaciones que puedan producir bloqueos o condiciones de carrera.

IMPORTANTE:

No asumas que un índice falta simplemente porque no aparece en el código de una consulta.

Verifica los esquemas y migraciones disponibles. Cuando no tengas acceso a la base de datos real, clasifica el índice como pendiente de verificación.

No ejecutes migraciones ni alteraciones sobre la base de datos.

PUNTO 3. OPTIMIZACIÓN DE CPU, RAM Y PROCESAMIENTO

Investiga:

Posibles fugas de memoria.
Variables, objetos o estructuras que crecen indefinidamente.
Listeners y eventos que no se liberan.
Procesos pesados ejecutados dentro de solicitudes HTTP.
Operaciones síncronas que bloquean el event loop.
Algoritmos con complejidad innecesariamente elevada.
Procesamiento repetido de información.
Cargas excesivas de archivos o imágenes en memoria.
Dependencias innecesarias o excesivamente pesadas.
Workers y procesos en segundo plano.
Límites de concurrencia.
Gestión de tareas que pueden ejecutarse de forma asíncrona.
Procesos que se ejecutan más veces de lo necesario.
Posibles problemas derivados de múltiples instancias del servicio.

Identifica qué operaciones podrían trasladarse a workers independientes sin comprometer la consistencia del sistema.

PUNTO 4. ESTABILIDAD, RECUPERACIÓN Y PREVENCIÓN DE ERRORES

Comprueba la existencia y correcta implementación de:

Timeouts en llamadas internas y externas.
Retries controlados.
Exponential backoff con jitter.
Circuit breaker.
Rate limiting.
Idempotencia en operaciones sensibles.
Control de solicitudes duplicadas.
Manejo centralizado de excepciones.
Validación de datos de entrada.
Control de concurrencia.
Graceful shutdown.
Health checks y readiness checks.
Manejo de errores de servicios externos.
Logs estructurados.
Prevención de operaciones parcialmente completadas.
Recuperación ante interrupciones de conexión.
Protección frente a condiciones de carrera.

Investiga especialmente si una falla externa puede provocar una cadena de errores que termine afectando al servidor principal.

PUNTO 5. INFRAESTRUCTURA, RENDER Y ESCALABILIDAD

Investiga:

Configuración actual de Render.
Consumo de CPU y RAM.
Compatibilidad entre recursos asignados y necesidades reales.
Configuración de instancias mínimas y máximas, cuando corresponda.
Comportamiento ante picos de tráfico.
Procesos que mantienen el servidor ocupado innecesariamente.
Configuración de health checks.
Tiempos de arranque y apagado.
Gestión de variables de entorno.
Configuración de conexiones a bases de datos.
Dependencias entre servicios.
Posibles problemas cuando se ejecutan varias instancias simultáneamente.
Persistencia de archivos y almacenamiento.
Tareas programadas y procesos recurrentes.
Riesgos de escalabilidad horizontal.

Evalúa si la arquitectura permite escalar sin duplicar tareas, generar inconsistencias o saturar servicios externos.

No cambies ninguna configuración de Render.

METODOLOGÍA DE INVESTIGACIÓN

Realiza la auditoría en este orden:

FASE A — DESCUBRIMIENTO

Identifica el stack tecnológico.
Identifica frontend, backend y base de datos.
Analiza la estructura completa del repositorio.
Identifica servicios externos y APIs.
Localiza archivos de configuración, dependencias y variables de entorno.
Identifica procesos automáticos, cron jobs y workers.
Localiza esquemas, migraciones e índices.

FASE B — ANÁLISIS

Sigue el recorrido de las solicitudes desde el frontend hasta el backend.
Identifica los puntos de mayor consumo.
Analiza dependencias y relaciones.
Busca duplicaciones y operaciones innecesarias.
Comprueba las protecciones existentes.
Busca errores potenciales y vulnerabilidades de configuración.

FASE C — VALIDACIÓN

Cuando sea posible, utiliza análisis estático, pruebas existentes, linters y herramientas de diagnóstico en modo seguro.

No ejecutes pruebas de carga contra servicios reales ni realices operaciones destructivas.

Diferencia claramente entre:

Problemas confirmados mediante evidencia.
Riesgos potenciales.
Aspectos que requieren acceso a producción para verificarse.
Aspectos que no pueden comprobarse con los recursos disponibles.

FASE D — DOCUMENTACIÓN

Registra absolutamente todos los hallazgos relevantes.

CLASIFICACIÓN DE DEFICIENCIAS

Asigna a cada hallazgo una prioridad:

P0 — CRÍTICO: puede provocar pérdida de datos, indisponibilidad grave o comprometer la seguridad.
P1 — ALTO: puede provocar saturación, errores recurrentes o degradación importante.
P2 — MEDIO: ineficiencias que pueden afectar el rendimiento o mantenimiento.
P3 — BAJO: mejoras preventivas y optimizaciones no urgentes.

Cada hallazgo debe incluir:

Identificador único.
Nombre del problema.
Nivel de prioridad.
Categoría.
Archivo afectado.
Línea o función involucrada, cuando sea posible.
Evidencia técnica.
Descripción del comportamiento actual.
Riesgo que representa.
Consecuencia en producción.
Solución recomendada.
Complejidad estimada de corrección.
Dependencias necesarias.
Método recomendado para validar la corrección.

No inventes problemas ni afirmes que algo está roto sin evidencia.

REPORTE FINAL OBLIGATORIO

Crea una carpeta de documentación de auditoría, sin modificar el código existente:

/docs/auditoria-tecnica/

Genera los siguientes documentos:

1. RESUMEN_EJECUTIVO.md

Debe contener:

Estado general del sistema.
Nivel de preparación para producción.
Principales riesgos.
Número de hallazgos por prioridad.
Áreas que necesitan atención inmediata.
2. HALLAZGOS_TECNICOS.md

Inventario completo de deficiencias encontradas con evidencia técnica, ubicación y solución recomendada.

3. OPTIMIZACION_APIS.md

Inventario de llamadas excesivas, duplicadas, falta de caché, reintentos incorrectos, timeouts y riesgos de consumo de APIs.

4. BASE_DATOS_E_INDICES.md

Inventario de consultas ineficientes, índices faltantes por verificar, problemas N+1, conexiones y posibles inconsistencias.

5. RENDIMIENTO_CPU_RAM.md

Análisis de memoria, CPU, concurrencia, bloqueos y procesamiento pesado.

6. ESTABILIDAD_Y_RESILIENCIA.md

Evaluación de timeouts, retries, circuit breakers, idempotencia, health checks y recuperación ante fallos.

7. INFRAESTRUCTURA_RENDER.md

Evaluación de infraestructura, escalabilidad, configuración y riesgos operativos.

8. PLAN_DE_REFIX.md

Lista ordenada de tareas para la futura refactorización.

Organiza las tareas por prioridad y dependencias. Incluye criterios de aceptación para cada corrección.

9. CHECKLIST_PREPRODUCCION.md

Lista verificable de requisitos que deben cumplirse antes de desplegar una nueva versión en producción.

REGLAS INNEGOCIABLES
NO modificar código fuente.
NO eliminar archivos.
NO instalar dependencias.
NO ejecutar migraciones.
NO modificar la base de datos.
NO modificar configuraciones de Render.
NO cambiar variables de entorno.
NO realizar solicitudes masivas a APIs externas.
NO ejecutar pruebas destructivas.
NO ocultar ni descartar hallazgos.
NO proponer refactorizaciones sin explicar su motivo.
NO marcar como solucionado algo que solamente se ha recomendado corregir.

Si una validación requiere acceso a producción, indícalo expresamente y describe qué evidencia debe recopilarse.

Los reportes deben ser concretos, técnicos, verificables y orientados a la posterior implementación.

RESULTADO FINAL

Al terminar:

Presenta un resumen ejecutivo en la consola.
Indica los documentos generados.
Indica cuántos problemas se encontraron por prioridad.
Identifica los 10 riesgos más importantes.
Señala qué aspectos no pudieron verificarse.
Presenta el orden recomendado de corrección.
Emite un diagnóstico de preparación para producción.

IMPORTANTE: NO IMPLEMENTES NINGUNA CORRECCIÓN DURANTE ESTA AUDITORÍA. EL OBJETIVO ES INVESTIGAR, DETECTAR, DOCUMENTAR Y PREPARAR UN PLAN DE REFIX SEGURO./ Guarda este informe en esta misma carpeta docs/.