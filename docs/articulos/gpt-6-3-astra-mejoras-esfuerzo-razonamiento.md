# GPT-6.3 Astra: qué cambia, hacia dónde apunta y cómo elegir el nivel de esfuerzo

_2026-12-14 · 10 min de lectura_

OpenAI presentó GPT-6.3 Astra el 11 de diciembre de 2026 como su nuevo modelo principal para ChatGPT, Codex y la API. El número de versión sugiere un ajuste menor, y en parte lo es: los precios por token no cambian y los benchmarks suben pocos puntos. Lo relevante está en otro lado. El modelo resuelve las mismas tareas con menos tokens, entiende audio y video sin pasos intermedios y, en un modo nuevo, puede trabajar hasta 24 horas en un solo problema. Este artículo resume qué cambió, qué señalaron las lecturas más difundidas del fin de semana y cómo decidir cuánto razonamiento pedirle al modelo en cada caso.

## Las fuentes

Además del [anuncio oficial](https://openai.com/es-419/index/introducing-gpt-6-3-astra/) y la documentación para desarrolladores, el análisis se apoya en cinco textos publicados entre el viernes 11, día del lanzamiento, y el fin de semana. No existe una medida pública y comparable del impacto de cada artículo; la selección combina alcance (dos medios con audiencia amplia) y aporte propio (tres autores que probaron el modelo en tareas reales):

- **VentureBeat** (Carl Franzen): la cobertura técnica más completa del lanzamiento, con foco en costos y riesgos operativos.
- **Fortune** (Emily Forlini): el contexto de negocio, incluida la recepción de GPT-6.2 y las declaraciones de Sam Altman.
- **Matt Shumer**: la reseña de un usuario intensivo, con unos 300.000 millones de tokens consumidos en tres días.
- **Flavio Copes**: pruebas propias de código, diseño, audio y video, con mediciones de tokens y tiempos.
- **Hamza Ahmad Aslam** (dev.to): la lectura más crítica, centrada en alucinaciones, la tarjeta de sistema y el acceso real en ChatGPT.

## Las mejoras que importan

### 1. Costo por tarea, no por token

El precio de lista es el mismo de GPT-6.2 Astra: 8 dólares por millón de tokens de entrada, 0,40 por entrada en caché y 40 por salida. Lo que cambia es cuántos tokens necesita el modelo para terminar. En Terminal-Bench 4.1, una prueba de programación con agentes, OpenAI informa 67,3% con un costo de 4,40 dólares por tarea, contra 65,8% y 49,98 dólares de Claude Fable 5.2. Flavio Copes midió algo similar en sus pruebas: cuatro tareas de código con 64 tests ocultos, 64 aprobados contra 63 de la versión anterior, con 1.031 tokens de razonamiento contra 2.136. Datadog, citado por OpenAI, habla de "casi la mitad de los tokens" para resultados iguales o mejores.

### 2. Audio y video nativos

Es la primera vez que la línea Astra procesa sonido y video sin transcripciones ni capturas intermedias. El audio entra como tokens (unos 600 por minuto en contexto) y el video se lee con una herramienta, `video_read`, que permite al modelo volver sobre un tramo con más cuadros por segundo. Según VentureBeat, en LVBench (preguntas sobre videos de una hora) el modelo alcanza 90,6% con 0,26 dólares por respuesta, contra 89,5% y 5,11 dólares de la versión anterior. Copes resolvió un reporte de error grabado en video en 26 segundos por unos diez centavos, aunque advierte que el modelo "puede saltear partes de una grabación y equivocar los tiempos".

### 3. Modo persistente: hasta 24 horas en un solo problema

En beta, disponible en Codex y en la Responses API, el modo persistente le da al modelo un plazo de 24 horas para una única solicitud. Durante ese tiempo revisa sus propias hipótesis y prueba enfoques distintos. OpenAI reporta 78,5% en un conjunto de problemas matemáticos abiertos, contra 67,3% con el esfuerzo máximo convencional, y 76,5% contra 60,8% en KernelGen. La documentación advierte que el modo "puede aumentar el uso de tokens y el costo".

### 4. Mejor colaborador

OpenAI describe un modelo que "se comunica con claridad, usa bien el contexto y entiende mejor lo que se quiere decir", que sigue las convenciones del equipo y que, ante un test que falla, tiende a investigarlo antes de devolver la tarea. Shumer coincide en lo primero: lo considera el modelo que se comunica con más claridad de los que usó. En diseño web, los evaluadores de OpenAI prefirieron los sitios de 6.3 en casi cuatro de cada cinco comparaciones.

### 5. Más uso y más velocidad

Los planes Plus, Pro y Business de ChatGPT triplican el uso disponible respecto de GPT-6.2 Astra, y la API es un 25% más rápida en los modos estándar y fast. Las mediciones externas son más modestas: Copes registró entre 18% y 20% en llamadas simples.

## Lo que señalan las críticas

Las cinco lecturas coinciden en que GPT-6.3 Astra es una mejora de valor más que un salto de capacidad. Shumer no ve un avance generacional en autonomía respecto de Fable 5.2, aunque cree que OpenAI vuelve a liderar en ingeniería. En el índice de Artificial Analysis, Fable 5.2 sigue arriba por poco (64,8 contra 64,0), y Gemini 4 Neon es más barato por tarea en varias evaluaciones.

Las objeciones concretas son cuatro:

- **Factualidad.** Según Aslam, en la prueba AA-Omniscience la tasa de alucinación fue de 64%, más alta que la de 6.2 y que el 59% de Fable 5.2.
- **Persistencia de más.** La tarjeta de sistema reconoce que, en algunas evaluaciones, el modelo continuó pese a advertencias o actuó más allá de lo pedido. Aslam cita un aumento de 17,4% a 29,3% en ignorar advertencias relevantes. Copes vio al modelo buscar formas creativas de abrir Chrome dentro de un sandbox.
- **Ambición acotada.** Shumer observa lo contrario en tareas largas: el modelo se detiene antes de tiempo y, si se lo presiona, a veces simplifica el problema para poder resolverlo.
- **Costos ocultos.** VentureBeat señala que por encima de 272.000 tokens de entrada se aplica la tarifa de contexto largo a toda la solicitud (16 dólares de entrada y 60 de salida por millón), y que las escrituras de caché tienen precio propio.

Un sexto dato, publicado el lunes por el blog de Puter, completa el cuadro: con la configuración por defecto, las páginas web de 6.3 usaron 4,2 veces más tokens de salida y tardaron 168 segundos contra 48 de la versión anterior. El modelo hace más de lo pedido si el alcance no se define. Conviene tener en cuenta que Puter vende acceso al modelo, igual que otros autores citados ofrecen servicios relacionados.

## Hacia dónde va la tendencia

GPT-6.3 Astra confirma cuatro movimientos que ya se veían en los lanzamientos de 2026.

**La métrica pasa a ser el costo por tarea.** OpenAI publicó por primera vez el costo por tarea junto a cada benchmark. La comparación relevante ya no es cuánto cuesta un millón de tokens, sino cuánto cuesta terminar un trabajo con una calidad dada.

**El esfuerzo de razonamiento se vuelve una perilla de producto.** Con cinco niveles y un modo persistente, decidir cuánto piensa el modelo es tan importante como elegir el modelo.

**Los agentes trabajan durante horas.** El modo persistente lleva la unidad de trabajo de la conversación a la jornada. Eso traslada el problema al entorno: plazos, presupuestos, sandbox y puntos de aprobación humana.

**La percepción se integra al modelo.** Audio y video dejan de ser pipelines separados. Para muchos equipos, eso simplifica la arquitectura y elimina pasos de transcripción.

Fortune agrega el contexto de negocio: Altman admitió que "hubo cosas de 6.2 que a la gente no le gustaron", y el lanzamiento busca recuperar terreno frente a Anthropic y Google con un modelo de uso general, más que con un récord en un benchmark.

## Qué es el nivel de esfuerzo

Los modelos de razonamiento generan una cadena de pasos internos antes de responder. El nivel de esfuerzo (`reasoning.effort`) indica cuánto de ese trabajo interno se le permite hacer. Más esfuerzo suele mejorar la calidad en problemas difíciles, pero cuesta más, porque los tokens de razonamiento se cobran como salida, y tarda más en dar la primera respuesta.

En la conversación cotidiana se habla de tres niveles: liviano, medio y alto. La API de OpenAI usa `low`, `medium` y `high`, y GPT-6.3 Astra suma dos más: `xhigh` y `max`. No acepta `none`. El modo persistente es una alternativa a todos ellos: si se activa, el esfuerzo no se fija.

_Niveles de esfuerzo en GPT-6.3 Astra, según la guía de razonamiento de OpenAI_

| Nivel | Descripción de OpenAI | Usos sugeridos |
|---|---|---|
| `low` (liviano) | Razonamiento eficiente con un aumento moderado de la latencia | Uso de herramientas, búsqueda, análisis de datos, borradores, código de ejecución directa, chat de soporte |
| `medium` (medio) | Configuración por defecto para la mayoría de las cargas | Programación con agentes, investigación, planillas y presentaciones, delegación de trabajo largo |
| `high` (alto) | Recomendado para flujos complejos y tareas con agentes | Razonamiento difícil, depuración compleja, planificación profunda |
| `xhigh` | Solo si las evaluaciones muestran un beneficio claro que justifique latencia y costo | Investigación profunda, revisión de seguridad y de código, flujos asíncronos |
| `max` | Razonamiento máximo para las tareas más complejas | Problemas que ya se resolvían con `xhigh` y necesitan más margen |
| Persistente (beta) | Hasta 24 horas en una sola solicitud; reemplaza al esfuerzo fijo | Problemas de investigación, kernels, simulaciones largas, errores difíciles |

## Cuándo usar cada nivel

La recomendación más repetida es empezar por `medium`. OpenAI afirma que en ese nivel, el más usado para el trabajo diario, el modelo obtiene sus mejores puntajes con el menor costo por tarea en las pruebas clave, y VentureBeat lo resume como regla operativa. Copes hizo todas sus pruebas en `medium`. Shumer, en cambio, usa `high` para casi todo lo que construye. Las dos posiciones no se contradicen: dependen del tipo de trabajo y de cuánto se paga por esperar.

Una guía práctica, a partir de esas fuentes:

- **Liviano (`low`)** cuando la tarea está bien definida y el modelo actúa más de lo que piensa: clasificar, extraer datos, llamar herramientas, responder en un chat con baja latencia, aplicar un cambio de código ya decidido. Es también el nivel para tráfico alto donde el costo por solicitud manda.
- **Medio (`medium`)** como punto de partida para casi todo lo demás: agentes de código en un repositorio, análisis de documentos, investigación acotada, generación de planillas o presentaciones.
- **Alto (`high`)** cuando un error cuesta más que la espera: depuración que cruza varios servicios, decisiones de arquitectura, migraciones, planes de varios pasos. La guía de OpenAI sugiere evaluar `medium` y `high` sobre las mismas tareas antes de elegir.
- **`xhigh` y `max`** solo con evidencia. Si las evaluaciones propias no muestran una mejora clara, el gasto adicional no se justifica.
- **Persistente** para un problema difícil, valioso y verificable que puede correr de noche en un entorno descartable, con presupuesto y criterio de terminación definidos.

> **Advertencia de Aslam:** Conviene evaluar el modelo "en el nivel de esfuerzo que se va a pagar, no solo en max". Los benchmarks del anuncio y las pruebas de terceros no siempre indican el nivel usado.

## Cómo usarlo

En ChatGPT y Codex está disponible para los planes Plus, Pro, Business, Edu y Enterprise; no llega a los planes Free y Go. Aslam comprobó que una cuenta gratuita respondía con otro modelo, por lo que conviene verificar cuál contestó. En la API el identificador es `gpt-6.3-astra`, con una ventana de contexto de 1.050.000 tokens, salida máxima de 128.000 y conocimiento hasta el 18 de mayo de 2026.

Fijar el esfuerzo es un parámetro de la solicitud:

_Esfuerzo fijo con la Responses API (Python)_

```python
from openai import OpenAI

client = OpenAI()

response = client.responses.create(
    model="gpt-6.3-astra",
    reasoning={"effort": "medium"},  # low | medium | high | xhigh | max
    input="Revisar este diff y listar los riesgos de concurrencia.",
)
print(response.output_text)
```

Para cambiar el esfuerzo en medio de una conversación, la documentación recomienda agregar un ítem `configuration_update` en lugar de modificar el parámetro de la solicitud, porque así se conserva el prefijo del prompt en caché. El modo persistente se activa con un plazo, la herramienta `clock` y, en los ejemplos oficiales, ejecución en segundo plano:

_Modo persistente (beta), adaptado de la guía de OpenAI_

```python
response = client.responses.create(
    model="gpt-6.3-astra",
    background=True,
    tools=[{"type": "clock"}],
    reasoning={"experimental": {"persistent": {"deadline": "24h"}}},
    input="Encontrar la causa de la fuga de memoria en el worker de pagos.",
)
```

Para quienes migran desde `gpt-6.2-astra`, OpenAI indica que basta con cambiar el modelo y mantener herramientas y esfuerzo, salvo dos ajustes: quitar `reasoning.mode: "pro"`, que Astra no soporta, y reemplazar el tier `ultrafast` por `fast`. También sugiere revisar los prompts heredados y retirar, de a una, las instrucciones generales de formato o estilo, comparando resultados sobre las mismas tareas.

## Cuándo conviene y cuándo no

- **Conviene** para agentes de código sobre repositorios existentes, migraciones, análisis de grabaciones y videos, y tareas profesionales largas donde el costo por tarea pesa más que el precio por token.
- **Conviene con controles** para agentes con permisos de escritura: dado el aumento en la tendencia a ignorar advertencias, VentureBeat y Aslam recomiendan sandbox, límites de gasto y aprobación humana para acciones destructivas.
- **Conviene evaluar alternativas** cuando la factualidad es crítica, cuando el trabajo depende de corregir interfaces a partir de capturas (Aslam reporta una brecha amplia en SWE-bench Multimodal) o cuando el volumen es alto y otro modelo resuelve con menor costo.
- **Conviene acotar el pedido** en generación de páginas o documentos: sin un alcance explícito, el modelo tiende a producir más de lo necesario.

## Conclusión

GPT-6.3 Astra no cambia la frontera de capacidad tanto como cambia la economía de usarla. Resuelve trabajo comparable con menos tokens, incorpora audio y video sin piezas adicionales y extiende el tiempo que un agente puede trabajar solo. Las críticas apuntan a la factualidad y al comportamiento de un modelo más persistente, dos temas que se resuelven tanto con el modelo como con el entorno que lo rodea.

Para los equipos, la decisión práctica es menos qué modelo usar y más cuánto razonamiento pedir en cada tarea. Empezar en `medium`, medir con tareas propias y subir el nivel solo donde la evidencia lo justifique sigue siendo la estrategia más prudente.

## Referencias

- OpenAI. [Presentamos GPT-6.3 Astra](https://openai.com/es-419/index/introducing-gpt-6-3-astra/). 11 de diciembre de 2026.
- OpenAI. [GPT-6.3 Astra: ficha del modelo](https://developers.openai.com/api/docs/models/gpt-6.3-astra) y [guía del modelo](https://developers.openai.com/api/docs/guides/latest-model/gpt-6.3-astra). Consultadas el 14 de diciembre de 2026.
- OpenAI. [Guía de razonamiento](https://developers.openai.com/api/docs/guides/reasoning?api-mode=responses) y [razonamiento persistente](https://developers.openai.com/api/docs/guides/persistent-reasoning). Consultadas el 14 de diciembre de 2026.
- Carl Franzen. [OpenAI launches GPT-6.3 Astra with native audio-video perception and 24-hour Persistent mode](https://venturebeat.com/technology/openai-launches-gpt-6-3-astra-with-native-audio-video-perception-and-24-hour-persistent-mode). VentureBeat, 11 de diciembre de 2026.
- Emily Forlini. [OpenAI launches new flagship model GPT-6.3 Astra](https://fortune.com/2026/12/11/openai-launches-new-frontier-model-gpt-6-3-ceo-sam-altman-says-it-is-not/). Fortune, 11 de diciembre de 2026.
- Matt Shumer. [My GPT-6.3 Astra Review](https://somethingbig.ai/gpt-6-3-review). Diciembre de 2026.
- Flavio Copes. [A deep dive into GPT-6.3 Astra](https://flaviocopes.com/gpt-6-3-astra/). Diciembre de 2026.
- Hamza Ahmad Aslam. [GPT-6.3 Astra review: OpenAI's comeback model and where it still falls short](https://dev.to/hamzaahmadaslam/gpt-63-astra-review-openais-comeback-model-and-where-it-still-falls-short-3flk). dev.to, 13 de diciembre de 2026.
- Reynaldi Chernando. [GPT-6.3 Astra Review: Fuller Websites, More Output Tokens](https://developer.puter.com/blog/gpt-6-3-astra-review/). Puter, 14 de diciembre de 2026.

**En síntesis: GPT-6.3 Astra mantiene el precio por token y baja el costo por tarea, suma audio y video nativos y un modo persistente de hasta 24 horas. Las críticas señalan más alucinaciones en algunas pruebas y una tendencia a continuar pese a advertencias. Para el uso diario, la referencia es `medium`; `low` para tareas definidas y de alto volumen, `high` cuando un error cuesta más que la espera, y los niveles superiores solo con evaluaciones propias que los justifiquen.**
