# Memoria y Garbage Collection en la JVM: cómo funcionan y cómo diagnosticarlas en producción

_2026-12-15 · 22 min de lectura_

Un servicio de pagos responde bien durante horas y después empieza a demorarse. El consumo de memoria crece, las pausas del Garbage Collector se vuelven frecuentes y, cada tanto, Kubernetes reinicia un pod. Aumentar la memoria parece razonable y a veces oculta el problema por unos días. Este capítulo explica desde el comienzo cómo administra la memoria la JVM, qué hace un recolector y cómo llegar de los síntomas a una causa demostrable antes de modificar un parámetro.

## Resumen

- Un objeto es recolectable cuando ningún hilo vivo puede llegar a él. Eso no implica que se libere de inmediato.
- Una fuga de memoria en Java es retención: objetos que ya no sirven y siguen siendo alcanzables. Cambiar de recolector no la corrige.
- La señal más útil de un log de GC es cuánta memoria queda ocupada después de cada recolección, más que la duración de las pausas.
- El heap es solo una parte de la memoria del proceso. Un contenedor puede ser terminado por falta de memoria sin que haya un `OutOfMemoryError`.
- En Java 21, un contenedor con una sola CPU o menos de 1.792 MB puede recibir Serial GC por defecto, aunque el equipo suponga que usa G1.
- El tuning empieza por una hipótesis y una medición. Los parámetros vienen después.

> **Qué se ejecutó:** Los logs, histogramas y valores de este artículo se obtuvieron con Temurin 21.0.13 sobre macOS (arm64), con un heap deliberadamente pequeño. Muestran comportamientos y no son benchmarks. La configuración de Kubernetes y los comandos dentro de un pod son ilustrativos.

## Qué ejecuta la JVM

El compilador `javac` traduce el código fuente a bytecode, un conjunto de instrucciones para una máquina abstracta definida por la Java Virtual Machine Specification. HotSpot, la implementación de OpenJDK, comienza interpretando ese bytecode y compila a código nativo los métodos que se ejecutan con frecuencia. Es la compilación *just-in-time* (JIT).

Dos consecuencias importan para el diagnóstico. La primera es que una aplicación recién iniciada es más lenta que una en régimen, por lo que medir latencia durante el arranque lleva a conclusiones equivocadas. La segunda es que el código que se ejecuta puede diferir del que se escribió. El compilador JIT puede determinar que un objeto no sale de un método y evitar su asignación en el heap, reemplazándolo por sus campos. Por eso la frase "los objetos siempre se guardan en el heap" describe bien el modelo y no necesariamente lo que sucede en cada caso.

La especificación define áreas de datos en tiempo de ejecución, entre ellas los stacks, el heap y el área de métodos, y deja libertad sobre cómo implementarlas. Conceptos como Eden, regiones o Metaspace pertenecen a HotSpot o a un recolector en particular.

## Dónde vive cada cosa

Cada hilo tiene su propio stack. Cada llamada a un método agrega un frame con sus variables locales, y al terminar ese frame se elimina. El heap, en cambio, es compartido por todos los hilos y contiene los objetos. Metaspace guarda los metadatos de las clases en memoria nativa, fuera del heap.

_Stack, heap y referencias_

```mermaid
flowchart LR
  subgraph STACK["Stack del hilo http-1"]
    F1["frame create()<br/>request, payment"]
    F2["frame validate()<br/>amount"]
  end
  subgraph HEAP["Heap compartido"]
    P["Payment"]
    M["Money"]
    R["PaymentRequest"]
  end
  subgraph META["Metaspace"]
    K["Metadatos de Payment.class"]
  end
  F1 -->|"payment"| P
  F1 -->|"request"| R
  F2 -->|"amount"| M
  P -->|"money"| M
  P -.->|"clase"| K
```

Con este modelo se responden varias preguntas frecuentes:

- **¿Qué sucede cuando termina un método?** Desaparece su frame y, con él, sus referencias. Los objetos continúan en el heap hasta que el recolector decida liberarlos.
- **¿Qué sucede al asignar `null`?** Se elimina una referencia. Si era la última, el objeto pasa a ser recolectable. Con variables locales rara vez hace falta hacerlo a mano.
- **¿Java pasa objetos por referencia?** Pasa todo por valor. En el caso de un objeto, el valor copiado es la referencia.

Las dos áreas se agotan de maneras distintas. Un `StackOverflowError` indica que un hilo necesitó más stack del permitido, casi siempre por una recursión sin fin. Un `OutOfMemoryError` indica que la JVM no pudo obtener memoria en alguna de sus áreas, y el mensaje que lo acompaña (`Java heap space`, `Metaspace`, `unable to create native thread`) señala cuál. Leer ese mensaje completo evita investigar el lugar equivocado.

## Cómo decide la JVM qué puede recolectar

El recolector no busca basura. Busca lo que está vivo y considera libre el resto.

Parte de un conjunto de raíces, los *GC Roots*: variables locales y parámetros de los hilos activos, campos estáticos de clases cargadas, referencias desde código nativo y algunas estructuras internas. Desde allí recorre las referencias, y todo objeto al que llega es alcanzable.

_Objetos alcanzables y no alcanzables_

```mermaid
flowchart LR
  ROOT1["GC Root<br/>variable local"] --> A["Payment"]
  A --> B["Money"]
  ROOT2["GC Root<br/>campo estático"] --> C["Map de respuestas"]
  C --> D["Respuesta de hace 3 días"]
  E["Objeto X"] --> F["Objeto Y"]
  F --> E
  style E stroke-dasharray: 5 5
  style F stroke-dasharray: 5 5
  style D stroke-width:3px
```

El diagrama contiene los dos casos que más importan. X e Y forman un ciclo y, sin embargo, son basura, porque HotSpot no cuenta referencias sino que analiza alcanzabilidad. La respuesta de hace tres días, en cambio, ya no le sirve a nadie y se conserva, porque un campo estático conduce a ella.

Que un ciclo sea recolectable se puede observar con una referencia débil:

_Un ciclo sin raíces es recolectable_

```java
static class Node { Node other; byte[] payload = new byte[1_000_000]; }

Node a = new Node(), b = new Node();
a.other = b;
b.other = a;
var ref = new WeakReference<>(a);

System.out.println("before: " + (ref.get() != null));   // before: true
a = null;
b = null;
System.gc();
Thread.sleep(200);
System.out.println("after: " + (ref.get() != null));    // after: false
```

El ejemplo usa `System.gc()` con fines didácticos. Según su documentación, el método *sugiere* a la JVM que haga el esfuerzo de reciclar objetos, sin garantizar un resultado. Con G1 provoca por defecto una recolección completa con pausa, razón suficiente para no incluirlo en código de producción.

### Tipos de referencia

_Fortaleza de las referencias en java.lang.ref_

| Referencia | Cuándo puede liberarse el objeto | Uso habitual |
|---|---|---|
| Fuerte | Nunca mientras sea alcanzable | Cualquier variable o campo |
| `SoftReference` | Cuando la JVM necesita memoria, y siempre antes de un `OutOfMemoryError` | Cachés sensibles a la memoria, con comportamiento difícil de predecir |
| `WeakReference` | En la siguiente recolección que detecte que solo quedan referencias débiles | Asociar datos a objetos ajenos, como en `WeakHashMap` |
| `PhantomReference` | Después de que el objeto deja de ser accesible; `get` siempre devuelve `null` | Liberar recursos externos, por lo general mediante `Cleaner` |

Para un caché de negocio, un límite de tamaño y un vencimiento explícitos suelen ser preferibles a las referencias débiles o suaves, porque su comportamiento se puede razonar y probar. En cuanto a `finalize`, está deprecado para su eliminación desde Java 18; los recursos se cierran con `try-with-resources`.

## El modelo generacional

La mayoría de los objetos de un servicio web vive muy poco: el cuerpo de una solicitud, un DTO, el texto de una línea de log. Unos pocos duran tanto como la aplicación. Los recolectores generacionales aprovechan esa diferencia y separan el heap en una generación joven, que se recolecta seguido, y una vieja, que se recolecta menos.

_Ciclo de vida de un objeto en un recolector generacional_

```mermaid
flowchart LR
  N["new Payment()"] --> E["Eden"]
  E -->|"sigue vivo en la<br/>recolección joven"| S["Survivor"]
  E -->|"inalcanzable"| X["Espacio recuperado"]
  S -->|"sobrevive otras<br/>recolecciones"| S
  S -->|"alcanza la edad<br/>de promoción"| O["Old Generation"]
  S -->|"inalcanzable"| X
  O -->|"recolección de la<br/>generación vieja"| X
```

Un detalle con consecuencias prácticas: el costo de una recolección joven depende sobre todo de cuántos objetos *sobreviven*, porque son los que se copian, y no de cuántos se crearon. Crear muchos objetos de vida corta suele ser barato. El problema aparece cuando la tasa de asignación (*allocation rate*) es tan alta que las recolecciones se vuelven muy frecuentes, o cuando objetos que deberían morir jóvenes llegan a la generación vieja.

Los términos que siguen aparecen en logs y herramientas, y conviene usarlos con precisión:

- **Marking:** recorrer el grafo desde las raíces e identificar lo vivo.
- **Sweeping:** recuperar el espacio de lo que no se marcó, sin mover el resto. Puede dejar fragmentación.
- **Compactación:** mover los objetos vivos para que queden contiguos.
- **Evacuación:** copiar los objetos vivos de una zona a otra y liberar la primera completa.
- **Stop the world:** detener todos los hilos de la aplicación durante una fase.
- **Minor, Major y Full GC:** recolección de la generación joven, de la vieja y del heap completo. "Major GC" no tiene un significado uniforme entre recolectores y herramientas, por lo que es preferible citar el nombre exacto que muestra el log.

Todo recolector equilibra tres objetivos: *throughput*, la proporción de tiempo dedicada a la aplicación; latencia, la duración de las pausas; y *footprint*, la memoria adicional que necesita. Mejorar uno suele afectar a los otros.

## G1 por dentro

Garbage-First (G1) es el recolector por defecto en configuraciones de servidor desde Java 9. Divide el heap en regiones de igual tamaño y asigna a cada una un rol: Eden, Survivor u Old. Las generaciones son conjuntos de regiones que no necesitan ser contiguas. En la prueba, con un heap de 256 MB, las regiones midieron 1 MB.

Esa división permite recolectar solo una parte del heap en cada pausa. G1 estima cuánto tardará en procesar cada región y elige un conjunto que se ajuste al objetivo de pausa, 200 ms por defecto (`-XX:MaxGCPauseMillis`). Es un objetivo, no una garantía.

_Ciclo de recolección de G1_

```mermaid
flowchart TD
  Y["Recolecciones jóvenes<br/>Pause Young (Normal)"] -->|"la generación vieja<br/>supera el umbral IHOP"| CS["Pause Young (Concurrent Start)"]
  CS --> CM["Marcado concurrente<br/>la aplicación sigue ejecutando"]
  CM --> RM["Pause Remark"]
  RM --> CL["Pause Cleanup"]
  CL -->|"vale la pena recuperar"| MX["Recolecciones mixtas<br/>jóvenes + regiones viejas"]
  CL -->|"poco para recuperar"| Y
  MX --> Y
  Y -.->|"no hay espacio para evacuar"| FG["Pause Full<br/>todo el heap, con pausa"]
  MX -.-> FG
```

El umbral que inicia el marcado se llama IHOP (*Initiating Heap Occupancy Percent*). Comienza en 45 % y G1 lo ajusta según lo que observa. Las recolecciones mixtas agregan regiones viejas a la recolección joven, empezando por las que tienen más espacio para recuperar. De ahí proviene el nombre *Garbage-First*.

Dos situaciones merecen atención al leer un log:

- **Objetos humongous.** Un objeto que ocupa la mitad de una región o más se asigna directamente en regiones viejas contiguas. Con regiones de 1 MB, un arreglo de 600 KB ya entra en esa categoría. Cargar archivos completos en memoria o serializar respuestas muy grandes puede generar muchos.
- **`Pause Full`.** Es el mecanismo de respaldo. Indica que G1 no logró recuperar espacio al ritmo de las asignaciones. Que aparezca con regularidad señala un problema, no un modo normal de operación.

## Qué recolector elegir

_Recolectores de HotSpot: objetivo y disponibilidad_

| Recolector | Objetivo | Disponibilidad | Escenario orientativo |
|---|---|---|---|
| Serial | Simplicidad y bajo consumo, un solo hilo | Todas las versiones | Procesos chicos, una CPU |
| Parallel | Máximo throughput, acepta pausas largas | Todas las versiones | Procesos batch sin requisitos de latencia |
| G1 | Equilibrio entre throughput y pausas | Por defecto en servidores desde Java 9 | Servicios de propósito general |
| ZGC | Pausas máximas por debajo del milisegundo, a cambio de algo de throughput | Generacional desde Java 21 con `-XX:+ZGenerational`; modo por defecto de ZGC desde 23; único modo desde 24 | Latencia estricta, heaps grandes |
| Shenandoah | Pausas bajas con compactación concurrente | Producto desde Java 15; modo generacional como producto desde 25. No está en todas las distribuciones | Latencia estricta, según distribución |

La tabla ordena la conversación, no reemplaza una medición con la carga real. Para elegir hace falta saber al menos qué percentil de latencia importa, cuál es la tasa de asignación, cuántos datos permanecen vivos, cuánta CPU sobra para el trabajo concurrente y cuánta memoria hay disponible.

### El recolector que nadie eligió

Cuando no se indica un recolector, la JVM decide según el entorno. Hasta Java 26, HotSpot usa Serial si detecta una sola CPU o menos de 1.792 MB de memoria física. En un contenedor, esos valores provienen de sus límites. Un pod con un límite de 1 GiB queda por debajo del umbral.

Es sencillo de comprobar:

_Recolector elegido con una sola CPU en Java 21_

```bash
java -XX:ActiveProcessorCount=1 -XX:+PrintFlagsFinal -version | grep -E "UseSerialGC|UseG1GC"
# UseG1GC      = false   {default}
# UseSerialGC  = true    {ergonomic}
```

El JEP 523, incluido en Java 27, elimina esta diferencia: si no se especifica nada, HotSpot selecciona G1 en todos los entornos. En versiones anteriores, conviene declarar el recolector de forma explícita. La documentación y los tableros pueden estar describiendo un recolector que no se está usando.

## Pausa de GC y fuga de memoria: dos problemas distintos

Una pausa es tiempo en el que la aplicación no avanza. Una fuga es memoria que se retiene sin necesidad. Se confunden porque la segunda provoca la primera: a medida que el heap se llena de objetos que no se pueden liberar, el recolector trabaja más seguido y recupera menos.

El siguiente programa reproduce el caso. Guarda en un mapa estático la respuesta de cada pago, para responder a solicitudes repetidas:

_Implementación problemática: un registro de idempotencia sin límite_

```java
record IdempotencyEntry(String key, byte[] response) {}

static final Map<String, IdempotencyEntry> CACHE = new ConcurrentHashMap<>();

void remember(String key, byte[] response) {
    CACHE.put(key, new IdempotencyEntry(key, response));   // nunca se elimina
}
```

Se ejecutó con `-Xmx256m` y `-Xlog:gc*`, generando además objetos temporales para simular la carga normal. El log muestra ocupación antes de la recolección, ocupación después y, entre paréntesis, el tamaño del heap:

_Log de GC con fuga: inicio y final_

```text
[0,148s] GC(1)  Pause Young (Normal) (G1 Evacuation Pause)   66M->6M(256M)    1,354ms
[0,370s] GC(2)  Pause Young (Normal) (G1 Evacuation Pause)  154M->14M(256M)   6,227ms
[0,576s] GC(3)  Pause Young (Normal) (G1 Evacuation Pause)  153M->22M(256M)   6,665ms
[0,784s] GC(4)  Pause Young (Normal) (G1 Evacuation Pause)  158M->30M(256M)   7,166ms
...
[6,882s] GC(39) Pause Full (G1 Compaction Pause)            255M->255M(256M) 39,991ms
[6,978s] GC(42) Pause Full (G1 Compaction Pause)            255M->255M(256M) 25,618ms
[7,065s] GC(46) Pause Full (G1 Compaction Pause)            255M->255M(256M) 32,967ms
java.lang.OutOfMemoryError: Java heap space
```

La información está en el segundo número. Después de cada recolección quedan 6, 14, 22, 30 MB: un piso que sube. En los primeros 800 milisegundos las pausas son breves y un tablero de latencia no mostraría nada, pero la tendencia ya es visible. Al final, una recolección completa no libera un solo megabyte.

La versión corregida limita la cantidad de entradas:

_Versión con límite de tamaño (demostración de un solo hilo)_

```java
Map<String, IdempotencyEntry> cache = new LinkedHashMap<>() {
    @Override
    protected boolean removeEldestEntry(Map.Entry<String, IdempotencyEntry> eldest) {
        return size() > 10_000;
    }
};
```

_Log de GC con el límite aplicado_

```text
[0,538s] GC(3)  Pause Young (Normal) (G1 Evacuation Pause)  153M->12M(256M)   3,679ms
[2,698s] GC(14) Pause Young (Normal) (G1 Evacuation Pause)  153M->12M(256M)   4,718ms
[8,774s] GC(18) Pause Young (Normal) (G1 Evacuation Pause)  154M->12M(256M)   2,148ms
```

El piso se mantiene en 12 MB y no hubo ninguna recolección completa. La tasa de asignación es similar; lo que cambió es la retención.

`LinkedHashMap` no es seguro para uso concurrente, de modo que el fragmento sirve para el experimento y no para un servicio. En producción se usaría una biblioteca de caché con límite y vencimiento. Y en este caso particular hay una objeción de diseño previa: descartar una clave de idempotencia antes de tiempo permite un cobro duplicado, y un mapa en memoria no se comparte entre instancias. El registro corresponde a la base de datos. La fuga era el síntoma de una responsabilidad mal ubicada.

Otras fuentes habituales de retención son las variables `ThreadLocal` que no se limpian en hilos de un pool, los listeners que se registran y nunca se quitan, las colas en memoria sin límite y un Persistence Context que acumula miles de entidades durante un proceso batch.

## El heap no es toda la memoria del proceso

Un contenedor con límite de 1 GiB y una JVM con `-Xmx1g` están mal dimensionados. Además del heap, el proceso necesita Metaspace, el stack de cada hilo, el código compilado por el JIT, las estructuras del propio recolector, los direct buffers que usan las bibliotecas de red y la memoria de bibliotecas nativas.

Native Memory Tracking permite verlo. Este es un extracto del programa anterior, con `-Xmx256m`:

_Memoria comprometida según Native Memory Tracking (extracto)_

| Área | Comprometida |
|---|---|
| Total informado | 382.666 KB |
| Java Heap | 253.952 KB |
| GC (estructuras internas) | 55.009 KB |
| Thread (stacks) | 47.442 KB |
| Code (código compilado) | 7.640 KB |

Con un heap máximo de 256 MB, el proceso comprometió cerca de 374 MB, y se trata de un programa mínimo, sin framework. Los valores dependen de la plataforma y de la carga. Lo que se puede trasladar a otros casos es el método: medir la memoria externa al heap en lugar de suponerla. La herramienta tiene un costo, que la documentación de Oracle estima entre 5 % y 10 % de rendimiento, y no registra las asignaciones de código nativo de terceros.

### Dimensionar dentro de un contenedor

Las versiones actuales de la JVM reconocen los límites del contenedor. Sin configuración adicional, el heap máximo es el 25 % de la memoria disponible, un valor conservador para un contenedor dedicado a un solo proceso.

_Heap máximo resultante con 1 GiB disponible, simulado con -XX:MaxRAM=1g_

| Configuración | Heap máximo |
|---|---|
| Sin parámetros | 256 MB |
| `-XX:MaxRAMPercentage=60` | 616 MB |
| `-XX:MaxRAMPercentage=60 -Xmx400m` | 400 MB |

La última fila recuerda que `-Xmx` prevalece sobre el porcentaje. Tener ambos, uno en la imagen y otro en el despliegue, es una fuente habitual de confusión.

### OutOfMemoryError y OOMKilled

_Dos formas de quedarse sin memoria_

| Aspecto | `OutOfMemoryError` | `OOMKilled` |
|---|---|---|
| Quién lo produce | La JVM | El kernel de Linux, al superarse el límite del contenedor |
| Qué queda | Excepción en el log y, si se configuró, un heap dump | Código de salida 137, sin excepción ni heap dump |
| Qué sugiere | Heap u otra área de la JVM insuficiente, o retención | El proceso completo excedió el límite |
| Primer paso | Leer el mensaje y analizar el heap dump | Comparar el heap con la memoria total del proceso |

La distinción evita un error frecuente: ante un `OOMKilled`, aumentar `-Xmx` sin tocar el límite del contenedor reduce el margen para la memoria nativa y puede empeorar la situación.

_Configuración inicial para Kubernetes (ilustrativa)_

```yaml
containers:
  - name: payments
    image: registry.example.com/payments:1.0.0
    resources:
      requests:
        cpu: "1"
        memory: 2Gi
      limits:
        memory: 2Gi
    env:
      - name: JAVA_TOOL_OPTIONS
        value: >-
          -XX:+UseG1GC
          -XX:MaxRAMPercentage=60
          -XX:+HeapDumpOnOutOfMemoryError
          -XX:HeapDumpPath=/dumps
          -XX:+ExitOnOutOfMemoryError
          -Xlog:gc*:file=/dumps/gc.log:time,uptime,level,tags:filecount=5,filesize=20M
    volumeMounts:
      - name: dumps
        mountPath: /dumps
volumes:
  - name: dumps
    emptyDir:
      sizeLimit: 4Gi
```

El 60 % es un punto de partida para medir, no una recomendación general. Un servicio con muchos hilos o uso intensivo de direct buffers necesitará más margen. `ExitOnOutOfMemoryError` responde a un criterio operativo: después de un `OutOfMemoryError`, el estado de la aplicación es incierto, y suele ser más seguro que el orquestador la reemplace.

> **Los heap dumps contienen datos reales:** En una plataforma de pagos pueden incluir datos personales, tokens y credenciales. Requieren los mismos controles de acceso, cifrado y retención que una copia de la base de datos.

## Herramientas: qué pregunta responde cada una

_Herramientas de diagnóstico, de menor a mayor impacto_

| Pregunta | Herramienta | Impacto |
|---|---|---|
| ¿Cómo evoluciona la memoria después de cada GC? | Log de GC, métricas de Micrometer | Bajo |
| ¿Qué estaba haciendo la aplicación durante la demora? | Java Flight Recorder y Java Mission Control | Bajo |
| ¿Qué ocupa el heap ahora? | `jcmd <pid> GC.class_histogram` | Alto: recorre el heap |
| ¿En qué están los hilos? | `jcmd <pid> Thread.print` | Medio |
| ¿Cuánta memoria hay fuera del heap? | `jcmd <pid> VM.native_memory summary` | Medio; requiere activarlo al inicio |
| ¿Quién retiene estos objetos? | Heap dump con Eclipse MAT | Alto: pausa y archivo grande |

Los niveles de impacto de `jcmd` son los que indica su documentación. El histograma y el heap dump provocan una recolección completa, salvo que se use la opción `-all`. En un servicio con tráfico conviene retirar primero el pod del balanceo.

JConsole y VisualVM son útiles en desarrollo. En producción, JFR suele ser más apropiado, porque registra eventos de la propia JVM y permite analizarlos después.

_Comandos sobre un pod (ilustrativos; la imagen debe incluir las herramientas del JDK)_

```bash
# Grabar cinco minutos durante el problema
kubectl exec deploy/payments -- jcmd 1 JFR.start name=p99 settings=profile \
  duration=5m filename=/dumps/p99.jfr

# Dos histogramas separados en el tiempo: interesa la diferencia
kubectl exec deploy/payments -- jcmd 1 GC.class_histogram > histo-1.txt
sleep 600
kubectl exec deploy/payments -- jcmd 1 GC.class_histogram > histo-2.txt

# Motivo del último reinicio
kubectl get pod -l app=payments \
  -o jsonpath='{.items[*].status.containerStatuses[*].lastState.terminated.reason}'
```

Con varias réplicas, `deploy/payments` elige un pod. Para comparar dos histogramas hay que indicar el mismo nombre de pod en ambos.

La comparación de histogramas es una técnica simple y efectiva. En el programa con fuga, separados por poco más de un segundo:

_Crecimiento entre dos histogramas_

| Clase | Instancias, primera muestra | Instancias, segunda muestra |
|---|---|---|
| `byte[]` | 118.827 | 209.527 |
| `ConcurrentHashMap$Node` | 56.563 | 101.913 |
| `IdempotencyEntry` | 55.501 | 100.851 |

`byte[]` encabeza casi cualquier histograma de Java y, por sí solo, no dice mucho. Lo revelador es que una clase propia, `IdempotencyEntry`, crezca al mismo ritmo que los nodos de un mapa. Eso indica qué buscar en el código.

## Caso práctico: latencia P99, memoria en aumento y reinicios

El escenario es ficticio. Un servicio de pagos con Spring Boot, desplegado en Kubernetes, muestra un P99 creciente, consumo elevado de memoria, pausas frecuentes y reinicios ocasionales. El P50 se mantiene estable.

### 1. Observar antes de intervenir

Cuatro preguntas delimitan el problema. ¿Cuál fue el motivo de los reinicios: `OOMKilled`, `OutOfMemoryError` o una liveness probe fallida? ¿Las pausas coinciden en el tiempo con los picos de latencia? ¿Cuánta memoria queda ocupada después de cada recolección? ¿Cambió algo, como una versión, el tráfico o la configuración?

Con Micrometer y Prometheus, las series relevantes son `jvm_gc_pause_seconds`, `jvm_gc_live_data_size_bytes`, `jvm_memory_used_bytes` por área y `jvm_gc_memory_allocated_bytes_total`. Del lado del contenedor, `container_memory_working_set_bytes` contra su límite.

### 2. Formular hipótesis que se puedan descartar

_Hipótesis y evidencia que las distingue_

| Hipótesis | Qué se esperaría ver | Qué la descartaría |
|---|---|---|
| Fuga en el heap | El piso posterior a cada GC sube de forma sostenida | Piso estable bajo carga constante |
| Heap insuficiente para la carga | Piso alto pero estable, recolecciones muy seguidas | Abundante espacio libre después de cada GC |
| Asignación excesiva | Piso bajo, muchas recolecciones jóvenes, tasa de asignación en aumento | Tasa de asignación sin cambios |
| Memoria nativa | El contenedor crece y el heap no; `OOMKilled` | Ambos crecen juntos |
| La causa no es el GC | Picos de latencia sin pausas coincidentes | Correlación temporal clara |

La última fila es la que más se omite. Un pool de conexiones agotado, un bloqueo en la base de datos o la limitación de CPU del contenedor también elevan el P99 sin afectar el P50.

### 3. Reunir evidencia

Supongamos que el motivo de los reinicios es `OutOfMemoryError` y que el piso sube unos 40 MB por hora, con independencia del tráfico nocturno. La evidencia apunta a una fuga. Dos histogramas sobre el mismo pod muestran el crecimiento de una clase propia. Un heap dump abierto con Eclipse MAT permite recorrer el camino desde esa clase hasta la raíz que la retiene: un mapa estático.

### 4. Identificar la causa

El mapa guarda las respuestas de los pagos para detectar duplicados. Se incorporó como optimización y nadie definió cuándo se eliminaban las entradas. La causa técnica es la falta de límite. La causa de fondo es que una decisión sobre idempotencia quedó resuelta como un detalle de implementación.

### 5. Diseñar un experimento

Se reproduce en un ambiente de pruebas, con la misma imagen, los mismos límites y una carga constante. Se compara la versión actual con la corregida, cambiando una sola variable. El criterio se escribe antes de ejecutar: *después del calentamiento, el piso posterior a cada recolección no debe crecer durante dos horas de carga sostenida*.

### 6. Aplicar el cambio adecuado

Mover el registro a la base de datos corrige la causa. Si el despliegue va a demorar, aumentar el heap puede ser una mitigación razonable, siempre que se registre como tal y con fecha de vencimiento. Cambiar el recolector no ayudaría: ZGC tampoco puede liberar objetos alcanzables.

Con otra hipótesis confirmada, la respuesta sería diferente:

- **Heap insuficiente:** aumentar el heap y el límite del contenedor, manteniendo el margen para memoria nativa.
- **Asignación excesiva:** usar los eventos de asignación de JFR para encontrar el código que la genera antes de tocar parámetros.
- **Pausas largas con heap sano:** ajustar el objetivo de pausa de G1 o evaluar ZGC. La guía de Oracle desaconseja fijar el tamaño de la generación joven con `-Xmn`, porque anula el control de pausas.

### 7. Verificar el resultado

Se despliega en una fracción de las instancias y se comparan las mismas métricas del primer paso, con tráfico equivalente. El P99 es el resultado que importa al negocio. El piso posterior a cada recolección demuestra que se corrigió la causa.

### 8. Decidir el rollback de antemano

Las condiciones se definen antes del despliegue. Por ejemplo: revertir si la tasa de error supera el umbral acordado, si el P99 empeora respecto del grupo de control o si aparecen duplicados. El último criterio no es de rendimiento y es el más importante, porque el cambio modifica la detección de pagos repetidos.

## Parámetros: qué se puede decir sin medir

La guía de Oracle para G1 recomienda usarlo con su configuración por defecto, definir un tamaño máximo de heap y, si hace falta, ajustar el objetivo de pausa. Es un buen resumen de cuánto conviene intervenir al comienzo.

_Parámetros frecuentes y la pregunta previa a cada uno_

| Parámetro | Para qué sirve | Pregunta previa |
|---|---|---|
| `-Xmx` o `-XX:MaxRAMPercentage` | Limitar el heap | ¿Cuánta memoria usa el proceso fuera del heap? |
| `-Xms` igual a `-Xmx` | Evitar que el heap cambie de tamaño | ¿El consumo fijo es aceptable para la densidad del cluster? |
| `-XX:MaxGCPauseMillis` | Cambiar el objetivo de pausa de G1 | ¿Las pausas explican la latencia? Un objetivo menor suele costar throughput |
| `-XX:MaxMetaspaceSize` | Acotar los metadatos de clases | ¿Hay crecimiento de clases cargadas? |
| `-Xss` | Cambiar el stack de cada hilo | ¿Cuántos hilos de plataforma hay? |

Copiar los parámetros de otro servicio traslada también supuestos que nadie documentó. Cada parámetro distinto del valor por defecto debería tener al lado el motivo y la medición que lo justificó.

## Cómo trasladarlo al equipo

La mayoría de los equipos no necesita especialistas en Garbage Collection. Necesita que el diagnóstico no dependa de una sola persona. Algunas medidas con buena relación entre esfuerzo y beneficio:

- Incluir en la plantilla de servicios el recolector explícito, el log de GC y el heap dump ante `OutOfMemoryError`. Durante un incidente ya es tarde para activarlos.
- Alertar sobre la tendencia del piso posterior a cada recolección, y no solo sobre el porcentaje de heap usado, que sube y baja en condiciones normales.
- Preguntar, en la revisión de cualquier caché o colección estática, quién elimina las entradas y cuándo.
- Ensayar una vez el diagnóstico completo con un programa que tenga una fuga conocida, como el de este artículo.

Al explicar el tema a otra persona del equipo, suele funcionar mejor empezar por dos logs, uno con el piso estable y otro creciente, y preguntar qué diferencia se observa. La teoría de las generaciones se entiende con más facilidad cuando ya hay algo que explicar.

## Preguntas para una entrevista o una revisión técnica

### ¿Cómo funciona el Garbage Collector?

**Respuesta.** Determina qué objetos son alcanzables desde un conjunto de raíces, como las variables de los hilos y los campos estáticos, y recupera el espacio del resto. La mayoría de los recolectores de HotSpot separa los objetos por edad, porque casi todos mueren jóvenes. G1 divide el heap en regiones, recolecta las jóvenes con pausas breves, marca las viejas en forma concurrente y recupera primero las que tienen más basura.

**Repregunta.** ¿Por qué el costo de una recolección joven depende de los objetos que sobreviven?

### ¿Puede haber una fuga de memoria en Java?

**Respuesta.** Sí. El recolector libera lo inalcanzable, y una fuga consiste en objetos innecesarios que siguen referenciados, por ejemplo desde un mapa estático sin límite. Se reconoce porque la memoria ocupada después de cada recolección crece de forma sostenida. Lo confirmaría comparando dos histogramas y buscando en un heap dump el camino hasta la raíz.

**Repregunta.** ¿Cómo se distingue de un heap que es chico para la carga?

### El pod se reinicia con OOMKilled y el heap está al 60 %. ¿Qué revisaría?

**Respuesta.** `OOMKilled` lo produce el kernel cuando el contenedor supera su límite, así que miraría la memoria total del proceso. Si el heap está bien, el crecimiento está en la memoria nativa: hilos, Metaspace, direct buffers o bibliotecas nativas. Activaría Native Memory Tracking en un ambiente de prueba. Subir `-Xmx` sin cambiar el límite reduciría el margen.

**Repregunta.** ¿Qué podría consumir memoria sin aparecer en Native Memory Tracking?

### ¿Qué experiencia tiene con tuning de la JVM?

**Respuesta honesta para quien conoce los mecanismos y todavía no hizo tuning avanzado en producción.** Conozco el modelo de memoria, sé leer un log de GC y usar JFR, y practiqué el diagnóstico en un laboratorio. No ajusté un recolector en un sistema de alta exigencia. Ante un caso real empezaría por verificar si el GC explica la latencia, descartaría una fuga y cambiaría un parámetro por vez, con una medición antes y después y un criterio de rollback. Si el caso excediera mi experiencia, buscaría a alguien que la tuviera.

**Repregunta.** ¿Qué evidencia lo convencería de que el problema no es el GC?

## Ejercicio de consolidación

Escribir un programa que acumule objetos en una colección estática y ejecutarlo con `-Xmx256m`, `-Xlog:gc` y `-XX:+HeapDumpOnOutOfMemoryError`.

1. Antes de ejecutarlo, escribir qué se espera ver en el log.
2. Tomar dos histogramas con `jcmd` y explicar qué clase crece.
3. Abrir el heap dump en Eclipse MAT y encontrar el camino hasta la raíz.
4. Repetir con `-Xmx512m`. ¿Se corrigió el problema?
5. Repetir con `-XX:+UseZGC -XX:+ZGenerational`. ¿Cambió el resultado final?
6. Corregir la retención y mostrar, con el log, que el piso es estable.

*Criterio para considerarlo aprendido:* poder explicar en dos minutos, con los logs a la vista y sin apuntes, por qué los pasos 4 y 5 no corrigen la causa.

## Glosario

_Términos usados en el artículo_

| Término | Significado |
|---|---|
| Allocation rate | Cantidad de memoria que la aplicación solicita por unidad de tiempo |
| Evacuation failure | Situación en la que G1 no encuentra espacio para copiar los objetos vivos |
| Footprint | Memoria total que utiliza el proceso |
| GC Root | Punto de partida desde el cual el recolector determina qué está vivo |
| IHOP | Umbral de ocupación que inicia el marcado concurrente en G1 |
| JFR | Java Flight Recorder, registro de eventos integrado en la JVM |
| Metaspace | Memoria nativa donde HotSpot guarda los metadatos de las clases |
| NMT | Native Memory Tracking, seguimiento de la memoria que la JVM usa internamente |
| Promoción | Traslado de un objeto a la generación vieja |

## Referencias

- Oracle. [Java Virtual Machine Specification 21, capítulo 2](https://docs.oracle.com/javase/specs/jvms/se21/html/jvms-2.html) y [Java Language Specification 21, capítulo 12](https://docs.oracle.com/javase/specs/jls/se21/html/jls-12.html).
- Oracle. HotSpot Garbage Collection Tuning Guide 21: [Available Collectors](https://docs.oracle.com/en/java/javase/21/gctuning/available-collectors.html), [Garbage-First (G1)](https://docs.oracle.com/en/java/javase/21/gctuning/garbage-first-g1-garbage-collector1.html) y [G1 Tuning](https://docs.oracle.com/en/java/javase/21/gctuning/garbage-first-garbage-collector-tuning.html).
- Oracle. [Comando java](https://docs.oracle.com/en/java/javase/21/docs/specs/man/java.html), [comando jcmd](https://docs.oracle.com/en/java/javase/21/docs/specs/man/jcmd.html), [Native Memory Tracking](https://docs.oracle.com/en/java/javase/21/vm/native-memory-tracking.html) y [Troubleshoot Memory Leaks](https://docs.oracle.com/en/java/javase/21/troubleshoot/troubleshooting-memory-leaks.html).
- Oracle. API de Java 21: [java.lang.ref](https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/lang/ref/package-summary.html) y [System.gc](https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/lang/System.html).
- OpenJDK, G1: [JEP 248](https://openjdk.org/jeps/248) (por defecto en servidores) y [JEP 523](https://openjdk.org/jeps/523) (por defecto en todos los entornos).
- OpenJDK, ZGC: [JEP 439](https://openjdk.org/jeps/439), [JEP 474](https://openjdk.org/jeps/474) y [JEP 490](https://openjdk.org/jeps/490).
- OpenJDK, Shenandoah: [JEP 379](https://openjdk.org/jeps/379) y [JEP 521](https://openjdk.org/jeps/521).
- OpenJDK. [JEP 328: Flight Recorder](https://openjdk.org/jeps/328) y [JEP 421: Deprecate Finalization for Removal](https://openjdk.org/jeps/421).
- Kubernetes. [Resource Management for Pods and Containers](https://kubernetes.io/docs/concepts/configuration/manage-resources-containers/) y [Assign Memory Resources](https://kubernetes.io/docs/tasks/configure-pod-container/assign-memory-resource/).
- Eclipse Foundation. [Memory Analyzer (MAT)](https://eclipse.dev/mat/).

---

**En síntesis: el Garbage Collector resuelve la liberación de memoria y deja en manos del equipo la decisión sobre qué retener. Ante un problema de latencia o de memoria, el orden que mejor funciona es observar el piso después de cada recolección, separar el heap del resto del proceso, formular hipótesis que se puedan descartar y cambiar una variable por vez.**
