# Starter kit para un entorno de IA, parte 2: del agente al modelo operativo

_2026-12-17 · 16 min de lectura_

La primera parte de este starter kit explicó cómo se comporta un modelo y qué piezas le permiten actuar. Con esa base, una persona puede trabajar bien con un agente. Que lo haga un equipo, y después una organización, plantea otras preguntas: qué reglas se comparten, quién decide, cómo se acompaña a las personas y cómo se sabe si algo mejoró. Esta segunda parte completa "Comprender y diseñar" con tres puntos que van del repositorio al modelo operativo.

## Comprender y diseñar, segunda parte

La [primera parte](/blog/starter-kit-entorno-ia-comprender-disenar/) cubrió los fundamentos de los modelos y de Agentic Engineering. Los puntos que siguen amplían el alcance en cada paso:

- ☐ **Claude Code avanzado y Spec-Driven Development.** Cómo trabaja un equipo en un repositorio.
- ☐ **AI Operating Models y gestión del cambio.** Cómo se organizan varios equipos.
- ☐ **DORA AI Capabilities Model y evaluación de madurez.** Cómo se decide en qué invertir.

Los tres se conectan. Una regla configurada en el repositorio expresa una decisión del modelo operativo, y la evaluación muestra si esa decisión llegó al trabajo diario.

## Punto 1: Claude Code avanzado

Claude Code es el agente de programación de Anthropic. Se toma aquí como caso concreto, y las ideas sirven para otras herramientas. El uso avanzado no consiste en escribir prompts más largos. Consiste en decidir qué queda a criterio del modelo y qué se aplica siempre.

### Orientar y obligar son cosas distintas

La documentación de Anthropic separa dos tipos de instrucciones. Las no determinísticas, como un prompt, `CLAUDE.md` o una skill, las lee el modelo y suele seguirlas, sin garantía. Las determinísticas, como un hook, una regla de denegación o una configuración administrada, las ejecuta el harness sin importar lo que decida el modelo.

_Dónde ubicar cada regla (adaptado de la documentación de Claude Code)_

| Necesidad | Orienta | Obliga |
|---|---|---|
| Convenciones y comandos | `CLAUDE.md` o `AGENTS.md` | Formateador en un hook |
| Procedimientos del equipo | Skill | Skill que solo inicia una persona |
| Acceso a archivos y comandos | Instrucción escrita | Regla `deny`, sandbox |
| Trabajo terminado | Pedir evidencia | Pruebas, hook `Stop`, CI |
| Gasto | Nivel de esfuerzo | Límite de turnos o de presupuesto |
| Última palabra | Resumen del agente | Protección de rama y aprobación humana |

La recomendación de Anthropic es mantener pequeño el conjunto obligatorio. Cada control puede activarse cuando no corresponde y alguien tiene que mantenerlo. Las preferencias quedan como orientación y los hooks se reservan para reglas sin excepciones.

### Un ejemplo: proteger las migraciones aplicadas

En la primera parte, `AGENTS.md` incluía el límite "no modificar migraciones ya aplicadas". Como instrucción, se cumple casi siempre. Este hook la convierte en un control que actúa antes de cada edición.

_.claude/hooks/proteger-migraciones.sh (requiere jq)_

```bash
#!/bin/bash
# Bloquea cambios en migraciones existentes. Permite crear migraciones nuevas.
archivo=$(jq -er '.tool_input.file_path // ""') || {
  echo "Bloqueado: no se pudo leer la entrada del hook" >&2
  exit 2
}

if [[ "$archivo" == *"/db/migration/"* && -e "$archivo" ]]; then
  echo "Bloqueado: $archivo ya existe. Crear una migración nueva." >&2
  exit 2
fi
exit 0
```

_.claude/settings.json, compartido en el repositorio_

```json
{
  "permissions": {
    "ask": ["Bash(git push *)"],
    "deny": ["Read(./.env)", "Read(./secrets/**)"]
  },
  "hooks": {
    "PreToolUse": [
      {
        "matcher": "Edit|Write",
        "hooks": [
          {
            "type": "command",
            "command": "\"$CLAUDE_PROJECT_DIR\"/.claude/hooks/proteger-migraciones.sh"
          }
        ]
      }
    ]
  }
}
```

El script se probó de forma aislada, con entradas en el formato que documenta Claude Code. Rechazó el cambio en una migración existente, permitió crear una nueva, ignoró un archivo Java y bloqueó una entrada ilegible. El código de salida 2 detiene la acción y devuelve el mensaje al agente, que puede corregir el rumbo.

> **Límite del ejemplo:** El hook cubre las herramientas de edición, no un comando de shell que modifique el archivo. También impide corregir una migración recién creada. Por eso conviene repetir la regla en CI, comparando con la rama principal.

### Subagentes y ejecuciones sin supervisión

Un subagente trabaja en su propia ventana de contexto y devuelve un resumen. Resulta útil para búsquedas extensas y para revisiones independientes: si solo recibe herramientas de lectura, no puede modificar lo que revisa. Tiene un costo, porque consume tokens propios y vuelve a reunir contexto.

Para una tarea sin supervisión, la documentación propone cinco preguntas que sirven con cualquier agente: si sabe qué significa terminar, si puede comprobar su trabajo, qué puede tocar, qué lo detiene y quién aprueba el resultado. Si una queda sin respuesta, la tarea todavía necesita a alguien presente.

## Punto 1: Spec-Driven Development

Spec-Driven Development (SDD) propone escribir una especificación antes del código y usarla como referencia para personas y agentes. El término todavía no tiene una definición única. Birgitta Böckeler, de Thoughtworks, distingue tres niveles.

_Niveles de SDD según Böckeler, con una lectura propia sobre su uso_

| Nivel | Qué ocurre con la especificación | Cuándo considerarlo (criterio propio) |
|---|---|---|
| Spec-first | Se escribe antes y se usa para una tarea | Punto de partida para la mayoría de los equipos |
| Spec-anchored | Se conserva para mantener la funcionalidad | Reglas de negocio estables, auditadas o reguladas |
| Spec-as-source | Es lo único que edita una persona | Exploración acotada, con generación repetible |

El mismo análisis, de octubre de 2025, contiene una advertencia útil. Al probar dos herramientas, el proceso resultó excesivo para cambios pequeños: un error menor se transformó en cuatro historias con 16 criterios de aceptación. También observó agentes que no seguían todo lo escrito. Una especificación extensa puede dar una falsa sensación de control.

Las herramientas cambiaron desde entonces. Spec Kit, de GitHub, ofrece hoy procesos separados para construir una funcionalidad, corregir un error y evaluar una idea. El criterio de fondo se mantiene: el detalle debe ser proporcional al riesgo.

_Cuánta especificación necesita un cambio (propuesta propia)_

| Cambio | Especificación | Comprobación |
|---|---|---|
| Texto o ajuste visual | Una frase en el pedido | Revisión visual |
| Corrección de un error | Síntoma, causa esperada y caso que lo reproduce | Prueba que falla antes y pasa después |
| Funcionalidad acotada | Una página con alcance, reglas y exclusiones | Una prueba por cada regla |
| Cambio de dinero, datos o permisos | Lo anterior, más fallas, migración y reversión | Pruebas, revisión especializada y aprobación registrada |

_SPEC.md de una funcionalidad acotada (ejemplo)_

```markdown
# Recepción de webhooks de pago

## Problema
El proveedor puede enviar la misma notificación más de una vez.
Hoy un reintento puede registrar dos veces el mismo cobro.

## Reglas
- R1. Una notificación con firma inválida se rechaza y no cambia el estado.
- R2. Procesar dos veces el mismo evento deja el mismo resultado.
- R3. Un pago finalizado no vuelve a un estado pendiente.

## Fuera de alcance
- Conciliación con el extracto bancario.

## Terminado significa
- R1, R2 y R3 tienen una prueba que menciona su identificador.
- La verificación completa finaliza sin errores.
```

Con Claude Code, el recorrido puede ser simple. Se le pide al agente que haga preguntas hasta poder escribir `SPEC.md`. Una persona revisa el documento. La implementación empieza en una sesión nueva, con el contexto limpio, y al final un subagente compara el cambio con cada regla. Los identificadores permiten saber qué prueba respalda qué requisito.

DORA vincula esta práctica con el foco en el usuario: la especificación traslada al agente una necesidad concreta. Su valor depende de que el problema esté bien planteado. Una especificación correcta de algo que nadie necesita solo acelera el desvío.

## Punto 2: AI Operating Models

Un modelo operativo define cómo una organización convierte una capacidad en resultados: quién decide, quién provee, quién responde y cómo se mide. Para la IA, la pregunta aparece cuando cada equipo ya eligió sus herramientas y nadie puede explicar el costo, los accesos o el efecto conjunto.

_Tres formas de organizarse (caracterización propia)_

| Modelo | Cómo funciona | Favorece | Riesgo |
|---|---|---|---|
| Centralizado | Un equipo define, construye y aprueba | Consistencia y control al comenzar | Se vuelve un cuello de botella |
| Federado | Cada área decide con principios comunes | Cercanía con el problema | Duplicación y controles desparejos |
| Plataforma y equipos | Plataforma ofrece caminos seguros y cada equipo decide su uso | Autonomía con una base compartida | Exige gestionar la plataforma como producto |

En la búsqueda para este artículo no encontré estudios que comparen resultados entre estos modelos. La elección depende del tamaño, la regulación y la madurez de cada organización. Mi preferencia es el tercero, por la experiencia de liderar un equipo que trabaja para diez equipos internos: las capacidades comunes se construyen una vez, y quien conoce el producto decide dónde usarlas.

_Quién decide qué en un modelo de plataforma y equipos (propuesta propia)_

| Decisión | Responde | Participa |
|---|---|---|
| Posición sobre el uso de IA | Dirección de ingeniería | Legal, seguridad, producto y equipos |
| Herramientas y modelos permitidos | Plataforma | Seguridad, compras y equipos usuarios |
| Datos que se pueden compartir | Dueño del dato | Seguridad y legal |
| Reglas del repositorio y especificaciones | Equipo de producto | Plataforma, con plantillas |
| Aprobar y desplegar un cambio | Equipo dueño del servicio | Revisión especializada según el riesgo |
| Operar lo desplegado | Equipo dueño del servicio | Plataforma y SRE |

La última fila suele quedar afuera. En una encuesta de Bain a 293 líderes, de abril de 2026, la resiliencia operativa fue la métrica con menor mejora esperada, y casi dos tercios señalaron como palanca principal aplicar IA al desarrollo. Bain advierte que construir más rápido puede encarecer la operación si no se rediseñan ambas partes. La firma ofrece consultoría en este tema, un dato a considerar al leer sus conclusiones.

## Punto 2: gestión del cambio

Un modelo operativo describe cómo debería funcionar el trabajo. La gestión del cambio se ocupa de que las personas puedan y quieran trabajar así. ADKAR, de Prosci, es un modelo conocido que divide el cambio individual en cinco elementos y ayuda a ubicar dónde se detuvo.

_ADKAR aplicado a la adopción de IA (los ejemplos son propios)_

| Elemento | Señal de que falta | Respuesta posible |
|---|---|---|
| Conciencia | "No entiendo para qué hacemos esto" | Explicar el problema con datos del equipo |
| Deseo | "Va a empeorar mi trabajo" | Hablar del rol y de la calidad, y permitir una adopción gradual |
| Conocimiento | "No sé cómo usarlo en nuestro código" | Trabajar en pares sobre tareas reales |
| Habilidad | "Lo intenté y perdí tiempo" | Reservar tiempo y mejorar contexto, pruebas y herramientas |
| Refuerzo | Se usa un mes y se abandona | Revisar resultados y corregir el camino recomendado |

En mi experiencia, la resistencia tuvo cuatro formas: desconfianza en la calidad, preocupación por los datos, temor a perder autonomía y falta de tiempo. Las cuatro eran razonables. La respuesta combinó controles visibles desde el comienzo, adopción voluntaria y acompañamiento a los equipos. Escuchar la objeción ayuda a distinguir si falta información, confianza o tiempo, tres problemas con soluciones distintas.

### Una posición clara sobre el uso de IA

DORA recomienda que la posición de la organización sea comprensible, conocida y aplicable a cada rol. Sugiere redactarla con ingeniería, legal, seguridad y producto, y ordenar los usos en tres grupos. El siguiente ejemplo adapta esa idea a un equipo de pagos.

- **Permitido:** generar pruebas con datos sintéticos, explicar código o preparar documentación con herramientas aprobadas.
- **Permitido con controles:** modificar lógica de pagos, con especificación, pruebas y revisión de otra persona.
- **Prohibido:** incluir datos de clientes o credenciales en un prompt, o entregar a un agente acceso directo a producción.

También conviene decir qué no se va a medir. Si la cantidad de prompts o de líneas generadas se usa para evaluar a las personas, aumentará el uso, y no necesariamente el valor.

## Punto 3: DORA AI Capabilities Model

DORA presentó este modelo en septiembre de 2025. Partió de 78 entrevistas y evaluó un conjunto de capacidades con una encuesta de casi 5.000 respuestas. Identificó siete que amplifican los beneficios de la IA. Solo una trata sobre la IA como política; las demás son, en buena medida, prácticas de ingeniería y de producto conocidas.

_Las siete capacidades y el efecto de la IA que amplifican, según DORA_

| Capacidad | Efecto que amplifica | Pieza del kit relacionada (lectura propia) |
|---|---|---|
| Posición clara y comunicada sobre IA | Efectividad individual y desempeño de la organización | Política de uso y permisos |
| Ecosistema de datos saludable | Desempeño de la organización | Catálogo, dueños y calidad de datos |
| Datos internos accesibles para la IA | Efectividad individual y calidad del código | RAG, MCP y documentación |
| Control de versiones sólido | Efectividad individual y desempeño del equipo | Commits frecuentes y reversión |
| Trabajo en lotes pequeños | Desempeño del producto, con menos fricción | Especificaciones y tareas acotadas |
| Foco en el usuario | Desempeño del equipo | Problema definido en la especificación |
| Plataforma interna de calidad | Desempeño de la organización | Golden paths, skills y controles comunes |

El resultado sobre el foco en el usuario merece atención. DORA encontró que, cuando falta, la adopción de IA puede tener un efecto negativo en el desempeño del equipo. Más velocidad no compensa una dirección equivocada.

Dos precauciones ayudan a leer el modelo. Se apoya sobre todo en encuestas, que muestran asociaciones y percepciones. Y el propio equipo aclara que evaluó un subconjunto de las capacidades candidatas, de modo que la lista no agota lo que puede influir.

## Punto 3: evaluar la madurez sin reducirla a un número

Las páginas de DORA consultadas ofrecen prácticas, preguntas y métricas, y no una escala de niveles por capacidad. La que sigue es una propuesta propia, pensada para conversar dentro de un equipo. No sirve para compararse con otras empresas.

_Escala de evidencia (propuesta propia)_

| Nivel | Descripción | Evidencia mínima |
|---|---|---|
| 0. Ausente | No existe o nadie la conoce | Ninguna |
| 1. Individual | Depende de algunas personas | Ejemplos aislados |
| 2. Compartida | El equipo la usa de forma habitual | Práctica documentada y casos recientes |
| 3. Verificada | Se mide y se corrige | Datos de varios meses y una mejora realizada |

_Plantilla de evaluación por capacidad (preguntas adaptadas de DORA y propias)_

| Capacidad | Pregunta para el equipo | Evidencia a buscar |
|---|---|---|
| Posición sobre IA | ¿Es claro qué herramientas se pueden usar y con qué datos? | Respuestas coincidentes entre personas, no solo un documento |
| Datos saludables | ¿Se obtiene una respuesta confiable en menos de una hora? | Tiempo de acceso, dueños y fecha de actualización |
| Datos accesibles para la IA | ¿El agente encuentra la fuente correcta con los permisos de quien pregunta? | Consultas exitosas, fallidas y denegadas |
| Control de versiones | ¿Se puede revertir un cambio sin improvisar? | Frecuencia de commits y última reversión probada |
| Lotes pequeños | ¿Un cambio se completa en horas o pocos días? | Tamaño de los cambios y espera en revisión |
| Foco en el usuario | ¿El equipo puede explicar qué problema resuelve el cambio? | Prioridades modificadas por comentarios de usuarios |
| Plataforma interna | ¿El camino recomendado resuelve una tarea completa? | Adopción voluntaria, satisfacción y tareas completadas |

### Cómo realizar la evaluación

1. **Responder por separado.** Cada integrante asigna un nivel y una evidencia antes de conversar.
2. **Discutir las diferencias.** Si una persona marca 3 y otra 1, la distancia aporta más que el promedio.
3. **Elegir una restricción.** Identificar la capacidad que hoy limita el trabajo, sin intentar mejorar las siete a la vez.
4. **Definir un experimento** de seis a ocho semanas, con un cambio concreto, una métrica y una fecha de revisión.
5. **Contrastar con los resultados de entrega**, incluidas la estabilidad y la experiencia de quienes desarrollan y operan.

Conviene evitar el promedio. Un equipo con plataforma en nivel 3 y lotes pequeños en 0 obtiene una cifra aceptable y, aun así, acumula cambios enormes que nadie puede revisar. Publicar un ranking de equipos genera otro problema: incentiva a mejorar la respuesta y no la práctica.

## Cómo se conectan los tres puntos

Un caso ficticio muestra el recorrido completo. Un equipo de pagos adopta un agente y produce más cambios, pero la espera en revisión se duplica.

_Ciclo entre evaluación, decisión y trabajo diario_

```mermaid
flowchart TD
  E["Evaluar capacidades"] --> R["Elegir una restricción<br/>lotes demasiado grandes"]
  R --> O["Modelo operativo<br/>quién decide"]
  R --> T["Repositorio<br/>spec y control"]
  R --> C["Gestión del cambio<br/>trabajo en pares"]
  O --> M["Medir espera, estabilidad y experiencia"]
  T --> M
  C --> M
  M -- "siguiente ciclo" --> E
```

- **La evaluación** muestra que los lotes pequeños están en nivel 1. El agente entrega funcionalidades completas en un solo cambio.
- **El modelo operativo** asigna la decisión: el equipo acuerda un tamaño máximo orientativo y Plataforma prepara una plantilla de especificación.
- **El repositorio** incorpora el acuerdo. La especificación se divide en reglas, cada tarea cubre una o dos y CI avisa cuando un cambio supera el tamaño previsto.
- **La gestión del cambio** incluye dos semanas de trabajo en pares y una revisión abierta de los casos en que la regla no funcionó.
- **La medición** compara la espera, las reversiones y la opinión del equipo con la situación anterior.

La solución no fue otra herramienta. El agente ya escribía código a buen ritmo; faltaba un acuerdo sobre cómo dividir el trabajo.

## Lista de comprobación

Como en la primera parte, cada punto se completa cuando el equipo puede responder con ejemplos propios.

### Claude Code avanzado y Spec-Driven Development

- ☐ ¿Qué reglas orientan al agente y cuáles se aplican siempre?
- ☐ ¿Cada control obligatorio fue probado y tiene una persona responsable?
- ☐ ¿El nivel de especificación cambia según el riesgo?
- ☐ ¿Cada requisito importante se puede vincular con una prueba?

### AI Operating Models y gestión del cambio

- ☐ ¿Está claro quién decide sobre herramientas, datos y despliegues?
- ☐ ¿El diseño incluye la operación de lo que se construye?
- ☐ ¿Las personas conocen la posición sobre IA y saben dónde preguntar?
- ☐ ¿Se reservó tiempo para aprender sobre tareas reales?

### DORA AI Capabilities Model y evaluación de madurez

- ☐ ¿Cada nivel asignado tiene una evidencia?
- ☐ ¿Se eligió una sola restricción para el próximo período?
- ☐ ¿Se mide la estabilidad además de la velocidad?
- ☐ ¿Hay una fecha para revisar el experimento y decidir si continúa?

## Conclusión

Las dos partes del kit recorren una misma idea en escalas distintas. Un modelo necesita contexto y límites. Un equipo necesita especificaciones y controles. Una organización necesita decisiones claras, personas acompañadas y una forma honesta de medir.

No hace falta completar todo para empezar. Un repositorio, una especificación breve, un control probado y una conversación sobre las siete capacidades ofrecen un punto de partida razonable. Lo que se aprenda ahí debería decidir el paso siguiente.

## Referencias

- Anthropic. Documentación de Claude Code: [Best practices](https://code.claude.com/docs/en/best-practices), [Hooks](https://code.claude.com/docs/en/hooks-guide), [Permissions](https://code.claude.com/docs/en/permissions) y [Subagents](https://code.claude.com/docs/en/sub-agents). Consultada el 17 de diciembre de 2026.
- Böckeler, B. [Understanding Spec-Driven-Development: Kiro, spec-kit, and Tessl](https://martinfowler.com/articles/exploring-gen-ai/sdd-3-tools.html). martinfowler.com, 15 de octubre de 2025.
- GitHub. [Spec Kit](https://github.com/github/spec-kit). Consultado el 17 de diciembre de 2026.
- Storer, K. M. y DeBellis, D. [Introducing the DORA AI Capabilities Model](https://cloud.google.com/blog/products/ai-machine-learning/introducing-doras-inaugural-ai-capabilities-model). Google Cloud, 23 de septiembre de 2025.
- DORA. [Clear and communicated AI stance](https://dora.dev/capabilities/clear-and-communicated-ai-stance/), [Healthy data ecosystems](https://dora.dev/capabilities/healthy-data-ecosystems/), [AI-accessible internal data](https://dora.dev/capabilities/ai-accessible-internal-data/), [User-centric focus](https://dora.dev/capabilities/user-centric-focus/) y [Platform engineering](https://dora.dev/capabilities/platform-engineering/).
- DORA. [DORA AI Capabilities Model report](https://dora.dev/ai/capabilities-model/report/).
- Doddapaneni, P. y otros. [AI in Software Engineering: The Reliability Paradox](https://www.bain.com/insights/ai-in-software-engineering-the-reliability-paradox/). Bain & Company, 19 de octubre de 2026.
- Prosci. [The ADKAR Model](https://www.prosci.com/methodology/adkar).

---

**En síntesis: la segunda parte de Comprender y diseñar lleva el trabajo con IA del repositorio a la organización. Claude Code y SDD definen qué se orienta, qué se obliga y cómo se comprueba. El modelo operativo y la gestión del cambio aclaran quién decide y cómo se acompaña a las personas. Las siete capacidades de DORA ayudan a elegir una sola mejora por vez, con evidencia.**
