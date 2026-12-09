# Plataforma para agentes de IA: las 7 capas que la sostienen

_2026-12-09 · 8 min de lectura_

Un equipo tiene un agente que abre pull requests. Otro pega código en un chat. Un tercero conectó un asistente a su base de datos y nadie más lo sabe. Todos van más rápido y ninguno puede decir cuánto cuesta, qué permisos dio o si la calidad mejoró. Es velocidad local y caos global.

Un modelo más potente no corrige eso. La autonomía depende de los permisos, las pruebas, el contexto y los controles que rodean al modelo. Construir una **plataforma para agentes de IA** es ofrecer todo eso como un producto a los equipos de desarrollo.

Parto de las "7 capas base de una fábrica autónoma de software", una infografía de Gabriel González. La lectura desde Plataforma es mía.

## De "fábrica" a "plataforma"

Una fábrica funciona porque sus procesos se repiten, cada rol es claro, la calidad se controla y cada pieza se puede rastrear. Una fábrica de software con IA necesita lo mismo.

Un equipo de Plataforma ya trabaja así. Cuando convierte una buena práctica en una plantilla de servicio o en un pipeline listo para usar, otros equipos pueden aplicarla sin pedir permiso ni reinventarla. Eso es un **golden path**: el camino correcto resulta también el más fácil, y se puede salir de él con una razón.

Con los agentes cambia el usuario. El camino lo recorren personas y también programas que actúan por ellas, más rápido y con menos criterio. Por eso, en platform engineering e IA, los límites tienen que estar en el sistema. Un agente no recuerda lo que se acordó en una reunión.

## Las 7 capas de una plataforma para agentes de IA

### 1. Agent Definitions: qué puede hacer cada agente

- **Qué es:** La ficha de cada agente: su rol, sus permisos y los criterios con los que su trabajo se da por bueno.
- **Qué ofrece Plataforma:** Plantillas por tipo de tarea, como revisar código o actualizar dependencias. Viven en un repositorio y se cambian por pull request.
- **Guardrail clave:** Permisos mínimos por entorno. Un agente de desarrollo no tiene credenciales de producción.
- **Cómo se mide:** Porcentaje de agentes creados desde una plantilla y tiempo hasta tener uno funcionando.
- **Si falta:** Los agentes usan el token personal de quien los configuró.

### 2. Agentic Loops: planificar, ejecutar, verificar y corregir

- **Qué es:** El ciclo con el que un agente intenta una tarea, revisa el resultado y vuelve a probar.
- **Qué ofrece Plataforma:** Un ciclo conectado al CI/CD existente. El agente recibe las mismas pruebas y análisis que cualquier persona del equipo.
- **Guardrail clave:** Un máximo de iteraciones y de gasto por tarea. Al alcanzarlo, el agente se detiene y pide ayuda.
- **Cómo se mide:** Tareas terminadas sin intervención e iteraciones promedio por tarea.
- **Si falta:** Un agente pasa la noche corrigiendo el mismo test, y alguien se entera por la factura.

### 3. Agentic Memory: lo que se conserva entre sesiones

- **Qué es:** Las decisiones, convenciones y reglas de negocio que el agente puede consultar sin que nadie se las repita.
- **Qué ofrece Plataforma:** Una fuente de verdad compartida, escrita para personas y agentes, donde cada documento tiene dueño y fecha de revisión.
- **Guardrail clave:** Lo que el agente aprende no entra en la memoria común sin revisión. Un error guardado se repite en todos los equipos.
- **Cómo se mide:** Porcentaje de documentos revisados en plazo y correcciones repetidas sobre un mismo tema.
- **Si falta:** Cada sesión empieza explicando otra vez la arquitectura.

### 4. Skill Garden: capacidades que se reutilizan

- **Qué es:** Un catálogo de instrucciones y conexiones listas para usar. Incluye servidores **MCP** (Model Context Protocol), el estándar que conecta agentes con sistemas externos.
- **Qué ofrece Plataforma:** Un catálogo curado y versionado. En nuestro caso, los MCP llevaron la integración de semanas a horas.
- **Guardrail clave:** Nada entra sin revisión de seguridad. Un skill de terceros es código ajeno con acceso a sistemas propios.
- **Cómo se mide:** Equipos que reutilizan cada skill y tiempo para integrar un sistema nuevo.
- **Si falta:** Cinco equipos mantienen cinco conectores al mismo gestor de tickets.

### 5. Model Garden: el modelo adecuado para cada tarea

- **Qué es:** Los modelos disponibles y las reglas para elegir entre ellos según calidad, costo y sensibilidad de los datos.
- **Qué ofrece Plataforma:** Un **gateway**, es decir, una entrada única que autentica, dirige cada tarea a un modelo y muestra el gasto por equipo.
- **Guardrail clave:** Un presupuesto por equipo y una lista de datos que no pueden salir de la organización.
- **Cómo se mide:** Costo por tarea completada y porcentaje del tráfico que pasa por el gateway.
- **Si falta:** Se usa el modelo más caro para todo y nadie sabe quién gasta qué.

### 6. Agentic QA: evidencia antes del merge

- **Qué es:** La verificación del trabajo del agente en un entorno aislado.
- **Qué ofrece Plataforma:** Entornos efímeros, que se crean para cada cambio y se destruyen después, y quality gates integrados al pipeline.
- **Guardrail clave:** Sin evidencia no hay merge. "Funciona", dicho por un agente, no cuenta: hacen falta pruebas ejecutadas y resultados que se puedan revisar.
- **Cómo se mide:** Defectos que llegan a producción y cambios de agentes rechazados en revisión.
- **Si falta:** Los pull requests se acumulan porque revisar lleva más tiempo que generar.

### 7. Deployment & Observability: ver qué hizo el agente

- **Qué es:** El despliegue de los cambios y el seguimiento de los agentes que los produjeron.
- **Qué ofrece Plataforma:** Trazas, costos y errores de cada agente en los tableros que los equipos ya usan.
- **Guardrail clave:** Toda acción queda registrada y todo despliegue se puede revertir.
- **Cómo se mide:** Porcentaje de ejecuciones con traza completa y tiempo para detectar una falla.
- **Si falta:** Ante un incidente, nadie puede reconstruir qué hizo el agente.

### Cómo se conectan

Las definiciones fijan los límites. Los loops trabajan dentro de ellos con memoria, skills y modelos. QA comprueba el resultado, y la observabilidad muestra qué corregir en la memoria y en los skills.

Por eso una capa aislada rinde poco. Un catálogo de skills sin definiciones reparte accesos sin control. Un loop sin QA produce errores más rápido. Y la observabilidad sin memoria registra la misma falla todas las semanas.

## Mi experiencia: diez equipos y siete capas desparejas

Lidero un equipo de Arquitectura y SaaS que trabaja para diez equipos internos. Tenemos las siete capas, con madurez dispar. Agent Definitions, Skill Garden y Model Garden están más avanzadas. Loops, memoria, QA y observabilidad tienen más camino por delante.

La división dice algo. Avanzamos más en lo que les permite actuar a los agentes que en lo que comprueba su trabajo. Mientras esa distancia exista, ampliar la autonomía sería un error.

El avance más visible fue con los MCP. Conectamos APIs internas, repositorios, CI/CD, tickets, documentación y datos de observabilidad. Integrar un sistema pasó de semanas a horas.

La resistencia tuvo cuatro formas: desconfianza en la calidad, preocupación por los datos, temor a perder autonomía y falta de tiempo. Las cuatro eran razonables. Respondimos con guardrails visibles desde el principio, adopción voluntaria y acompañamiento a los equipos.

Medimos adopción, tiempos de delivery y calidad. Las tres juntas, porque por separado engañan: un equipo puede usar mucho los agentes, entregar antes y sumar defectos.

Cuatro decisiones siguen en manos de una persona:

- **El merge**, porque alguien del equipo va a mantener ese código.
- **El pase a producción**, porque alguien responde si falla.
- **Los permisos y los datos**, porque un acceso de más no siempre se puede deshacer.
- **La arquitectura y las prioridades**, porque dependen de un contexto de negocio que el agente no tiene.

## Cómo empezar: los primeros 90 días

**Días 1 a 30: escuchar.** Hablar con los equipos y hacer un inventario: qué agentes usan, con qué permisos y en qué pierden tiempo. Registrar también los tiempos de delivery y los defectos actuales. Sin esa línea de base, después no hay con qué comparar.

**Días 31 a 60: pavimentar.** Elegir una o dos capas, las de mayor fricción, y lanzar un solo golden path con un equipo piloto. Por ejemplo, una plantilla de agente para actualizar dependencias, con permisos mínimos y pruebas obligatorias. Los golden paths para agentes se validan igual que cualquier producto: con alguien que los use.

**Días 61 a 90: medir.** Comparar adopción, tiempos y calidad con la línea de base. Si el equipo piloto vuelve a su método anterior, el problema suele estar en el camino. Corregirlo antes de sumar al segundo equipo.

Para ordenar el resto de las herramientas, escribí sobre [tooling en equipos de alto desempeño](/blog/tooling-equipos-alto-desempeno-sistemas-ingenieria-ia/).

## Autodiagnóstico: siete preguntas

1. **Agent Definitions:** ¿Un equipo nuevo puede crear un agente con los permisos correctos sin pedirle nada a nadie?
2. **Agentic Loops:** ¿Un agente que no logra su tarea se detiene solo antes de agotar el presupuesto?
3. **Agentic Memory:** ¿Una decisión de arquitectura tomada hoy llega mañana a los agentes de todos los equipos?
4. **Skill Garden:** ¿Un equipo puede encontrar y reutilizar una integración que hizo otro?
5. **Model Garden:** ¿Se puede saber cuánto gastó cada equipo en modelos este mes?
6. **Agentic QA:** ¿Cada cambio de un agente llega a revisión con pruebas ejecutadas en un entorno aislado?
7. **Deployment & Observability:** ¿Se puede reconstruir qué hizo un agente el martes pasado y por qué?

- **De 0 a 2:** hay agentes, todavía sin plataforma. Conviene empezar por las definiciones y los permisos.
- **De 3 a 5:** la base existe. La prioridad es la capa que hoy frena a las demás, a menudo QA.
- **De 6 a 7:** se puede ampliar la autonomía, de a una tarea por vez y con métricas.

## La plataforma pone el límite

La autonomía de los agentes es tan buena como la plataforma que la sostiene. También lo es la developer experience con IA: un equipo delega con tranquilidad cuando sabe qué puede pasar y cómo revertirlo.

Qué construir y quién responde por ello siguen siendo decisiones humanas. Las capas sirven para que esas decisiones se tomen a tiempo y con información.

¿Qué capa le cuesta más a tu equipo? Me interesa leerlo en [LinkedIn](https://www.linkedin.com/in/juliancardozoviggiano/).
