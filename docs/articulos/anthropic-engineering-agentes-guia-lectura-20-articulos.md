# Los 20 artículos de ingeniería de Anthropic sobre agentes: una guía de lectura para equipos

_2026-12-26 · 14 min de lectura_

En LinkedIn circula una lista de 20 artículos del blog de ingeniería de Anthropic, presentada como un libro gratuito sobre agentes. La descripción es justa: leídos en orden, cubren desde cuándo conviene construir un agente hasta cómo rediseñar el control de versiones cuando los agentes multiplican por diez el código que se integra. Pero son veinte textos en inglés, escritos a lo largo de dos años, con modelos que ya cambiaron y métricas que mide el propio proveedor. Esta guía los ordena para un equipo de ingeniería. Para cada artículo resume la idea central, el dato que la respalda y qué llevar a la práctica. Al final propone rutas de lectura por rol y seis ideas que atraviesan la colección. Los resúmenes y las cifras vienen de los artículos originales, consultados el 26 de diciembre de 2026. Las recomendaciones son propias.

## Antes de empezar: cómo leer esta colección

Tres cautelas evitan malentendidos. La primera: **lo escribe el proveedor**. Casi todas las cifras salen de evaluaciones internas que no se pueden reproducir y que, en varios casos, describen productos de Anthropic. Sirven para entender órdenes de magnitud y mecanismos, no para comparar proveedores.

La segunda: **la cronología importa**. El artículo más antiguo es de septiembre de 2024 y el más reciente, de noviembre de 2026. El propio texto inicial, Building effective agents, abre con una nota que advierte que buena parte de las herramientas que describe cambió. Y Managed Agents explica que los harnesses codifican supuestos sobre lo que el modelo no puede hacer solo, y que esos supuestos vencen con cada generación.

La tercera: **la numeración es la de la lista que circula, no la de Anthropic**. La conservo porque agrupa bien los temas: patrones, herramientas, harnesses, seguridad y operación a escala.

_Rutas de lectura según el rol (propuesta propia)_

| Rol | Leer primero | Para qué |
|---|---|---|
| Quien empieza con agentes | 1, 3 y 7 | Cuándo usar un agente, qué necesita ver y cuánto contexto consumen las herramientas |
| Engineering Manager | 1, 12, 15 y 20 | Decidir, medir, contener riesgos y anticipar qué se vuelve cuello de botella |
| Equipo de plataforma | 5, 8, 11, 13 y 17 | Herramientas, skills, infraestructura de sesiones, sandbox y ruido de medición |
| Desarrollo con agentes de código | 9, 10, 18 y 19 | Cómo sostener trabajo largo, en paralelo y verificable |
| Seguridad | 13, 14, 15 y 16 | Aislamiento, aprobaciones, modelo de amenazas y cómputo confidencial |

## Patrones: cuándo y cómo construir un agente

### 1. Building effective agents (diciembre de 2024)

Distingue **workflows**, donde el código fija el camino, de **agentes**, donde el modelo decide qué hacer y con qué herramientas. Recomienda la solución más simple posible, que muchas veces es una sola llamada al modelo con recuperación y ejemplos. Describe cinco patrones de workflow: encadenamiento de prompts, enrutamiento, paralelización, orquestador con trabajadores y evaluador con optimizador. **Para aplicar:** antes de aprobar un agente, preguntar qué workflow fijo resolvería lo mismo y por qué no alcanza.

### 2. How we built our multi-agent research system (junio de 2025)

Un agente principal planifica y lanza subagentes que buscan en paralelo, cada uno con su propia ventana de contexto. Con Claude Opus 4 como líder y Sonnet 4 como subagentes, el sistema superó en 90,2% a un solo agente Opus 4 en la evaluación interna. El dato incómodo está en el mismo texto: los agentes consumen unas 4 veces más tokens que un chat, y los sistemas multiagente, unas 15 veces. **Para aplicar:** reservar el multiagente para tareas amplias y de alto valor, y empezar a evaluar con unas 20 consultas reales.

### 3. Effective context engineering for AI agents (septiembre de 2025)

El contexto es un recurso finito: a medida que crece, el modelo recuerda peor lo que contiene, un fenómeno llamado context rot. El artículo propone cargar datos justo cuando hacen falta, con referencias livianas como rutas o consultas, y tres técnicas para tareas largas: compactar la conversación, tomar notas fuera del contexto y delegar en subagentes. **Para aplicar:** revisar qué entra en el contexto de cada agente y qué podría cargarse bajo demanda.

### 4. Introducing Contextual Retrieval (septiembre de 2024)

En un RAG tradicional, cada fragmento pierde el contexto del documento del que salió. La técnica agrega a cada fragmento una explicación de 50 a 100 tokens antes de indexarlo. Según Anthropic, eso redujo un 49% las recuperaciones fallidas, y un 67% al sumar reranking. También recuerda que, si la base de conocimiento tiene menos de 200.000 tokens, puede incluirse completa en el prompt. **Para aplicar:** medir la tasa de recuperación fallida antes de cambiar el modelo de embeddings.

## Herramientas: lo que el agente puede hacer

### 5. Writing effective tools for agents (septiembre de 2025)

Una herramienta es un contrato entre un sistema determinístico y uno que no lo es. El método es prototipar, evaluar con tareas reales y pedirle a un agente que mejore las herramientas a partir de esas evaluaciones. Los principios: elegir pocas herramientas con propósito claro, agruparlas con nombres coherentes, devolver información útil y no identificadores crípticos, y cuidar el tamaño de las respuestas. Claude Code, por ejemplo, limita por defecto las respuestas de las herramientas a 25.000 tokens. **Para aplicar:** tratar las descripciones de las herramientas como documentación de API.

### 6. Introducing advanced tool use (noviembre de 2025)

Presenta tres funciones de la API. Una herramienta de búsqueda de herramientas evita cargar todas las definiciones: el uso de tokens bajó un 85%, y la precisión de Opus 4.5 en las evaluaciones de MCP pasó de 79,5% a 88,1%. Las llamadas programáticas a herramientas, desde código, redujeron un 37% los tokens en tareas complejas. Y los ejemplos de uso llevaron la precisión en parámetros complejos de 72% a 90%. **Para aplicar:** si un agente tiene decenas de herramientas, cargar solo las que la tarea necesita.

### 7. Code execution with MCP (noviembre de 2025)

En lugar de cargar todas las definiciones de herramientas y pasar cada resultado por el modelo, el agente escribe código que llama a los servidores MCP, presentados como archivos que puede explorar. En el ejemplo del artículo, el consumo bajó de 150.000 a 2.000 tokens: el 98,7% que cita la lista. Es un caso puntual, no un promedio. El enfoque también permite que los datos sensibles no pasen por el modelo. **Para aplicar:** exige un entorno de ejecución aislado, con el costo de operarlo.

### 8. Equipping agents for the real world with Agent Skills (octubre de 2025)

Una skill es una carpeta con un archivo `SKILL.md` y recursos adicionales. El agente lee al inicio solo el nombre y la descripción de cada skill. Carga el resto cuando lo necesita, en tres niveles de detalle. Anthropic la publicó como estándar abierto y recomienda instalar skills solo de fuentes confiables y auditarlas, porque pueden incluir código. **Para aplicar:** convertir los procedimientos que el equipo repite en skills versionadas, con dueño. En [Superpowers](/blog/superpowers-metodologia-agentes-codigo-skills/) analizo una metodología completa construida sobre skills.

## Harnesses: el trabajo largo y su evaluación

### 9. Effective harnesses for long-running agents (noviembre de 2025)

Un agente que trabaja durante horas pasa por muchas ventanas de contexto y cada una empieza sin memoria. La solución tiene dos agentes. Uno inicializa el entorno con un script de arranque, un archivo de progreso y un primer commit. Otro avanza una funcionalidad por sesión, marca su estado en una lista y deja el repositorio listo para el siguiente. **Para aplicar:** pedir artefactos de traspaso explícitos, como haría un equipo con turnos rotativos. Es la misma idea que desarrollo en [Harness engineering](/blog/harness-engineering-agentes-codigo-guias-sensores/).

### 10. Harness design for long-running application development (marzo de 2026)

Inspirado en las redes generativas adversarias, separa un planificador, un generador y un evaluador. El planificador convierte una idea de una oración en una especificación; el evaluador califica con criterios explícitos, incluso para algo subjetivo como el diseño. El ejemplo de un editor de juegos muestra el costo: USD 9 sin harness frente a USD 200 con él, más de 20 veces, con una calidad claramente superior. **Para aplicar:** separar quien produce de quien evalúa, y presupuestar el costo de esa separación.

### 11. Scaling Managed Agents: decoupling the brain from the hands (abril de 2026)

Describe la arquitectura del servicio Managed Agents. Separa el cerebro (el modelo y su harness), las manos (los sandboxes y herramientas) y la sesión, un registro de eventos durable fuera de la ventana de contexto. Si un contenedor o un harness falla, se reemplaza y retoma desde la sesión. Al crear contenedores solo cuando hacen falta, el tiempo hasta el primer token bajó alrededor de 60% en la mediana y más de 90% en el percentil 95. **Para aplicar:** diseñar la plataforma de agentes con interfaces estables, porque el harness va a cambiar.

### 12. Demystifying evals for AI agents (enero de 2026)

El texto más útil para quien lidera. Explica tipos de evaluadores (código, modelo y personas), distingue las evaluaciones de capacidad de las de regresión, y presenta dos métricas distintas: pass@k, la probabilidad de acertar al menos una vez en k intentos, y pass^k, la de acertar en todos. Con 75% de éxito por intento, acertar tres de tres ocurre solo el 42% de las veces. Recomienda empezar con 20 a 50 tareas tomadas de fallas reales. **Para aplicar:** para agentes que atienden personas, medir consistencia y no solo el mejor intento.

## Seguridad: contener lo que el agente puede hacer

### 13. Beyond permission prompts: making Claude Code more secure and autonomous (octubre de 2025)

Pedir aprobación para cada acción genera fatiga: la persona deja de leer lo que aprueba. El sandbox de Claude Code define qué directorios y qué dominios puede usar el agente, con primitivas del sistema operativo. En uso interno, redujo un 84% las solicitudes de permiso. El artículo insiste en que hacen falta los dos aislamientos: sin red aislada, un agente comprometido puede filtrar claves; sin sistema de archivos aislado, puede modificar archivos del sistema. **Para aplicar:** preferir límites duros a aprobaciones frecuentes.

### 14. How we built Claude Code auto mode (marzo de 2026)

Auto mode delega las aprobaciones en clasificadores basados en modelos, un punto intermedio entre aprobar todo a mano y no controlar nada. Parte de un registro interno de incidentes reales, como borrar ramas remotas por una instrucción mal interpretada o intentar migraciones contra una base de producción. Según el artículo siguiente de la lista, bloquea cerca del 0,4% de los comandos inofensivos y deja pasar alrededor del 17% de las acciones excesivas. **Para aplicar:** es una capa dentro del sandbox, no un reemplazo.

### 15. How we contain Claude across products (mayo de 2026)

El mejor resumen del modelo de amenazas. Separa tres riesgos: mal uso del usuario, mal comportamiento del modelo y atacantes externos. Y tres lugares donde defender: el entorno, el modelo y el contenido externo que el agente lee. Un dato explica todo el enfoque: los usuarios aprobaban alrededor del 93% de las solicitudes de permiso. Describe tres patrones: contenedor efímero, sandbox con persona en el circuito y máquina virtual local. **Para aplicar:** si las credenciales nunca entran al sandbox, no se pueden filtrar.

### 16. Confidential inference via trusted virtual machines (junio de 2025)

Plantea cómo procesar datos cifrados y demostrar que solo se descifran en servidores que pueden probar que son confiables, con una cadena de confianza que parte de un TPM. Persigue dos objetivos: proteger los pesos del modelo y los datos de los usuarios. El propio texto aclara que es investigación temprana, no un producto. **Para aplicar:** sirve para formular las preguntas correctas a cualquier proveedor sobre dónde se descifran los datos.

## A escala: lo que cambia cuando los agentes producen mucho

### 17. Quantifying infrastructure noise in agentic coding evals (febrero de 2026)

Al correr Terminal-Bench 2.0 en Kubernetes, Anthropic encontró que los recursos asignados cambian el resultado. Con límites estrictos, el 5,8% de las tareas fallaba por errores de infraestructura; sin límites, el 0,5%. Hasta tres veces los recursos recomendados, la evaluación se vuelve más estable sin volverse más fácil; por encima de eso, el éxito sube casi 4 puntos porque el agente puede probar enfoques más costosos. **Para aplicar:** una diferencia de pocos puntos en un ranking puede ser ruido de infraestructura.

### 18. Building a C compiler with a team of parallel Claudes (febrero de 2026)

16 agentes trabajaron en paralelo, sin intervención humana activa, durante dos semanas y casi 2.000 sesiones. Costaron cerca de USD 20.000 y produjeron un compilador de C de 100.000 líneas en Rust, que compila Linux 6.9 en x86, ARM y RISC-V. Las lecciones son de gestión: tests de altísima calidad, porque son lo único que guía a los agentes; tareas que se puedan repartir sin pisarse; y salidas pensadas para el agente, que no percibe el paso del tiempo. **Para aplicar:** la calidad de los tests es el techo de la autonomía.

### 19. Migrating our Messages API to Rust (noviembre de 2026)

Parte de una idea clave: muchas tareas son más fáciles de verificar que de resolver, pero en un sistema en vivo verificar es lo difícil. El tráfico de la API había crecido unas 1.800 veces desde 2024. Claude escribió la primera versión en una semana. La versión en Rust pasaba el 98% de los tests, pero solo una cuarta parte de las respuestas coincidía con producción. La solución fue usar el tráfico real como verificador, con ciclos de corrección automáticos. Resultado: 70% menos CPU por solicitud y 20% menos latencia hasta el primer token. **Para aplicar:** antes de confiar en una migración hecha con agentes, definir cómo se va a verificar.

### 20. Redesigning source control at Anthropic (octubre de 2026)

Cuando escribir código deja de ser el cuello de botella, lo pasan a ser el control de versiones, los builds y la integración continua. Anthropic pasó de unos 2.500 cambios integrados por día en mayo de 2026 a más de 30.000 en septiembre. Un equipo de siete personas construyó Scion, un sistema de control de versiones propio, y migró el monorepo desde git en cinco meses. **Para aplicar:** antes de multiplicar agentes, revisar qué parte de la infraestructura de desarrollo fue pensada para el ritmo humano.

## Seis ideas que atraviesan la colección

Leídos juntos, los veinte artículos repiten pocas ideas. Son las que vale la pena llevar a un equipo, más allá de cualquier producto.

1. **Empezar por lo más simple.** Un workflow fijo antes que un agente, un agente antes que un sistema multiagente. La complejidad se paga en tokens, latencia y depuración (artículos 1, 2 y 10).
2. **El contexto es un presupuesto.** Herramientas, skills y MCP convergen en la misma técnica: revelar información de forma progresiva y cargarla solo cuando hace falta (3, 6, 7 y 8).
3. **Verificar es el nuevo cuello de botella.** Tests de calidad, evaluaciones con tareas reales y tráfico de producción como verificador hacen posible la autonomía (12, 18 y 19).
4. **El entorno protege mejor que las aprobaciones.** Con el 93% de las solicitudes aprobadas, pedir permiso no alcanza. Los límites duros sí (13, 14 y 15).
5. **Los harnesses vencen.** Lo que compensa una debilidad del modelo hoy puede ser peso muerto en la próxima versión. Conviene revisarlos con cada cambio de modelo (11).
6. **La medición tiene ruido.** La infraestructura, el evaluador y la ambigüedad de las tareas mueven los resultados. Un número sin su método no sirve para decidir (12 y 17).

Estas ideas son las mismas que ordenan las [7 capas de una plataforma para agentes de IA](/blog/plataforma-para-agentes-de-ia-7-capas/): permisos, contexto, herramientas, evaluación y observabilidad. La colección de Anthropic sirve como evidencia de por qué cada capa importa.

## Cómo llevarlo a un equipo

Leer veinte artículos no cambia cómo trabaja un equipo. Lo que sí funciona, en mi experiencia, es convertir la lectura en decisiones pequeñas y verificables.

1. **Un artículo por semana, con una pregunta.** Por ejemplo, después del 12: ¿qué tareas reales usaríamos para evaluar nuestro agente?
2. **Una decisión escrita por artículo.** Un cambio en una herramienta, un límite del sandbox o una tarea nueva en la evaluación, con un responsable.
3. **Sin copiar cifras ajenas.** Los porcentajes de Anthropic orientan; las metas del equipo salen de su propia línea de base.
4. **Revisión al cambiar de modelo.** Repasar los harnesses y las instrucciones para eliminar lo que ya no compensa nada.

Para un recorrido más amplio, que suma RAG, métricas de negocio y priorización, está la [guía de estudio para liderar productos con IA](/blog/guia-estudio-productos-ia-agentes-rag-evals-llmops/).

## Conclusión

La lista que circula en LinkedIn tiene razón en algo importante: estos artículos forman un curso coherente y gratuito sobre cómo construir con agentes. Su valor no está en las cifras, que mide el propio proveedor, sino en los mecanismos que explican: por qué se agota el contexto, por qué las aprobaciones fallan, por qué verificar cuesta más que generar. Leídos con esas cautelas, ayudan a un equipo a decidir mejor qué construir, qué controlar y qué medir.

## Referencias

- Anthropic. [Building effective agents](https://www.anthropic.com/engineering/building-effective-agents), 19 de diciembre de 2024.
- Anthropic. [How we built our multi-agent research system](https://www.anthropic.com/engineering/multi-agent-research-system), 13 de junio de 2025.
- Anthropic. [Effective context engineering for AI agents](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents), 29 de septiembre de 2025.
- Anthropic. [Introducing Contextual Retrieval](https://www.anthropic.com/engineering/contextual-retrieval), 19 de septiembre de 2024.
- Anthropic. [Writing effective tools for agents — with agents](https://www.anthropic.com/engineering/writing-tools-for-agents), 11 de septiembre de 2025.
- Anthropic. [Introducing advanced tool use on the Claude Developer Platform](https://www.anthropic.com/engineering/advanced-tool-use), 24 de noviembre de 2025.
- Anthropic. [Code execution with MCP: Building more efficient agents](https://www.anthropic.com/engineering/code-execution-with-mcp), 4 de noviembre de 2025.
- Anthropic. [Equipping agents for the real world with Agent Skills](https://www.anthropic.com/engineering/equipping-agents-for-the-real-world-with-agent-skills), 16 de octubre de 2025.
- Anthropic. [Effective harnesses for long-running agents](https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents), 26 de noviembre de 2025.
- Anthropic. [Harness design for long-running application development](https://www.anthropic.com/engineering/harness-design-long-running-apps), 24 de marzo de 2026.
- Anthropic. [Scaling Managed Agents: Decoupling the brain from the hands](https://www.anthropic.com/engineering/managed-agents), 8 de abril de 2026.
- Anthropic. [Demystifying evals for AI agents](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents), 9 de enero de 2026.
- Anthropic. [Beyond permission prompts: making Claude Code more secure and autonomous](https://www.anthropic.com/engineering/claude-code-sandboxing), 20 de octubre de 2025.
- Anthropic. [How we built Claude Code auto mode: a safer way to skip permissions](https://www.anthropic.com/engineering/claude-code-auto-mode), 25 de marzo de 2026.
- Anthropic. [How we contain Claude across products](https://www.anthropic.com/engineering/how-we-contain-claude), 25 de mayo de 2026.
- Anthropic. [Confidential Inference via Trusted Virtual Machines](https://www.anthropic.com/engineering/confidential-inference-trusted-vms), 18 de junio de 2025.
- Anthropic. [Quantifying infrastructure noise in agentic coding evals](https://www.anthropic.com/engineering/infrastructure-noise), 5 de febrero de 2026.
- Anthropic. [Building a C compiler with a team of parallel Claudes](https://www.anthropic.com/engineering/building-c-compiler), 5 de febrero de 2026.
- Anthropic. [Migrating our Messages API to Rust](https://www.anthropic.com/engineering/migrating-api-to-rust), 25 de noviembre de 2026.
- Anthropic. [Redesigning source control at Anthropic](https://www.anthropic.com/engineering/redesigning-source-control), 13 de octubre de 2026.

---

**En síntesis: los 20 artículos de ingeniería de Anthropic forman un curso coherente sobre agentes, de los patrones básicos a la operación a escala. Su valor está en los mecanismos más que en las cifras, que mide el propio proveedor: el contexto es un presupuesto, verificar cuesta más que generar, el entorno protege mejor que las aprobaciones y los harnesses vencen con cada modelo. Para un equipo, conviene leerlos de a uno y convertir cada lectura en una decisión verificable.**
