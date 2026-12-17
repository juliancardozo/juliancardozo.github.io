# Starter kit para un entorno de IA: comprender y diseñar antes de automatizar

_2026-12-17 · 15 min de lectura_

Preparar un entorno para trabajar con IA suele empezar por la instalación: un asistente en el editor, algunas conexiones y un archivo de instrucciones. Las dificultades llegan después, cuando hay que explicar por qué una respuesta fue incorrecta, por qué subió el costo o por qué el agente ejecutó una acción que nadie esperaba. Este starter kit propone una etapa previa, "Comprender y diseñar", con dos bloques: los fundamentos que explican cómo se comporta un modelo y las piezas de Agentic Engineering que le permiten actuar bajo control.

## Comprender y diseñar: el alcance de la etapa

Esta primera parte cubre dos puntos. El primero permite razonar sobre lo que el modelo sabe y recibe. El segundo, sobre lo que puede hacer. La [segunda parte](/blog/starter-kit-entorno-ia-parte-2-modelo-operativo/) lleva esa base al trabajo de los equipos y de la organización.

- ☐ **LLM, tokens, context windows, RAG y embeddings.**
- ☐ **Agentic Engineering: herramientas, MCP, skills y harness.**

El orden importa. Casi todas las decisiones del segundo bloque, como cuántas herramientas conectar o cuándo usar una skill, dependen de entender que el contexto es un recurso limitado. Cada punto se puede marcar cuando el equipo es capaz de explicar una decisión propia con esos conceptos, y no solo de definirlos.

_El mapa completo en una tabla_

| Concepto | Pregunta que responde | Decisión de diseño asociada |
|---|---|---|
| LLM | ¿Qué hace el modelo? | Qué tareas delegar y cómo comprobar el resultado |
| Token | ¿En qué unidad se mide? | Cuánto cuesta y cuánto tarda una tarea |
| Ventana de contexto | ¿Cuánto puede considerar a la vez? | Qué información entra y cuál queda afuera |
| Embedding | ¿Qué textos se parecen en significado? | Cómo encontrar información sin coincidencia de palabras |
| RAG | ¿Cómo usa datos que no conoce? | Qué fuentes consultar y cómo citarlas |
| Herramienta | ¿Qué puede hacer? | Qué acciones se permiten y con qué permisos |
| MCP | ¿Cómo se conecta con otros sistemas? | Qué integraciones se comparten entre clientes |
| Skill | ¿Cómo se hace esta tarea aquí? | Qué procedimientos se escriben y versionan |
| Harness | ¿Quién ejecuta y controla? | Límites, aprobaciones, validación y registro |

## Punto 1: LLM, tokens y ventana de contexto

### LLM: un modelo que continúa texto

Un modelo de lenguaje de gran tamaño (LLM) genera texto de a un token por vez, según lo que aprendió en el entrenamiento y lo que recibe en cada solicitud. No consulta una base de datos por sí mismo ni distingue con certeza lo que sabe de lo que resulta verosímil. Por eso puede dar una respuesta bien escrita y equivocada.

La consecuencia de diseño es separar dos fuentes de conocimiento. Lo general, como la sintaxis de Java, suele estar en el modelo. Lo propio de la organización, como una regla de liquidación o el dueño de un servicio, hay que proporcionarlo.

### Tokens: la unidad de costo y de límite

Un token puede ser un carácter, parte de una palabra, una palabra o un signo. OpenAI publica una estimación para el inglés: un token equivale a unos cuatro caracteres, y cien tokens, a unas 75 palabras. La misma documentación aclara que la relación cambia según el idioma y el modelo, de modo que para textos en español conviene medir con el contador del proveedor.

Hay que distinguir los tokens de entrada, los de salida y, en algunos modelos, los de razonamiento, que no aparecen en la respuesta pero en OpenAI se facturan como salida. En un agente, además, el historial vuelve a enviarse en cada paso. Con un contexto inicial de 20.000 tokens y 3.000 más por paso, una tarea de diez pasos procesa 335.000 tokens de entrada, aunque el contexto final tenga menos de 50.000. El prompt caching reduce el precio de la parte repetida, no su tamaño.

### Ventana de contexto: lo que el modelo tiene a la vista

La ventana de contexto es el máximo de tokens con el que un modelo puede trabajar en una solicitud. Allí compiten las instrucciones, las definiciones de herramientas, los documentos recuperados, el historial y los resultados de cada acción. También hay que reservar lugar para la respuesta.

Que un texto entre en la ventana no garantiza que se use bien. Liu y otros mostraron en 2023 que los modelos evaluados rendían mejor cuando el dato relevante estaba al principio o al final, y peor cuando quedaba en el medio. Anthropic describe un efecto relacionado, *context rot*: al crecer la cantidad de tokens, disminuye la capacidad de recuperar información con precisión. Su recomendación es buscar el conjunto más pequeño de tokens que aporte señal suficiente.

> **Criterio práctico:** Antes de ampliar el contexto, conviene preguntar qué se puede quitar. Resultados antiguos de herramientas, documentos completos de los que se usa un párrafo e instrucciones repetidas suelen ser los primeros candidatos.

## Punto 1: embeddings y RAG

### Embeddings: comparar por significado

Un embedding es una lista de números que representa un texto. Los textos con significado cercano quedan a poca distancia, aunque no compartan palabras. El ejemplo siguiente usa vectores inventados de tres dimensiones para mostrar el mecanismo. Los de un modelo real tienen muchas más: 1.536 por defecto en `text-embedding-3-small`, de OpenAI.

_Coincidencia de palabras y similitud del coseno (Node.js, sin dependencias)_

```javascript
// Vectores inventados de 3 dimensiones: [dinero que vuelve, plazo, acceso]
const docs = [
  { id: 'reintegros.md', text: 'Un reintegro se acredita en 5 días hábiles', v: [0.9, 0.5, 0.0] },
  { id: 'claves.md', text: 'La clave se cambia desde el perfil', v: [0.0, 0.1, 0.9] },
  { id: 'horarios.md', text: 'La atención es de 9 a 18', v: [0.1, 0.6, 0.2] },
];
const question = { text: 'cuándo me devuelven la plata', v: [0.8, 0.6, 0.1] };

const words = (t) => new Set(t.toLowerCase().match(/\p{L}{4,}/gu));
const shared = (a, b) => [...words(a)].filter((w) => words(b).has(w)).length;
const dot = (a, b) => a.reduce((sum, x, i) => sum + x * b[i], 0);
const cosine = (a, b) => dot(a, b) / Math.sqrt(dot(a, a) * dot(b, b));

for (const d of docs) {
  console.log(d.id, 'palabras:', shared(question.text, d.text),
    'coseno:', cosine(question.v, d.v).toFixed(2));
}
```

_Salida de la ejecución_

```text
reintegros.md palabras: 0 coseno: 0.99
claves.md palabras: 0 coseno: 0.16
horarios.md palabras: 0 coseno: 0.71
```

La búsqueda por palabras no encuentra nada, porque la pregunta dice "devuelven la plata" y el documento, "reintegro". La similitud ordena bien los resultados. El tercer valor merece atención: el horario de atención no responde la pregunta y aun así obtiene 0,71. Una búsqueda vectorial siempre devuelve lo más cercano, exista o no una respuesta. Hace falta un umbral, medido con preguntas reales, y una salida prevista para "no hay información suficiente".

### RAG: recuperar antes de responder

La generación aumentada por recuperación (RAG), presentada por Lewis y otros en 2020, combina un modelo con una fuente externa de información. En su forma más habitual, el sistema busca fragmentos relevantes, los agrega al contexto y pide una respuesta basada en ellos.

_Recorrido de una consulta con RAG_

```mermaid
flowchart TD
  D["Documentos con dueño y fecha"] --> F["Fragmentos e índice<br/>semántico y léxico"]
  Q["Pregunta"] --> B["Búsqueda<br/>filtrada por permisos"]
  F --> B
  B -- "hay evidencia" --> C["Contexto: fragmentos y fuente"]
  B -- "no alcanza" --> N["Informar que falta información"]
  C --> M["El modelo responde y cita"]
```

Embeddings y RAG no son sinónimos. RAG puede usar búsqueda por palabras, consultas SQL o una API. De hecho, los embeddings pueden fallar con identificadores exactos, como un código de error, donde la búsqueda léxica funciona mejor. En las pruebas que Anthropic publicó en 2024, agregar contexto a cada fragmento y combinar ambas búsquedas redujo la tasa de recuperaciones fallidas del 5,7% al 2,9%. Son mediciones del proveedor sobre sus propios conjuntos de datos.

Tampoco hace falta RAG en todos los casos. El mismo artículo sugiere que, si la base de conocimiento tiene menos de 200.000 tokens, puede incluirse completa en el prompt. Es una opción más simple, que conviene contrastar con el costo y con el efecto del contexto largo ya mencionado.

_Cómo hacer llegar información al modelo_

| Situación | Opción inicial | Motivo |
|---|---|---|
| Pocas reglas que siempre aplican | Archivo de instrucciones | Simple, versionado y revisable |
| Documentación amplia y estable | RAG con búsqueda híbrida | Solo entra lo relevante, con su fuente |
| Un dato que cambia, como un saldo | Herramienta que consulta el sistema | Un índice puede estar desactualizado |
| Código de un repositorio | Búsqueda de archivos bajo demanda | Evita mantener un índice que envejece |
| Un procedimiento del equipo | Skill | Se carga cuando la tarea lo requiere |

## Punto 2: herramientas, MCP y skills

Agentic Engineering es el trabajo de diseñar el sistema en el que un agente opera. Anthropic distingue dos variantes: en un **workflow**, el código define el recorrido de antemano; en un **agente**, el modelo decide los pasos y las herramientas. La misma guía recomienda empezar por la solución más simple, que a veces es una sola llamada bien preparada.

### Herramientas: lo que el agente puede hacer

Una herramienta es una función con nombre, descripción y parámetros. El modelo no la ejecuta: propone una llamada y el programa que lo rodea decide si la realiza. Esa separación es el principal punto de control de todo el sistema.

- **Pocas y sin superposición.** Si una persona del equipo duda entre dos herramientas, el modelo también puede dudar.
- **Acotadas al dominio.** `refund_order` se puede autorizar y auditar mejor que `execute_sql`.
- **Clasificadas por riesgo.** Leer, escribir y borrar no deberían compartir permisos.
- **Con respuestas breves.** Cada resultado ocupa contexto en todos los pasos siguientes.

### MCP: una conexión común

Model Context Protocol (MCP) es un protocolo abierto para conectar aplicaciones de IA con sistemas externos. Un servidor puede ofrecer herramientas, recursos (datos de consulta) y prompts (plantillas). Su ventaja es la reutilización: una integración escrita una vez sirve para distintos clientes compatibles.

La revisión vigente de la especificación es la del 28 de julio de 2026. Desde entonces el protocolo no mantiene estado: cada solicitud lleva su versión y sus capacidades. Quienes sigan tutoriales anteriores encontrarán diferencias, porque también quedaron obsoletas funciones como *sampling* y *roots*.

MCP resuelve la conexión, no la confianza. El contenido que llega por una herramienta puede incluir instrucciones maliciosas. OWASP llama a este caso inyección indirecta de prompts y advierte que no está claro que exista una prevención infalible. Por eso los permisos tienen que limitar el daño posible aunque el modelo se equivoque.

### Skills: cómo se hace una tarea

Una skill es una carpeta con un archivo `SKILL.md` y, si hace falta, scripts y referencias. La especificación Agent Skills organiza su carga en tres momentos: al inicio, solo el nombre y la descripción (unos 100 tokens); al activarse, las instrucciones completas; y los demás archivos, cuando se necesitan. Esa carga progresiva permite tener muchos procedimientos disponibles con poco costo de contexto.

_Skill de ejemplo: .agents/skills/revisar-webhook/SKILL.md (la carpeta depende del cliente)_

```markdown
---
name: revisar-webhook
description: Revisa cambios en webhooks de pago. Usar cuando un cambio
  modifica la recepción, validación o reintento de notificaciones.
---

1. Comprobar que la firma se valida antes de leer el contenido.
2. Verificar que procesar dos veces el mismo evento no cambia el resultado.
3. Confirmar que la transición de estado está permitida.
4. Ejecutar las pruebas de webhooks e incluir la salida en el informe.

No modificar código. Informar hallazgos con archivo y línea.
```

La descripción cumple una función técnica: es lo que el agente lee para decidir si la skill corresponde. "Ayuda con pagos" resulta demasiado vaga. Conviene indicar qué hace y en qué situación usarla.

## Punto 2: el harness

El harness es el programa que rodea al modelo: arma el contexto, ejecuta las herramientas, aplica límites y decide cuándo terminar. Los productos para programar con agentes ya incluyen uno. Comprender su estructura ayuda a configurarlo, y un ejemplo pequeño alcanza para verla.

_Un harness mínimo con aprobación y límite de pasos (Node.js)_

```javascript
const tools = {
  read_order: { risk: 'read', run: ({ id }) => ({ id, status: 'paid', amount: 80 }) },
  refund_order: { risk: 'write', run: ({ id }) => ({ id, status: 'refunded' }) },
};

export async function runAgent({ model, task, approve, maxSteps = 5 }) {
  const context = [{ role: 'user', content: task }];
  for (let step = 1; step <= maxSteps; step++) {
    const decision = await model(context);             // el modelo propone
    if (decision.answer) return { status: 'completed', answer: decision.answer, context };

    const tool = tools[decision.tool];
    let result;
    if (!tool) result = { error: 'UNKNOWN_TOOL' };
    else if (tool.risk === 'write' && !(await approve(decision))) result = { error: 'DENIED' };
    else result = tool.run(decision.args);             // el harness ejecuta

    context.push({ role: 'assistant', content: decision }, { role: 'tool', content: result });
  }
  return { status: 'step_limit', context };
}
```

El ejemplo se ejecutó con un modelo simulado, que devuelve decisiones fijas. Así se comprueba el comportamiento del harness sin depender de un proveedor.

_Resultado de las cinco pruebas_

| Caso | Qué propone el modelo | Qué hace el harness |
|---|---|---|
| Lectura | Consultar un pedido | Ejecuta sin pedir aprobación |
| Escritura rechazada | Reintegrar el pedido | Devuelve `DENIED`, sin ejecutar |
| Escritura aprobada | Reintegrar el pedido | Ejecuta después de la aprobación |
| Herramienta inexistente | Llamar a `drop_db` | Devuelve `UNKNOWN_TOOL` |
| Bucle | Repetir la misma consulta | Se detiene en el quinto paso con `step_limit` |

El control funciona aunque el modelo insista, porque la decisión está en el código. A este esqueleto le faltan piezas para un uso real: validación de argumentos, tiempos máximos, presupuesto, idempotencia, entorno aislado y trazas. En el artículo sobre [harness engineering](/blog/harness-engineering-agentes-codigo-guias-sensores/) se desarrolla la parte que le corresponde al equipo: las guías que orientan al agente y los sensores que comprueban su trabajo.

## Cómo elegir la pieza adecuada

Las cuatro piezas del segundo punto se confunden con frecuencia. Una forma de distinguirlas es partir del problema observado.

_Del síntoma a la pieza_

| Síntoma | Pieza que conviene revisar |
|---|---|
| No conoce una regla del negocio | Instrucciones del repositorio o RAG |
| Conoce la regla, pero sigue mal el procedimiento | Skill |
| No puede consultar un sistema | Herramienta |
| Cada equipo escribió su propia integración | MCP |
| Ejecuta algo que no debería | Permisos y aprobaciones del harness |
| Dice que terminó y las pruebas fallan | Validación automática en el harness |
| Empeora a medida que avanza la sesión | Gestión del contexto |

La tabla también ayuda a evitar una respuesta frecuente: agregar más texto al prompt ante cualquier problema. Si el agente ejecuta una acción indebida, una instrucción adicional reduce la probabilidad. Quitarle el permiso elimina la posibilidad.

## El kit mínimo en un repositorio

Con los conceptos claros, el punto de partida cabe en pocos archivos. Los nombres de algunas carpetas varían según la herramienta, pero la separación de responsabilidades se mantiene.

_Estructura inicial sugerida_

```text
repositorio/
├── AGENTS.md              # comandos, convenciones y límites
├── docs/
│   ├── glosario.md        # términos del negocio
│   └── decisiones/        # ADR: qué se decidió y por qué
├── .agents/skills/        # procedimientos del equipo
├── evals/casos.jsonl      # tareas reales con resultado esperado
└── .github/workflows/     # pruebas, linters y seguridad
```

_AGENTS.md inicial (ejemplo)_

```markdown
# AGENTS.md

## Comandos
- Pruebas: `./mvnw test`
- Verificación completa: `./mvnw verify`

## Convenciones
- Importes con `BigDecimal` y moneda explícita.
- Términos del negocio: ver `docs/glosario.md`.

## Límites
- No modificar migraciones ya aplicadas.
- No usar datos de clientes en pruebas.
- Pedir aprobación antes de agregar dependencias.

## Terminado significa
- `./mvnw verify` finaliza sin errores y su salida está en el informe.
```

`AGENTS.md` es un formato abierto que leen distintos agentes de código. Los límites escritos allí orientan. Los que no pueden fallar tienen que repetirse como permisos, reglas de protección de rama o controles en CI.

La carpeta `evals` suele quedar para más adelante y conviene incluirla desde el comienzo. Entre diez y veinte tareas reales, con un resultado que se pueda comprobar, permiten saber si un cambio de modelo, de instrucciones o de herramientas mejoró algo. La cantidad es una referencia propia para empezar, no un estándar.

## Un ejercicio para completar la etapa

La comprensión se prueba mejor sobre un caso concreto. El ejercicio propuesto consiste en elegir una tarea frecuente, de bajo riesgo y fácil de verificar, y diseñarla en una página antes de automatizarla.

1. **Definir el resultado:** qué se entrega y cómo se comprueba.
2. **Listar el contexto:** qué información necesita, dónde está y quién la mantiene.
3. **Elegir el mecanismo:** instrucciones, búsqueda, RAG o consulta directa.
4. **Enumerar las acciones:** qué herramientas hacen falta y cuál es el riesgo de cada una.
5. **Fijar los límites:** pasos, tiempo, gasto y momentos de aprobación.
6. **Estimar tokens y medir:** comparar la estimación con el consumo real.
7. **Probar las fallas:** falta de información, permiso denegado, resultado incorrecto y bucle.

En el equipo de Arquitectura y SaaS que lidero, MCP redujo la integración de un sistema de semanas a horas. La validación y la observabilidad, en cambio, requirieron más tiempo. Es un motivo para diseñar la comprobación junto con la conexión: la segunda avanza rápido y la primera determina cuánto se puede delegar.

## Lista de comprobación

Cada punto de la etapa puede darse por completo cuando el equipo responde estas preguntas sobre su propio caso.

### LLM, tokens, context windows, RAG y embeddings

- ☐ ¿Qué información necesita la tarea que el modelo no puede conocer?
- ☐ ¿Cuántos tokens consume una ejecución típica y qué parte se repite?
- ☐ ¿Qué ocupa la ventana de contexto y qué se podría quitar?
- ☐ ¿La búsqueda encuentra el fragmento correcto en preguntas reales, incluidos los códigos exactos?
- ☐ ¿Qué responde el sistema cuando no hay evidencia?
- ☐ ¿La búsqueda respeta los permisos de quien pregunta?

### Agentic Engineering: herramientas, MCP, skills y harness

- ☐ ¿La tarea necesita un agente o alcanza con un workflow?
- ☐ ¿Cada herramienta tiene un propósito claro y un nivel de riesgo?
- ☐ ¿Quién mantiene cada servidor MCP y con qué credenciales funciona?
- ☐ ¿Las skills indican cuándo usarse y cómo comprobar el resultado?
- ☐ ¿Qué límite detiene al agente si no logra avanzar?
- ☐ ¿Qué acciones requieren aprobación y dónde queda registrada?

## Conclusión

Las herramientas de este campo cambian en meses. Los conceptos de esta etapa tienen una vida más larga: un modelo trabaja con lo que recibe, el contexto es limitado, recuperar información no equivale a comprenderla y quien ejecuta debe poner los límites.

Comprender y diseñar no exige construir una plataforma. Alcanza con una tarea, unos pocos archivos y una forma de verificar el resultado. Con esa base, el paso siguiente es ampliar el trabajo a más equipos. La [segunda parte](/blog/starter-kit-entorno-ia-parte-2-modelo-operativo/) aborda Claude Code avanzado, Spec-Driven Development, modelos operativos y evaluación de madurez.

## Referencias

- OpenAI. [Understanding and counting tokens](https://help.openai.com/en/articles/4936856-understanding-and-counting-tokens) y [Embeddings](https://developers.openai.com/api/docs/guides/embeddings). Consultadas el 17 de diciembre de 2026.
- Liu, N. F. y otros. [Lost in the Middle: How Language Models Use Long Contexts](https://arxiv.org/abs/2307.03172). TACL, 2023.
- Lewis, P. y otros. [Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks](https://arxiv.org/abs/2005.11401). NeurIPS, 2020.
- Anthropic. [Effective context engineering for AI agents](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents). 29 de septiembre de 2025.
- Anthropic. [Contextual Retrieval](https://www.anthropic.com/engineering/contextual-retrieval). 2024.
- Anthropic. [Building effective agents](https://www.anthropic.com/engineering/building-effective-agents). 19 de diciembre de 2024.
- Model Context Protocol. [Architecture overview](https://modelcontextprotocol.io/docs/2026-07-28/learn/architecture), versión 2026-07-28.
- Agent Skills. [Specification](https://agentskills.io/specification). Consultada el 17 de diciembre de 2026.
- [AGENTS.md](https://agents.md/). Consultado el 17 de diciembre de 2026.
- OWASP. [LLM01:2025 Prompt Injection](https://genai.owasp.org/llmrisk/llm01-prompt-injection/).

---

**En síntesis: la primera parte de Comprender y diseñar reúne dos puntos. LLM, tokens, ventana de contexto, embeddings y RAG explican qué sabe y qué recibe el modelo. Herramientas, MCP, skills y harness definen qué puede hacer y bajo qué límites. Conviene completarla con una tarea pequeña y verificable antes de ampliar la automatización.**
