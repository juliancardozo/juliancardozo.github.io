# LinkedIn: Más allá de Spring Boot: los fundamentos de Java que sostienen las decisiones de un Technical Lead

Un método con `synchronized` y `@Transactional` parece doblemente protegido. En una prueba con 500 débitos de 1 sobre un saldo de 1.000, el resultado debía ser 500. Las tres ejecuciones terminaron en 509, 523 y 530.

La explicación está en el orden: el proxy de Spring confirma la transacción después de que el método termina, cuando el monitor ya se liberó. Entre ambos momentos, otro hilo puede leer el saldo anterior.

Es el tipo de detalle que se pierde de vista cuando la agenda se llena de coordinación y arquitectura, y que sigue haciendo falta para revisar código o acompañar un incidente.

Publiqué una guía sobre los mecanismos que hay detrás de Java y Spring Boot, con una plataforma de pagos ficticia como caso:

- Dos débitos simultáneos sobre el mismo saldo, y cinco estrategias comparadas.
- Por qué la idempotencia y el control de concurrencia resuelven problemas distintos.
- Seis variantes de @Transactional para anticipar si hay commit o rollback.
- Por qué EAGER no evita el problema N+1.
- Qué se puede recuperar desde Kafka y qué no.

El primer capítulo de la serie, sobre memoria y Garbage Collection en la JVM, también está disponible.

¿Qué mecanismo les resultó más difícil de explicar a su equipo?

#Java #SpringBoot #LiderazgoTécnico
