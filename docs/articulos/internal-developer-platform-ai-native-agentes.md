# Internal Developer Platform AI-native: qué cambia cuando los agentes también usan la plataforma

_2026-12-17 · 15 min de lectura_

Una Internal Developer Platform (IDP) se diseñó para una persona que abre un portal, elige una plantilla y sigue un camino recomendado. Los agentes de IA piden lo mismo (ambientes, despliegues, permisos, información) por otra vía y a otro ritmo. Este artículo analiza cinco textos publicados en 2026 sobre plataformas AI-native, compara lo que proponen con lo que demuestran y suma una lectura propia: buena parte de los controles que hoy se discuten para agentes ya se resolvió, con otros nombres, en los sistemas de pago.

## Resumen

- Las cinco fuentes tratan a los agentes como usuarios de la plataforma, y ninguna propone construir una separada para ellos. Cuatro piden además una identidad propia para cada agente o tarea; el caso de Cloudflare describe atribución por usuario.
- Una IDP madura ya tiene catálogo, pipelines, políticas y observabilidad. Lo que suele faltar son contratos legibles por máquinas, identidad por tarea y registro de quién actuó en nombre de quién.
- Los controles tienen que aplicarse fuera del modelo. Una instrucción en un prompt orienta al agente, pero no le impide actuar.
- La evidencia pública muestra adopción y volumen. Sobre calidad y estabilidad, las fuentes analizadas aportan pocos datos.

## Las cinco fuentes

La selección busca puntos de vista distintos: una definición, un modelo conceptual, un modelo de madurez, una guía de diseño y un caso real. Cuatro de los cinco textos fueron escritos desde empresas que venden productos o servicios relacionados con el tema, un dato a tener en cuenta al leer sus conclusiones.

_Qué aporta cada artículo y con qué cautela leerlo_

| Fuente | Qué aporta | Cautela |
|---|---|---|
| Johnbosco Ejiofor, Platform Engineering (agosto) | Una definición de IDP AI-native apoyada en identidad, guardrails y orquestación | Es una síntesis de prácticas y productos, sin un caso medido |
| Lakmal Warusawithana, blog de la CNCF (julio) | Un modelo en el que aplicaciones, recursos y agentes son entidades de primera clase, con el contexto como base | Publicación de un miembro (WSO2), que usa OpenChoreo como ejemplo |
| Kaspar von Grünberg, Weave Intelligence (septiembre) | Cuatro niveles de autonomía y tres tipos de camino: probabilístico, determinístico e híbrido | Propone una categoría nueva, sobre la que la firma publica investigación y guías |
| Shamieh, Benyaminov y Eastham, Datadog (agosto) | La guía de diseño más concreta: contratos, despacho de tareas, puntos de control y límites de reintento | Los ejemplos usan productos propios |
| Thakur, Roe-Meschke y Bhatia, Cloudflare (abril) | Un caso en producción, con arquitectura y cifras de uso | La plataforma funciona sobre los productos que la empresa vende |

## Qué significa "AI-native" en una plataforma interna

El término se usa con significados distintos. Agregar un asistente conversacional al portal mejora la búsqueda, pero la plataforma sigue pensada para una persona que lee la respuesta y actúa. Ejiofor propone un criterio más exigente: una IDP AI-native combina herramientas y plantillas accesibles por máquinas con identidades únicas, mínimo privilegio, políticas que se aplican de forma efectiva, orquestación, supervisión humana y observabilidad de punta a punta.

Una forma práctica de distinguirlas es preguntar quién puede completar una tarea. En una **IDP con asistente**, el agente explica cómo pedir un ambiente. En una **IDP AI-native**, el agente puede pedirlo con su propia identidad, dentro de un límite conocido, y el pedido queda registrado igual que el de cualquier integrante del equipo.

El artículo de la CNCF agrega un matiz relevante para la arquitectura: portal, línea de comandos, API y MCP (Model Context Protocol) son interfaces distintas sobre la misma plataforma. Cambia la puerta de entrada y se mantienen las reglas. Von Grünberg prefiere un nombre nuevo, Agentic Engineering Platform, aunque la presenta como evolución de la IDP y advierte que, sin una buena IDP, conviene no empezar por ahí.

## Qué se reutiliza, qué se adapta y qué se agrega

Para un equipo de Plataforma con años de trabajo acumulado, la pregunta útil es cuánto de lo existente sirve. La siguiente tabla combina las propuestas de las cinco fuentes con un criterio propio de clasificación.

_De una IDP existente a una AI-native (elaboración propia a partir de las fuentes)_

| Capacidad | Situación | Qué cambia con agentes |
|---|---|---|
| CI/CD y quality gates | Se reutiliza | Pasan a ser el control principal sobre un resultado probabilístico |
| Políticas como código | Se reutiliza | Se evalúan también en cada llamada a una herramienta |
| Catálogo de servicios | Se adapta | De referencia para personas a dato que habilita o bloquea una acción |
| Golden paths | Se adapta | Del formulario al contrato: entradas tipadas, límites y errores interpretables |
| Observabilidad | Se adapta | Suma trazas de modelo y herramientas, costo por tarea y rechazos de políticas |
| Documentación | Se adapta | Convenciones breves y versionadas en cada repositorio, por ejemplo en `AGENTS.md` |
| Identidad | Se agrega | Identidad propia por agente y credenciales que vencen con la tarea |
| Despacho de tareas | Se agrega | Un paso explícito entre la señal y la ejecución |
| Entorno aislado | Se agrega | Sandbox con red, archivos y tiempo restringidos |
| Gateway de modelos | Se agrega | Punto único para claves, ruteo, costos y retención de datos |

El catálogo merece atención especial. Para una persona, un dueño desactualizado es una molestia: pregunta en un canal y sigue. Para un agente, según Datadog, ese mismo error puede enviar una aprobación al equipo equivocado o llevarlo a subestimar el impacto de un cambio. La recomendación es que, si el dato falta o es contradictorio, el camino limite al agente a operaciones de lectura, pida revisión humana o bloquee la acción.

## El golden path como contrato

Un formulario guía a una persona con textos de ayuda y opciones limitadas. Un agente necesita esa información en forma estructurada. Datadog enumera lo que debería declarar cada acción: descripción clara, entradas y salidas tipadas, esquemas versionados, límites y categorías de error legibles por máquinas, efectos secundarios, precondiciones y requisitos de aprobación.

_Contrato ilustrativo para crear un ambiente efímero (ejemplo propio, sin relación con un producto)_

```yaml
name: create-ephemeral-environment
version: 1.2.0
description: Crea un ambiente temporal para validar un cambio de un servicio.
input:
  service: { type: string, source: catalog }   # debe existir y tener dueño
  commit: { type: string }
  ttl_hours: { type: integer, max: 24 }
  idempotency_key: { type: string, required: true }
preconditions:
  - catalog.owner_verified
  - task.scope_includes(service)
side_effects: [creates_infrastructure, generates_cost]
limits:
  concurrent_per_task: 2
  timeout_minutes: 15
data_policy: synthetic_only        # sin copias de datos productivos
approval: none                     # producción usa otro contrato
errors:
  INVALID_INPUT: { retryable: false, action: fix_input }
  RATE_LIMITED: { retryable: true, action: wait }
  POLICY_DENIED: { retryable: false, action: stop_and_escalate }
```

La lista de errores suele recibir menos atención de la que necesita. Un agente que recibe un "500" genérico tiende a probar de nuevo. Si la respuesta distingue entre un dato inválido, un límite temporal y una política que no se va a levantar, el paso siguiente deja de depender de la interpretación del modelo.

También conviene cuidar cuántas herramientas se exponen. Cloudflare cuenta que las 34 herramientas de su servidor MCP de GitLab consumían cerca de 15.000 tokens por solicitud, un 7,5% de una ventana de 200.000, antes de la primera pregunta. Lo resolvió en su portal de MCP, que reemplaza las definiciones individuales por dos herramientas: una para buscar y otra para ejecutar.

## De la señal al cambio: el despacho de una tarea

Una alerta, un ticket o un aviso de seguridad indican que puede haber trabajo. Datadog insiste en que esa señal no autoriza a ejecutarlo. Entre ambas cosas propone un paso de despacho que verifica el origen, reúne el contexto, asigna una identidad a la tarea y otorga solo las capacidades necesarias.

_Recorrido de una tarea delegada a un agente_

```mermaid
flowchart TD
  S["Señal<br/>alerta, ticket o pedido"] --> D["Despacho<br/>valida origen y alcance,<br/>asigna identidad y credencial temporal"]
  D --> A["Agente en sandbox<br/>propone un cambio"]
  A --> G(["Controles<br/>pruebas, políticas, seguridad"])
  G -- "falla y queda presupuesto" --> A
  G -- "límite alcanzado" --> E["Escalar a una persona<br/>con la evidencia"]
  G -- "aprueba, riesgo alto" --> P["Aprobación humana"]
  G -- "aprueba, riesgo bajo" --> R["Aplicar y registrar"]
  P --> R
```

El diagrama separa dos tipos de paso. El agente interpreta, diagnostica y propone: es trabajo probabilístico. Las pruebas, las políticas y las aprobaciones deciden si el resultado avanza: son pasos determinísticos. El agente puede corregir lo que no pasó un control, pero no puede omitirlo ni declarar cumplida su propia condición de salida. Von Grünberg llama híbridos a estos caminos y ubica ahí las principales ganancias de productividad.

De esa separación se desprende una regla que Ejiofor resume así: los prompts no son controles de seguridad. Escribir "no modificar producción" influye en el comportamiento del modelo. No entregarle una credencial de producción lo impide.

## Una lectura desde los sistemas de pago

Al trabajar en banca y medios de pago se aprende pronto que una operación puede repetirse, quedar a mitad de camino o terminar sin que nadie reciba la respuesta. Las recomendaciones para agentes describen problemas muy parecidos. En [MiCuota, un proyecto propio](/blog/webhooks-pagos-maquinas-de-estado/), cada cobro se modeló como una máquina de estados con idempotencia y un registro de eventos. El paralelo con una tarea de agente es directo.

_Controles equivalentes entre un pago y una tarea de agente (elaboración propia)_

| Problema | En un sistema de pagos | En una plataforma para agentes |
|---|---|---|
| La solicitud se repite | Clave de idempotencia: el segundo intento devuelve el primer resultado | La misma clave en toda operación que modifica estado |
| No se sabe si se ejecutó | Consultar el estado antes de reintentar | Retomar desde el último punto de control, con la misma identidad de tarea |
| El proceso queda abierto | Estados finales explícitos: aprobado, rechazado, vencido | Completada, fallida, cancelada, vencida, escalada |
| Hay que explicar lo ocurrido | Ledger de eventos con origen y fecha | Auditoría con agente, recurso, política aplicada y resultado |
| Alguien actúa por otro | Consentimiento con alcance y vencimiento | Registro separado de quien actúa y quien delega |
| Quien inicia no debe aprobar | Segregación de funciones | El agente no aprueba su propio cambio |

La comparación tiene un límite. Los estados de un pago se conocen de antemano, mientras que un agente elige su recorrido en cada ejecución. Por eso no alcanza con validar transiciones: también hay que acotar intentos, tiempo y gasto. Aun así, para equipos de fintech el punto de partida es favorable. Muchos de estos patrones ya están en sus servicios y pueden trasladarse a la plataforma interna.

El registro de la delegación es un buen ejemplo. Datadog cuenta que, cuando uno de sus agentes actúa a pedido de alguien, la auditoría guarda al agente como actor y a la persona como delegante. En un entorno regulado, esa diferencia permite responder quién hizo el cambio y con qué autoridad, dos preguntas que una clave compartida deja sin respuesta.

## Qué muestra el caso de Cloudflare

Cloudflare publicó en abril el resultado de once meses de trabajo. En los 30 días anteriores, 3.683 personas habían usado herramientas de programación con IA: el 60% de la empresa y el 93% de Investigación y Desarrollo. Su portal interno reunía 13 servidores MCP con más de 182 herramientas detrás de un único acceso.

Tres decisiones resultan trasladables a organizaciones de otro tamaño:

- **Un punto de paso único desde el primer día.** Las solicitudes a los modelos pasan por un proxy propio. Al comienzo era más simple conectar los clientes directamente, pero ese punto permitió agregar después atribución por usuario, catálogo de modelos y permisos sin tocar cada equipo. Además, no hay claves de API en las computadoras.
- **El catálogo antes que las herramientas.** El equipo explica que, para construir servidores MCP útiles, primero necesitó datos estructurados sobre servicios, dueños y dependencias. Los tenía en Backstage, con más de 2.000 servicios registrados.
- **Contexto corto, revisado por sus dueños.** Generaron archivos `AGENTS.md` para unos 3.900 repositorios y los enviaron como merge requests. También advierten que un archivo desactualizado puede ser peor que no tenerlo.

La cifra más difundida es el aumento de merge requests: el promedio móvil de cuatro semanas pasó de unas 5.600 a más de 8.700 por semana. Es una medida de actividad. El artículo no informa la evolución de defectos, incidentes o reversiones, de modo que no permite concluir que el software haya mejorado en la misma proporción.

La distinción importa porque el informe DORA 2025, basado en casi 5.000 respuestas, encontró una relación positiva entre adopción de IA y throughput, y una negativa con la estabilidad de las entregas. El mismo informe señala una correlación directa entre la calidad de la plataforma interna y la capacidad de obtener valor de la IA. Es una correlación, no una prueba de causa, pero apunta en la misma dirección que las cinco fuentes.

## Cuánta autonomía y con qué condiciones

Von Grünberg distingue cuatro niveles según la participación humana y sostiene que la mayoría de las empresas está en el primero. La última columna es un agregado propio: la condición que debería cumplirse antes de avanzar.

_Niveles de autonomía y condición para avanzar_

| Nivel | Qué hace la persona | Qué exige a la plataforma | Condición para avanzar (criterio propio) |
|---|---|---|---|
| 1. En el ciclo | Aprueba línea por línea | Conocimiento de la organización legible por máquinas | Pruebas confiables y catálogo con dueños verificados |
| 2. Sobre el ciclo | Inicia la tarea y verifica el comportamiento | Identidad, sandbox, límites y ciclos de validación | Trazas completas y tasa de rechazo estable |
| 3. Orquestación | Interviene por excepción | Ejecución en segundo plano, estado persistente, promoción por reglas | Reversión probada y clasificación de riesgo auditada |
| 4. Autonomía plena | Define restricciones y escalamiento | Planificación y autocorrección dentro de límites | El autor lo presenta como proyección, sin evidencia amplia de campo |

En un punto la lectura propia es más conservadora. En el nivel 2, von Grünberg plantea que la persona revise resultados agregados y no cada diferencia de código. Puede funcionar en actualizaciones de dependencias o cambios mecánicos con buena cobertura. En sistemas que mueven dinero o datos personales, la revisión del cambio sigue siendo parte del control, porque alguien tiene que poder explicarlo después.

Por eso resulta más práctico asignar el nivel **por tipo de tarea** que a toda la organización. Un mismo equipo puede estar en el nivel 2 para documentación y en el 1 para el cálculo de una liquidación.

## En qué orden construirla

El equipo de Arquitectura y SaaS que lidero trabaja para diez equipos internos. Allí los servidores MCP redujeron la integración de un sistema de semanas a horas, mientras que la memoria, la validación y la observabilidad avanzaron más despacio. Esa experiencia, que describí en [las siete capas de una plataforma para agentes](/blog/plataforma-para-agentes-de-ia-7-capas/), sugiere una advertencia: es más fácil conectar agentes que comprobar su trabajo. El orden propuesto busca compensar esa tendencia.

1. **Sanear el catálogo** de los servicios que participarán del piloto: dueño, criticidad, dependencias y ambientes.
2. **Elegir un golden path existente**, frecuente y reversible, y escribir su contrato. Crear un ambiente efímero o actualizar una dependencia son buenos candidatos.
3. **Dar identidad propia al agente**, con credenciales temporales y sin reutilizar las de una persona.
4. **Conectar los controles actuales** (pruebas, análisis de seguridad, políticas) como condición para avanzar, con un máximo de intentos y de gasto.
5. **Registrar cada ejecución** de punta a punta: señal, contexto, acciones, decisiones de política y resultado.
6. **Exponer el camino por MCP** recién entonces, y comparar los resultados con los del mismo camino recorrido por personas.

_Indicadores para decidir si ampliar el alcance (propuesta propia)_

| Pregunta | Indicador |
|---|---|
| ¿El camino funciona? | Tareas completadas sin intervención, por tipo de tarea |
| ¿El resultado sirve? | Cambios revertidos o con defectos, comparados con los de origen humano |
| ¿Los límites actúan? | Rechazos de política y tareas detenidas por presupuesto |
| ¿La revisión da abasto? | Tiempo de espera y tamaño de los cambios en revisión |
| ¿Vale lo que cuesta? | Costo por tarea aceptada, con modelos, cómputo y tiempo de revisión |

## Preguntas para evaluar una plataforma

1. ¿Un agente puede descubrir qué ofrece la plataforma y con qué límites, sin conocimiento informal del equipo?
2. ¿Cada acción muestra qué agente la hizo, para qué tarea y por delegación de quién?
3. ¿Qué ocurre si la misma solicitud llega dos veces?
4. ¿Qué control impediría un cambio en producción si el agente ignorara sus instrucciones?
5. ¿Qué hace la plataforma cuando el catálogo no tiene un dueño válido?
6. ¿Se puede revocar el acceso de un agente sin afectar a personas ni a otros agentes?
7. ¿Las personas y los agentes pasan por las mismas políticas, aunque usen interfaces distintas?

## Conclusión

Las cinco fuentes describen una continuidad más que una ruptura. El trabajo acumulado en catálogos, pipelines y políticas conserva su valor, y en muchos casos lo aumenta, porque es lo que permite delegar con control. Lo nuevo se concentra en la identidad, los contratos, el despacho y la trazabilidad de cada tarea.

Queda pendiente la evidencia. Hay arquitecturas detalladas y cifras de adopción, pero todavía pocos datos públicos sobre calidad, estabilidad y costo total. Hasta que existan, cada organización necesita su propia línea de base y una ampliación gradual, tarea por tarea.

## Referencias

### Los cinco artículos analizados

- Johnbosco Ejiofor. [Designing Internal Developer Platforms for AI Agents: Identity, Guardrails, and Autonomous Workflows](https://platformengineering.com/features/designing-internal-developer-platforms-for-ai-agents-identity-guardrails-and-autonomous-workflows/). Platform Engineering, 7 de agosto de 2026.
- Lakmal Warusawithana. [Platform engineering for the agentic enterprise: Managing applications, resources, and AI agents](https://www.cncf.io/blog/2026/07/21/platform-engineering-for-the-agentic-enterprise-managing-applications-resources-and-ai-agents/). CNCF, 21 de julio de 2026.
- Kaspar von Grünberg. [From IDP to AEP: Why platform engineers now build Agentic Engineering Platforms](https://platformengineering.org/blog/from-idp-to-aep). Weave Intelligence, 23 de septiembre de 2026, actualizado el 11 de diciembre.
- Candace Shamieh, Shlomo Benyaminov y James Eastham. [Golden Paths for AI agents: What changes when platform users aren't human?](https://www.datadoghq.com/blog/golden-paths-for-ai-agents/). Datadog, 25 de agosto de 2026.
- Ayush Thakur, Scott Roe-Meschke y Rajesh Bhatia. [The AI engineering stack we built internally — on the platform we ship](https://blog.cloudflare.com/internal-ai-engineering-stack/). Cloudflare, 20 de abril de 2026.

### Dato complementario

- Nathen Harvey y Derek DeBellis. [Announcing the 2025 DORA Report: State of AI-Assisted Software Development](https://cloud.google.com/blog/products/ai-machine-learning/announcing-the-2025-dora-report). Google Cloud, 23 de septiembre de 2025.

---

**En síntesis: una Internal Developer Platform AI-native extiende la plataforma existente para que personas y agentes usen las mismas capacidades bajo las mismas reglas. El trabajo nuevo está en los contratos, la identidad por tarea, los controles fuera del modelo y la trazabilidad. Conviene empezar por un camino frecuente y reversible, y ampliar la autonomía cuando los resultados se puedan comprobar.**
