# Más allá de Spring Boot: los fundamentos de Java que sostienen las decisiones de un Technical Lead

_2026-12-15 · 24 min de lectura_

Spring Boot permite construir un servicio correcto sin pensar en proxies, en el Persistence Context ni en el modelo de memoria de Java. Esa es su virtud, y también la razón por la que ciertos errores resultan difíciles de explicar cuando aparecen: una transacción que no se abrió, cien consultas donde se esperaba una, dos débitos aprobados sobre un saldo que alcanzaba para uno. Este artículo recorre los mecanismos que hay debajo de esas abstracciones, con ejemplos de una plataforma de pagos ficticia, y propone una forma de usarlos al revisar código, diagnosticar incidentes y acompañar a un equipo.

## Resumen

- La igualdad de objetos es una decisión de dominio. En Java, `80.0` y `80.00` son `BigDecimal` distintos según `equals` e iguales según `compareTo`.
- El Garbage Collector libera lo inalcanzable, no lo innecesario. Una fuga de memoria en Java es un objeto que ya no hace falta y que alguien sigue referenciando.
- `synchronized` protege una sección crítica dentro de una JVM. Entre dos instancias, la coordinación tiene que ocurrir en un lugar que ambas compartan, por lo general la base de datos.
- `@Transactional` actúa a través de un proxy. Si la llamada no pasa por él, la anotación no tiene efecto.
- El problema N+1 depende de cómo se consulta, no solo de si la relación es `LAZY` o `EAGER`.
- Antes de recuperar un evento perdido en Kafka hay que establecer en qué punto se perdió. En algunos casos, Kafka ya no puede devolverlo.

## Por qué volver a los fundamentos

A medida que una persona asume responsabilidades de liderazgo técnico, la agenda cambia. Coordinar, definir prioridades, escribir propuestas de arquitectura y acompañar a otros ocupa tiempo que antes se dedicaba a programar. Es una evolución natural del rol, con un efecto secundario conocido: se conserva el vocabulario y se pierde parte del detalle.

El detalle sigue haciendo falta. Quien revisa un pull request necesita notar que un método anotado con `@Transactional` se invoca desde la misma clase. Quien participa de un incidente tiene que distinguir una pausa del recolector de una fuga de memoria. Y quien aprueba una arquitectura debería poder explicar qué garantía ofrece cada componente y cuál no.

No se trata de que el liderazgo resuelva todos los problemas en persona. La comprensión de los mecanismos sirve para hacer mejores preguntas, evaluar las respuestas y enseñar el razonamiento, además de la solución.

## El caso de estudio y cómo se verificaron los ejemplos

Los ejemplos pertenecen a una plataforma de procesamiento de pagos inventada. Hay pagos (`Payment`), comercios (`Merchant`), cuentas con saldo (`Account`) y un proveedor externo que ejecuta los cobros.

La línea base es Java 21 y Spring Boot 3.x. Es una elección pedagógica: a diciembre de 2026, la rama 3.5 ya terminó su soporte open source y los proyectos nuevos tienen disponible Spring Boot 4. Los mecanismos que se describen no cambian por eso, pero conviene consultar la documentación de la versión en uso.

> **Qué se ejecutó:** Los resultados de los ejemplos de identidad, concurrencia, transacciones e Hibernate provienen de ejecuciones reales con Temurin 21.0.13, Spring Boot 3.5.16, Hibernate 6.6 y PostgreSQL 16.6. Son demostraciones de comportamiento, no benchmarks. Los comandos de Kafka son ilustrativos y no se ejecutaron para este artículo.

## Identidad e igualdad: cuándo dos importes son el mismo

El operador `==` compara referencias: responde si dos variables apuntan al mismo objeto. El método `equals` responde si dos objetos representan lo mismo, y esa definición la pone quien diseña la clase. La implementación heredada de `Object` usa identidad, de modo que una clase que no redefine `equals` trata como distintos a dos objetos con idéntico contenido.

El contrato se completa con `hashCode`: dos objetos iguales deben devolver el mismo valor. La inversa no se exige. Dos objetos distintos pueden compartir `hashCode`, y `HashMap` lo resuelve comparando con `equals` dentro del bucket. Si se redefine `equals` sin `hashCode`, dos claves iguales pueden terminar en buckets diferentes y la búsqueda falla sin lanzar ningún error.

En un sistema financiero, el caso más frecuente aparece con `BigDecimal`:

_Igualdad de importes con distinta escala_

```java
record Money(BigDecimal amount, String currency) {}

var a = new BigDecimal("80.0");
var b = new BigDecimal("80.00");

a.equals(b);                                         // false: compara valor y escala
a.compareTo(b);                                      // 0: compara solo el valor
new HashSet<>(List.of(a, b)).size();                 // 2: HashSet usa equals
new TreeSet<>(List.of(a, b)).size();                 // 1: TreeSet usa compareTo
new Money(a, "USD").equals(new Money(b, "USD"));     // false
```

Un `record` genera `equals` a partir de sus componentes, por lo que hereda el criterio de `BigDecimal`. Si un importe llega de una API con un decimal y otro de la base de datos con dos, una conciliación basada en `equals` informa diferencias que no existen. La corrección es normalizar la escala en un solo lugar, el constructor del value object:

_Normalización en el constructor compacto_

```java
record Money(BigDecimal amount, String currency) {
    Money {
        amount = amount.setScale(2, RoundingMode.UNNECESSARY);
    }
}
```

`RoundingMode.UNNECESSARY` lanza una excepción si la conversión exigiera redondear. Es deliberado: un importe con tres decimales donde se esperaban dos es un error que conviene ver. El ejemplo fija dos decimales por simplicidad, aunque no todas las monedas los usan; en un caso real, la escala depende de la moneda.

El segundo problema habitual son las claves mutables. Si se modifica un campo que participa en `hashCode` después de insertar el objeto en un `HashMap`, la entrada queda en el bucket anterior. En la prueba, el mapa informa tamaño 1 y `get` devuelve `null`, tanto con el objeto modificado como con uno igual al original. La entrada ocupa memoria y no se puede recuperar por clave. De ahí la recomendación de usar claves inmutables.

## Memoria: qué mantiene vivo a un objeto

Conviene despejar primero una pregunta clásica. Java pasa los argumentos siempre por valor. Cuando el argumento es un objeto, el valor que se copia es la referencia. Un método puede modificar el estado del objeto recibido, pero si reasigna el parámetro, quien lo llamó no se entera.

Al terminar un método desaparece su frame del stack, y con él sus variables locales. Los objetos que esas variables referenciaban no se destruyen en ese momento. Dejan de tener una referencia desde allí y, si nadie más los alcanza, pasan a ser elegibles para el Garbage Collector, que decidirá cuándo liberar ese espacio. Asignar `null` a una variable tiene el mismo alcance: elimina una referencia, no un objeto.

La especificación del lenguaje define como alcanzable a todo objeto al que se pueda acceder en alguna continuación posible de la ejecución desde un hilo vivo. En la práctica, el recolector parte de un conjunto de raíces (variables locales de los hilos, campos estáticos, referencias desde código nativo) y recorre las referencias. Por eso dos objetos que se apuntan entre sí, pero a los que nadie más llega, son recolectables.

Esta definición explica las fugas de memoria. El recolector no conoce la intención del programa. Un mapa estático que acumula respuestas para detectar solicitudes repetidas, sin límite ni vencimiento, mantiene alcanzables todas las entradas. Ningún parámetro de la JVM corrige eso; a lo sumo demora el `OutOfMemoryError`.

El tema tiene suficiente extensión para un texto propio. [El capítulo sobre memoria y Garbage Collection](/blog/jvm-memoria-garbage-collection-tuning/) desarrolla el modelo generacional, G1, la comparación entre recolectores y un caso de diagnóstico en Kubernetes.

## Concurrencia dentro de una JVM

¿Qué sucede realmente cuando dos hilos ejecutan `counter++`? La expresión parece una operación y son tres: leer el valor, sumar uno y escribir el resultado. Si dos hilos leen 41 antes de que alguno escriba, ambos escriben 42 y se pierde un incremento.

La prueba usa ocho hilos con 100.000 incrementos cada uno. El total esperado es 800.000:

_Resultado de tres ejecuciones con ocho hilos (esperado: 800.000)_

| Implementación | Ejecución 1 | Ejecución 2 | Ejecución 3 |
|---|---|---|---|
| `int` sin sincronizar | 190.990 | 232.684 | 201.232 |
| `volatile int` | 262.261 | 209.650 | 270.966 |
| `synchronized` | 800.000 | 800.000 | 800.000 |
| `AtomicInteger` | 800.000 | 800.000 | 800.000 |
| `ConcurrentHashMap` con `get` y `put` | 102.111 | 97.989 | 105.987 |
| `ConcurrentHashMap` con `merge` | 800.000 | 800.000 | 800.000 |

Las cifras incorrectas cambian en cada ejecución y en cada equipo. Lo estable es la conclusión: solo tres variantes garantizan el resultado.

El caso de `volatile` es el que más confusión genera. El Java Memory Model distingue propiedades que suelen mezclarse:

- **Atomicidad:** una operación ocurre completa o no ocurre, sin estados intermedios visibles.
- **Visibilidad:** lo que escribe un hilo puede ser observado por otro.
- **Ordenamiento:** la relación *happens-before* establece qué escrituras están garantizadas como visibles ante una lectura.

`volatile` aporta visibilidad y ordenamiento. Una escritura en una variable `volatile` ocurre antes que toda lectura posterior de esa variable. No convierte en atómica una secuencia de lectura, cálculo y escritura. Es adecuada para una señal de apagado que un hilo escribe y otros consultan, e insuficiente para un contador.

_Elección de un mecanismo según el problema_

| Mecanismo | Qué resuelve | Límite principal |
|---|---|---|
| `volatile` | Publicar un valor que otros hilos leen | No protege actualizaciones compuestas |
| `AtomicInteger`, `AtomicLong` | Actualizar una variable mediante compare-and-set | Una sola variable; no cubre invariantes entre varias |
| `LongAdder` | Contadores con mucha contención, como métricas | La suma no es una lectura atómica del total |
| `synchronized` | Una sección crítica con varias variables | Serializa a quienes compiten por el mismo monitor |
| `ReentrantLock` | Lo anterior, con espera limitada o interrumpible | Exige liberar en un bloque `finally` |
| `ConcurrentHashMap` | Operaciones atómicas por clave | No protege los valores mutables que contiene |

La última fila merece atención. `ConcurrentHashMap` garantiza la atomicidad de operaciones como `merge` o `computeIfAbsent`, no la de un `get` seguido de un `put`. Tampoco vuelve seguros los valores que guarda: un `ArrayList` dentro de un `ConcurrentHashMap` sigue siendo un `ArrayList`. En la misma prueba, agregar 800.000 elementos a una lista almacenada así dejó entre 113.561 y 203.233.

Los virtual threads de Java 21 no modifican este análisis. Abaratan los hilos que esperan, por lo que es posible tener muchos más, y cada condición de carrera existente tiene entonces más oportunidades de manifestarse. Hay una diferencia de versión para tener en cuenta: en Java 21, un virtual thread que se bloquea dentro de `synchronized` retiene al hilo de plataforma que lo ejecuta. Java 24 eliminó casi todos esos casos con el JEP 491.

## Concurrencia entre instancias: dos débitos sobre el mismo saldo

Una cuenta tiene 100 dólares. Dos instancias del servicio reciben, al mismo tiempo, un débito de 80 cada una. Son dos operaciones legítimas y distintas. La invariante de negocio es que el saldo no puede quedar negativo, así que solo una debería aprobarse.

_Lectura, decisión y escritura en dos instancias_

```mermaid
sequenceDiagram
  participant A as Instancia A
  participant DB as PostgreSQL
  participant B as Instancia B
  A->>DB: SELECT balance (100)
  B->>DB: SELECT balance (100)
  A->>A: 100 alcanza para 80
  B->>B: 100 alcanza para 80
  A->>DB: UPDATE balance = 20, COMMIT
  B->>DB: UPDATE balance = 20, COMMIT
  Note over DB: Dos débitos aprobados, saldo final 20
```

El saldo final es 20, un valor verosímil. No hay excepción ni número negativo que dispare una alerta. Este patrón se conoce como *check-then-act*, y su consecuencia, como *lost update*. Al ejecutarlo contra PostgreSQL con el nivel de aislamiento por defecto, `READ COMMITTED`, ambos débitos se aprobaron. Cada transacción era correcta por separado.

### Por qué synchronized no alcanza

Un monitor de Java existe dentro de un proceso. Dos pods tienen dos JVM, dos heaps y dos monitores. Hay, además, un error menos evidente que se produce en una sola instancia:

_Código problemático: el monitor se libera antes del commit_

```java
@Transactional
public synchronized void debit(Long accountId, BigDecimal amount) {
    var balance = accounts.readBalance(accountId);
    accounts.writeBalance(accountId, balance.subtract(amount));
}
```

El proxy de Spring abre la transacción antes de entrar al método y la confirma después de salir. El monitor, en cambio, se toma y se libera dentro del método. Entre la liberación y el commit hay una ventana en la que otro hilo puede entrar y leer el saldo anterior. En la prueba se aplicaron 500 débitos de 1 sobre un saldo de 1.000, con ocho hilos de una misma JVM. El resultado correcto era 500; las tres ejecuciones terminaron en 509, 523 y 530.

### Alternativas que coordinan en la base de datos

La primera opción a evaluar es una actualización condicional, que reúne la verificación y la escritura en una sola sentencia:

_Débito con UPDATE condicional en Spring Data JPA_

```java
public interface AccountRepository extends JpaRepository<Account, Long> {

    @Modifying
    @Query("""
        update Account a set a.balance = a.balance - :amount
        where a.id = :id and a.balance >= :amount
        """)
    int debitIfEnough(@Param("id") Long id, @Param("amount") BigDecimal amount);
}
```

Si devuelve 1, el débito se aplicó. Si devuelve 0, no había saldo o la cuenta no existe. Funciona porque, en `READ COMMITTED`, la segunda actualización espera a que la primera termine y PostgreSQL vuelve a evaluar la condición `WHERE` sobre la versión nueva de la fila. Con 50 débitos concurrentes de 30 dólares sobre un saldo de 100, se aprobaron exactamente tres y quedaron 10.

Tiene una contrapartida: la sentencia no pasa por el Persistence Context. Si la entidad `Account` ya estaba cargada, conserva el saldo anterior, y el campo `@Version` no se incrementa salvo que la consulta lo haga.

_Comportamiento de cada estrategia ante los dos débitos de 80_

| Estrategia | Resultado observado | Cuándo conviene | Costo |
|---|---|---|---|
| Leer y escribir en `READ COMMITTED` | Dos aprobados | Nunca, para esta invariante | Pérdida silenciosa |
| `UPDATE` condicional | Uno aprobado, otro con 0 filas | La regla se expresa en SQL | La lógica queda en la consulta |
| `@Version` (optimista) | Uno aprobado, otro con `ObjectOptimisticLockingFailureException` | Conflictos poco frecuentes | Hay que reintentar la transacción completa |
| `PESSIMISTIC_WRITE` | Uno aprobado, otro rechazado por saldo | Conflictos frecuentes o reglas complejas en Java | Esperas, riesgo de deadlock |
| `REPEATABLE READ` | Uno aprobado, otro con error 40001 | Varias lecturas que deben ser coherentes | Hay que reintentar la transacción completa |

El comportamiento de `REPEATABLE READ` es el de PostgreSQL, que detecta la actualización concurrente y aborta una de las transacciones. Otros motores resuelven ese nivel de otra manera. El estándar SQL define qué anomalías no deben ocurrir en cada nivel, y cada base de datos puede ofrecer garantías mayores.

### Idempotencia: un problema distinto

Supongamos ahora que un cliente envía un débito, no recibe respuesta y lo reintenta. Llegan dos solicitudes, pero la intención es una. Si el saldo fuera de 200 dólares, el `UPDATE` condicional aprobaría ambas, porque hay fondos suficientes, y el cliente pagaría dos veces.

El control de concurrencia protege una invariante sobre el estado. La idempotencia reconoce que dos mensajes representan la misma operación. Para lo segundo hace falta una clave que genere quien origina la operación y una restricción de unicidad que la respalde:

_Registro de la clave y débito en la misma transacción_

```sql
INSERT INTO debit_request (idempotency_key, account_id, amount)
VALUES ('k-1', 1, 80.00)
ON CONFLICT (idempotency_key) DO NOTHING;
-- 1 fila: operación nueva, continuar con el débito
-- 0 filas: ya procesada, devolver el resultado anterior
```

En la prueba, dos solicitudes simultáneas con la misma clave sobre un saldo de 200 produjeron un débito y un duplicado descartado, con saldo final de 120. La inserción y el débito deben compartir transacción. Si se confirman por separado, una caída entre ambos deja una clave registrada sin débito, y el reintento se descarta por error.

Una restricción `UNIQUE` evita duplicados de la misma operación y no impide que dos operaciones con claves distintas compitan por el mismo saldo. Un sistema de pagos suele necesitar ambas protecciones.

## Inyección de dependencias: qué pertenece al objeto

Spring puede entregar una dependencia por constructor, por atributo o por setter. La documentación del framework recomienda el constructor para las dependencias obligatorias y reserva el setter para las opcionales. Las razones se entienden mejor al observar qué ocurre sin Spring.

Con `@Autowired` sobre un atributo privado, la clase se puede instanciar con `new` y queda en un estado inválido, con la dependencia en `null`. Probarla exige levantar el contexto o recurrir a reflexión. Con el constructor, el objeto no llega a existir sin lo que necesita:

_Servicio con dependencias explícitas_

```java
class CreatePaymentService {
    private final PaymentProviderPort provider;
    private final Clock clock;

    CreatePaymentService(PaymentProviderPort provider, Clock clock) {
        this.provider = provider;
        this.clock = clock;
    }

    PaymentReceipt create(PaymentRequest request) {
        provider.charge(request.id(), request.money());
        return new PaymentReceipt(request.id(), clock.instant());
    }
}
```

_Prueba unitaria sin Spring ni mocks_

```java
@Test
void chargesOnceWithTheRequestIdAsKey() {
    var charged = new ArrayList<UUID>();
    var clock = Clock.fixed(Instant.parse("2026-01-01T00:00:00Z"), ZoneOffset.UTC);
    var service = new CreatePaymentService((key, money) -> charged.add(key), clock);
    var id = UUID.randomUUID();

    var receipt = service.create(new PaymentRequest(id, new Money(new BigDecimal("80.00"), "USD")));

    assertEquals(List.of(id), charged);
    assertEquals(clock.instant(), receipt.createdAt());
}
```

El ejemplo muestra también una distinción que suele pasarse por alto. `PaymentProviderPort` y `Clock` forman parte del estado estable del servicio: son los mismos en todas las llamadas. `PaymentRequest` pertenece a una operación y llega como parámetro. Los beans de Spring son singletons por defecto y atienden solicitudes concurrentes, de modo que guardar en un atributo algo propio de la operación, como el pago en curso, introduce una condición de carrera.

Lombok, con `@RequiredArgsConstructor`, genera el mismo constructor y conserva esas propiedades. Su costo es menos evidente: cuando el constructor no se ve, tampoco se ve que tiene nueve parámetros. Una lista larga de dependencias suele indicar que la clase concentra demasiadas responsabilidades. Declarar el bean con `@Bean` en una clase `@Configuration`, por su parte, resulta útil con clases de terceros o cuando se busca que el código de aplicación no dependa de anotaciones de Spring.

## @Transactional: lo que hace el proxy

¿Qué sucede cuando se invoca un método anotado con `@Transactional`? En la configuración habitual de Spring Boot, el contenedor no entrega la clase original sino una subclase generada en ejecución. En la prueba, el nombre de la clase del bean era `SettlementService$$SpringCGLIB$$0`. Ese proxy intercepta la llamada y sigue una secuencia:

_Recorrido de una llamada transaccional_

```mermaid
sequenceDiagram
  participant C as Cliente del bean
  participant P as Proxy (TransactionInterceptor)
  participant T as TransactionManager
  participant S as Servicio real
  C->>P: settle()
  P->>T: obtener o unirse a una transacción
  T-->>P: conexión asociada al hilo
  P->>S: settle()
  alt retorno normal
    S-->>P: resultado
    P->>T: flush y commit
  else RuntimeException o Error
    S-->>P: excepción
    P->>T: rollback
  end
  P-->>C: resultado o excepción
```

Casi todos los errores con `@Transactional` se deducen de este diagrama:

- **Self-invocation.** Un método que llama a otro de su misma clase usa `this`, no el proxy, y la anotación no interviene.
- **Métodos privados o finales.** Una subclase no puede sobrescribirlos, por lo que tampoco interceptarlos. Desde Spring 6.0, los métodos `protected` y de paquete sí se admiten en proxies basados en clases.
- **Objetos creados con `new`.** No hay contenedor y, por lo tanto, no hay proxy.
- **Trabajo en otro hilo.** La transacción está asociada al hilo. Un método `@Async` no participa de la que abrió quien lo llamó.
- **Excepciones verificadas.** Por defecto, el rollback se produce ante `RuntimeException` y `Error`. Una `IOException` confirma la transacción, salvo que se indique `rollbackFor`. Desde Spring 6.2 se puede cambiar el criterio global con `@EnableTransactionManagement(rollbackOn = ALL_EXCEPTIONS)`.

### Ejercicio: commit, rollback o ninguna transacción

En los seis casos, el método guarda una fila y después ocurre algo. Conviene anticipar el resultado antes de leer la tabla siguiente.

_Seis variantes para analizar_

```java
void settleAll() { settleOne(); }                                          // A

@Transactional
public void settleOne() { save("a"); throw new IllegalStateException(); }

@Transactional
public void importFile() throws IOException { save("b"); throw new IOException(); }   // B

@Transactional(rollbackFor = IOException.class)
public void importStrict() throws IOException { save("c"); throw new IOException(); } // C

@Transactional
public void swallow() {                                                    // D
    save("d");
    try { throw new IllegalStateException(); } catch (IllegalStateException e) { }
}

@Transactional
public void withFee() {                                                    // E
    save("e");
    try { fees.charge(); } catch (IllegalStateException e) { }  // otro bean, REQUIRED
}

@Transactional
public void withSeparateFee() {                                            // F
    save("f");
    try { fees.chargeNew(); } catch (IllegalStateException e) { } // otro bean, REQUIRES_NEW
}
```

_Resultados obtenidos al ejecutar cada caso desde otro bean_

| Caso | ¿Queda la fila? | Explicación |
|---|---|---|
| A | Sí | `settleAll` no es transaccional y la llamada interna no pasa por el proxy. El repositorio guardó en su propia transacción |
| B | Sí | `IOException` es verificada: commit |
| C | No | `rollbackFor` la incluye: rollback |
| D | Sí | La excepción no llegó al proxy: commit |
| E | No | `charge` participó de la misma transacción y la marcó para rollback. Al intentar el commit, Spring lanza `UnexpectedRollbackException` |
| F | Sí | `REQUIRES_NEW` usa una transacción independiente; la externa no se ve afectada |

El caso E suele sorprender: se capturó la excepción y aun así la operación falla, con un mensaje que no menciona la causa. El F parece la solución natural, pero mantiene ocupada la primera conexión mientras pide una segunda. La documentación de Spring advierte que, sin un pool dimensionado para eso, los hilos pueden quedar bloqueados entre sí.

## Hibernate y el problema N+1

Una pantalla lista cien pagos con el nombre de su comercio. La relación de `Payment` con `Merchant` es `LAZY` y el código parece inofensivo:

_Código problemático_

```java
List<Payment> payments = paymentRepository.findAll();
payments.forEach(p -> log.info(p.getMerchant().getName()));
```

La primera consulta trae los pagos. Cada `getName()` sobre un comercio todavía no cargado dispara otra. ¿Son siempre 101? No. El Persistence Context guarda una sola instancia por identificador, así que el número depende de cuántos comercios distintos haya:

_Sentencias ejecutadas al listar 100 pagos (Hibernate Statistics)_

| Variante | 100 comercios distintos | 10 comercios distintos |
|---|---|---|
| `LAZY`, accediendo al nombre | 101 | 11 |
| `LAZY`, sin acceder al comercio | 1 | 1 |
| `EAGER` con JPQL | 101 | 11 |
| `JOIN FETCH` | 1 | 1 |
| Proyección a DTO | 1 | 1 |

Dos filas ayudan a corregir intuiciones frecuentes. La segunda columna explica por qué el problema no se nota en desarrollo, donde los datos de prueba tienen pocos comercios. Y la tercera fila muestra que `EAGER` no lo evita: con JPQL, Hibernate ejecuta la consulta tal como fue escrita y después carga cada asociación por separado. `EAGER` indica cuándo se carga una relación, sin prometer que será en una sola sentencia.

_Dos formas de corregirlo_

```java
// Cuando se necesitan las entidades, por ejemplo para modificarlas
@Query("select p from Payment p join fetch p.merchant")
List<Payment> findAllWithMerchant();

// Cuando solo se van a mostrar datos
@Query("""
    select new lab.PaymentView(p.id, p.amount, m.name)
    from Payment p join p.merchant m
    """)
List<PaymentView> findViews();
```

Cada estrategia tiene límites. `JOIN FETCH` sobre una relación `@ManyToOne` no multiplica filas, pero sobre una colección sí, y combinar dos colecciones genera un producto cartesiano. Si además se pagina, Hibernate no puede aplicar el límite en SQL: en la prueba, pedir una página de dos comercios con sus pagos cargó 110 entidades (los diez comercios y los cien pagos existentes) y registró la advertencia `HHH90003004`. La propiedad `hibernate.query.fail_on_pagination_over_collection_fetch` convierte esa advertencia en un error. Para paginar con colecciones, una alternativa es obtener primero los identificadores de la página y después sus datos, o usar batch fetching.

Para que el problema no regrese, la cantidad de consultas puede formar parte de una prueba:

_Prueba que controla la cantidad de sentencias_

```java
@Test
void listsPaymentsWithOneStatement() {
    var statistics = entityManagerFactory.unwrap(SessionFactory.class).getStatistics();
    statistics.clear();

    paymentRepository.findViews();

    assertEquals(1, statistics.getPrepareStatementCount());
}
```

Requiere `hibernate.generate_statistics=true` en el perfil de pruebas. En producción, la señal equivalente es una traza con muchas consultas idénticas y cortas dentro de una misma solicitud.

## Kafka: recuperar un evento exige saber dónde se perdió

"Se perdió un evento" describe un síntoma. Antes de proponer un replay conviene ubicar el punto de falla, porque cada tramo del recorrido tiene una recuperación diferente y en algunos no hay nada que recuperar desde Kafka.

_Diagnóstico según el punto de falla_

| Qué ocurrió | Cómo se comprueba | Recuperación |
|---|---|---|
| El productor nunca publicó | El pago existe en la base y no hay registro en el tópico | Publicar desde la fuente de verdad; prevenir con transactional outbox |
| El consumidor está atrasado | Lag creciente, offset confirmado que avanza | No hay pérdida. Resolver la causa del atraso |
| Se confirmó el offset antes de terminar el trabajo | El offset avanzó y no hay efecto en la base | Replay del rango afectado; confirmar después de procesar |
| Se procesó y falló antes de confirmar el offset | El efecto existe y el evento vuelve a llegar | No hay pérdida sino un duplicado. Consumidor idempotente |
| Terminó en un dead letter topic | El registro está en el DLT con la causa en sus headers | Corregir la causa y reprocesar |
| Cambió el esquema y falla la deserialización | Excepciones de deserialización desde un offset determinado | Desplegar un consumidor compatible y reanudar |
| Venció la retención | El offset buscado es menor que el más antiguo disponible | Imposible desde Kafka. Reconstruir desde la base o un archivo histórico |
| El cluster perdió los datos | Particiones sin réplicas sincronizadas, huecos respecto del origen | Imposible desde Kafka. Reconciliar con el origen |

Las dos últimas filas fijan un límite que conviene discutir antes del incidente. Kafka conserva registros durante el tiempo configurado; no es, por defecto, un archivo permanente. Si un flujo es crítico, tiene que existir otra fuente desde la cual reconstruirlo.

Cuando el evento sigue en el tópico, hay dos caminos. El primero es un consumer group independiente, que lee desde el punto necesario sin afectar al original. El segundo es mover los offsets del grupo existente, con sus instancias detenidas:

_Inspección y ajuste de offsets en un entorno de pruebas (ilustrativo)_

```bash
# Estado del grupo: offset actual, offset final y lag por partición
kafka-consumer-groups.sh --bootstrap-server localhost:9092 \
  --describe --group settlement

# Simular el cambio: muestra los offsets resultantes sin aplicarlos
kafka-consumer-groups.sh --bootstrap-server localhost:9092 \
  --group settlement --topic payments.confirmed \
  --reset-offsets --to-datetime 2026-01-15T10:00:00.000 --dry-run
```

Reemplazar `--dry-run` por `--execute` aplica el cambio. Cualquier replay vuelve a entregar eventos ya procesados, por lo que solo es seguro si el consumidor es idempotente. Esa propiedad, junto con outbox, reintentos y dead letter topics, se trata en el artículo sobre [arquitectura orientada a eventos](/blog/arquitectura-orientada-eventos-kafka-spring-boot-aws/).

## Cuando el resultado es desconocido

Un proveedor recibe una solicitud de cobro, la ejecuta y la respuesta no llega a tiempo. Desde el servicio se ve un timeout. ¿Se cobró o no? Con la información disponible no es posible saberlo, y tratar el timeout como un rechazo puede terminar en un segundo cobro.

La primera decisión es de modelo: además de aprobado y rechazado, hace falta un estado para lo desconocido. A partir de ahí, el procedimiento es acotado:

1. Guardar el pago como pendiente, con su clave de idempotencia, antes de llamar al proveedor.
2. Enviar esa clave en la solicitud y repetirla en cada reintento. Generar una nueva equivale a pedir otro cobro.
3. Ante un timeout, marcar el resultado como desconocido y consultar al proveedor por esa clave.
4. Reintentar con espera creciente y variación aleatoria, para no sumar carga a un servicio en problemas.
5. Conciliar periódicamente contra los registros del proveedor, porque los pasos anteriores también pueden fallar.

La llamada externa tampoco debería ocurrir dentro de una transacción de base de datos. Mientras el proveedor demora, la transacción retiene una conexión del pool, y un tercero lento alcanza para agotar las conexiones de todo el servicio. El modelo de estados se desarrolla en [webhooks de pagos y máquinas de estado](/blog/webhooks-pagos-maquinas-de-estado/).

## Dónde ubicar estas decisiones

La arquitectura hexagonal, que Alistair Cockburn formuló como *Ports and Adapters*, propone que una aplicación pueda ser usada por personas, programas o pruebas, y desarrollarse aislada de sus dispositivos y bases de datos. `PaymentProviderPort`, en el ejemplo de inyección, es un puerto: expresa lo que la aplicación necesita en sus propios términos. El adaptador que conoce la API del proveedor vive afuera.

El beneficio concreto es poder probar el caso de uso en milisegundos y cambiar de proveedor sin tocar la regla de negocio. El costo son más tipos y conversiones entre capas, difíciles de justificar en un servicio que solo expone operaciones de lectura y escritura.

El patrón tampoco debería ocultar lo que importa. La elección entre un `UPDATE` condicional y un bloqueo optimista es una decisión de persistencia con consecuencias de negocio. Un puerto llamado `save(account)` la esconde. Uno llamado `debitIfEnough(accountId, amount)` la hace visible para quien lee el caso de uso.

## Del conocimiento individual a la capacidad del equipo

Una persona que detecta estos problemas en las revisiones resulta útil. Un equipo que los detecta sin ella es más sólido. El trabajo de liderazgo técnico consiste en recorrer esa distancia, y cada hallazgo ofrece una oportunidad.

_De un hallazgo a una mejora del equipo_

| Situación | Conversación con quien escribió el código | Cambio que queda en el sistema |
|---|---|---|
| Aparece una consulta N+1 | Mirar juntos el SQL generado y contar las sentencias | Pruebas con límite de consultas en los listados críticos |
| `@Transactional` sin efecto | Dibujar el proxy y seguir la llamada | Regla de ArchUnit para los casos detectables y guía breve |
| Condición de carrera en producción | Reconstruir la línea de tiempo de ambos procesos | Prueba concurrente que verifica la invariante |
| Pagos duplicados | Separar reintento de operación nueva | Clave de idempotencia obligatoria en el contrato de la API |
| Código generado con IA que nadie puede explicar | Pedir la explicación del mecanismo, no de la sintaxis | La autoría implica poder defender el cambio en la revisión |

El orden de las columnas importa. La conversación viene antes que la regla, porque una norma sin explicación se cumple hasta la primera excepción. Y si el problema llegó a producción, un postmortem que busca causas en el sistema obtiene más información que uno que busca responsables.

También ocurre que quien lidera no conoce la causa. Decirlo con claridad y mostrar cómo se investiga (formular una hipótesis, elegir la evidencia que podría descartarla, acotar el experimento) enseña más que una respuesta inmediata. El equipo aprende un método que podrá usar cuando esa persona no esté.

Para conservar la fluidez no hay un porcentaje de tiempo válido para todos los roles. Algunas prácticas se adaptan a agendas distintas: reproducir en un laboratorio pequeño el último incidente, leer las notas de versión de las tecnologías en uso, revisar en profundidad pocos cambios de alto impacto o tomar tareas fuera del camino crítico. La inteligencia artificial puede acelerar esa práctica si se la usa para contrastar una explicación propia. Cuando la reemplaza, el conocimiento queda en la herramienta.

## Preguntas para una entrevista o una revisión técnica

Las respuestas están pensadas para decirse en menos de un minuto. La repregunta marca hasta dónde llega la comprensión del mecanismo.

### ¿volatile hace que una variable sea thread-safe?

**Respuesta.** Garantiza visibilidad y orden: una lectura posterior ve la última escritura y lo que ocurrió antes de ella. No hace atómica una operación compuesta como un incremento, que es leer, sumar y escribir. Sirve para una señal que un hilo publica y otros leen. Para un contador usaría `AtomicInteger` o, con mucha contención, `LongAdder`.

**Repregunta.** ¿Qué cambia si la invariante involucra dos variables?

### ¿Por qué un método con @Transactional podría no abrir una transacción?

**Respuesta.** Porque Spring la aplica mediante un proxy. Si la llamada viene de la misma clase, si el método es privado o final, o si el objeto se creó con `new`, el proxy no interviene. Lo comprobaría con `TransactionSynchronizationManager.isActualTransactionActive()` o con el log del interceptor. La corrección habitual es mover el método a otro bean.

**Repregunta.** ¿Qué pasa si se captura la excepción de un método interno con propagación `REQUIRED`?

### ¿La idempotencia resuelve las condiciones de carrera?

**Respuesta.** Resuelve una clase de ellas: la misma operación recibida más de una vez. No protege de dos operaciones legítimas que compiten por el mismo recurso. Para eso hace falta control de concurrencia sobre el estado, como un `UPDATE` condicional, un bloqueo optimista o uno pesimista. En pagos suelen hacer falta las dos cosas.

**Repregunta.** ¿Por qué el registro de la clave y el efecto deben compartir transacción?

### ¿Cómo recuperaría eventos perdidos en Kafka?

**Respuesta.** Primero establecería dónde se perdieron: antes de publicar, en el consumidor o por retención. Con los offsets y el lag se descarta que sea un atraso. Si el evento sigue en el tópico, haría un replay acotado con un grupo independiente, siempre que el consumidor sea idempotente. Si ya no está, lo reconstruiría desde la fuente de verdad y después corregiría la causa.

**Repregunta.** ¿Qué distingue una respuesta de nivel Senior de una de Technical Lead? La primera recupera los datos. La segunda agrega cómo se detectó, qué alerta faltaba y quién es responsable del reproceso.

## Ejercicios de consolidación

1. **Igualdad.** Escribir una prueba que falle al conciliar `new BigDecimal("80.0")` con `new BigDecimal("80.00")`, y corregirla sin cambiar la prueba. *Criterio:* la normalización ocurre en un solo lugar.
2. **Concurrencia.** Implementar el débito con `@Version` y un reintento limitado. Lanzar 50 débitos de 30 sobre un saldo de 100. *Criterio:* la suma de los débitos aprobados y el saldo final siempre da 100, y ninguna prueba depende de `Thread.sleep`.
3. **Transacciones.** Reproducir el caso E y lograr que la fila quede guardada de dos maneras distintas. *Criterio:* poder explicar el costo de cada una.
4. **N+1.** Agregar una colección de reembolsos a `Payment` y paginar el listado sin cargar la tabla completa. *Criterio:* una prueba limita la cantidad de sentencias.

## La serie

Este texto funciona como mapa. Cada tema admite un desarrollo propio, con el mismo caso de estudio:

- [Memoria y Garbage Collection en la JVM](/blog/jvm-memoria-garbage-collection-tuning/), el primer capítulo publicado.
- Java Memory Model y concurrencia entre instancias.
- Spring por dentro: contenedor, proxies y transacciones.
- Hibernate, N+1 y rendimiento en PostgreSQL.
- Recuperación de eventos en Kafka y consistencia distribuida.
- Arquitectura hexagonal, AWS y Kubernetes para equipos backend.
- Liderazgo técnico: cómo se desarrolla la capacidad de un equipo.

## Glosario

_Términos usados en el artículo_

| Término | Significado |
|---|---|
| Check-then-act | Decidir a partir de un valor que puede cambiar antes de actuar |
| Compare-and-set (CAS) | Escribir solo si el valor actual es el esperado, en una operación atómica |
| Consumer lag | Distancia entre el último registro de una partición y el último offset confirmado por el grupo |
| Happens-before | Relación del Java Memory Model que garantiza la visibilidad entre acciones de distintos hilos |
| Idempotencia | Propiedad por la que repetir una operación produce el mismo efecto que ejecutarla una vez |
| Lost update | Escritura que se pierde porque otra, basada en una lectura anterior, la sobrescribe |
| Persistence Context | Conjunto de entidades administradas por un `EntityManager`, con una instancia por identificador |
| Proxy | Objeto que se interpone entre quien llama y el bean para agregar comportamiento |
| Self-invocation | Llamada de un objeto a un método propio, que no pasa por el proxy |

## Referencias

- Oracle. [Java Language Specification 21, capítulo 17: Threads and Locks](https://docs.oracle.com/javase/specs/jls/se21/html/jls-17.html) y [capítulo 12: Execution](https://docs.oracle.com/javase/specs/jls/se21/html/jls-12.html).
- Oracle. API de Java 21: [BigDecimal](https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/math/BigDecimal.html), [Map](https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/Map.html) y [ConcurrentHashMap](https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/concurrent/ConcurrentHashMap.html).
- OpenJDK. [JEP 444: Virtual Threads](https://openjdk.org/jeps/444) y [JEP 491: Synchronize Virtual Threads without Pinning](https://openjdk.org/jeps/491).
- Spring Framework. [Dependency Injection](https://docs.spring.io/spring-framework/reference/core/beans/dependencies/factory-collaborators.html), [Using @Transactional](https://docs.spring.io/spring-framework/reference/data-access/transaction/declarative/annotations.html), [Rolling Back a Declarative Transaction](https://docs.spring.io/spring-framework/reference/data-access/transaction/declarative/rolling-back.html) y [Transaction Propagation](https://docs.spring.io/spring-framework/reference/data-access/transaction/declarative/tx-propagation.html).
- Spring Boot. [Versiones con soporte](https://spring.io/projects/spring-boot#support).
- Hibernate. [ORM 6.6 User Guide](https://docs.hibernate.org/orm/6.6/userguide/html_single/).
- PostgreSQL 16. [Transaction Isolation](https://www.postgresql.org/docs/16/transaction-iso.html) e [INSERT](https://www.postgresql.org/docs/16/sql-insert.html).
- Apache Kafka. [Design](https://kafka.apache.org/41/design/design/) y [Basic Kafka Operations](https://kafka.apache.org/41/operations/basic-kafka-operations/).
- AWS Builders' Library. [Making retries safe with idempotent APIs](https://aws.amazon.com/builders-library/making-retries-safe-with-idempotent-APIs/) y [Timeouts, retries, and backoff with jitter](https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/).
- Cockburn, A. [Hexagonal Architecture](https://alistair.cockburn.us/hexagonal-architecture).
- Richardson, C. [Pattern: Transactional outbox](https://microservices.io/patterns/data/transactional-outbox.html). microservices.io.
- Google. [Postmortem Culture: Learning from Failure](https://sre.google/sre-book/postmortem-culture/). Site Reliability Engineering.

---

**En síntesis: las abstracciones de Java y Spring Boot ahorran trabajo mientras se conocen sus límites. Saber qué mantiene vivo a un objeto, qué intercepta un proxy, qué garantiza un nivel de aislamiento y qué conserva Kafka permite pasar del síntoma a la causa con evidencia. El aporte del liderazgo técnico es que ese razonamiento quede en las pruebas, los contratos y las conversaciones del equipo.**
