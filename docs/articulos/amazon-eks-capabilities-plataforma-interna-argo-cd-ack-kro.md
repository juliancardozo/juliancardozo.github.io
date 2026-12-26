# Amazon EKS Capabilities: ¿conviene delegar la operación de nuestra plataforma interna a AWS?

_2026-12-26 · 16 min de lectura_

Un equipo de plataforma puede pasar buena parte de su tiempo actualizando Argo CD, ajustando réplicas de controladores y revisando por qué uno dejó de reconciliar, sin que los desarrolladores perciban ninguna mejora. El 30 de noviembre de 2025, AWS anunció la disponibilidad general de EKS Capabilities: versiones de Argo CD, AWS Controllers for Kubernetes (ACK) y kro que AWS opera fuera de los nodos del clúster. Un año después, la pregunta ya no es qué son, sino cuándo conviene usarlas. Este artículo parte de una tesis: la madurez de una plataforma no se mide por cuántas herramientas administra el equipo, sino por la autonomía, la seguridad y el valor económico que entrega a los desarrolladores. Desde ahí analizo las tres capacidades, propongo una arquitectura para una fintech ficticia, comparo alternativas, construyo un modelo de costos con precios oficiales y diseño un piloto de 30 días. Todo lo que se atribuye a AWS viene de su documentación, consultada el 26 de diciembre de 2026. Los supuestos, el caso fintech y las recomendaciones son propios y se señalan como tales.

## El problema de construir una plataforma interna

Una plataforma interna empieza con buenas intenciones y un par de herramientas. Con el tiempo suma un controlador de GitOps, otro para recursos de la nube, plantillas, políticas, un portal y paneles de observabilidad. Cada pieza tiene su ciclo de versiones, sus CVE, sus requisitos de alta disponibilidad y una o dos personas que saben repararla. La plataforma termina siendo un producto que hay que operar antes de poder mejorarlo.

Ese costo se ve en cuatro síntomas. La **sobrecarga operativa**: actualizaciones, parches y guardias para componentes que no diferencian al negocio. La **fragmentación**: cada equipo combina las herramientas de otra forma y no hay un camino común. La **dependencia de especialistas**: si la persona que conoce el controlador de ACK se va de vacaciones, nadie toca la configuración. Y la **carga cognitiva**: el desarrollador que solo quería una cola y un despliegue tiene que entender CRD, roles IAM y sincronización.

EKS Capabilities cambia dónde corren esos controladores. Según la documentación, se ejecutan en infraestructura de AWS separada del clúster, y AWS se ocupa del escalado, los parches y las actualizaciones. No consumen CPU ni memoria de los nodos y AWS instala y mantiene sus CRD. Los recursos siguen viviendo en la API de Kubernetes del clúster, de modo que se usan con `kubectl`, con Git y con las mismas herramientas de siempre.

Hay datos operativos que conviene tener presentes desde el inicio. Cada capacidad es un recurso de AWS independiente, y se puede crear solo una de cada tipo por clúster. Funcionan con todas las versiones de Kubernetes que EKS soporta, en soporte estándar o extendido, y están disponibles en todas las regiones comerciales donde existe EKS, salvo GovCloud (US) y China. Desde el lanzamiento, AWS agregó la entrega de logs de los controladores mediante CloudWatch Vended Logs (junio de 2026), la configuración personalizada de Argo CD con health checks propios (agosto de 2026) y Argo CD Notifications (noviembre de 2026).

## Las tres capacidades

Las tres están pensadas para usarse juntas, pero son independientes. Se puede habilitar una sola, dos o las tres.

### Argo CD: GitOps sin operar Argo CD

Argo CD toma un repositorio Git, un registro Helm u OCI como fuente de verdad y reconcilia de forma continua el clúster con ese estado. Si alguien cambia un recurso a mano, lo detecta y lo corrige. Con la capacidad gestionada, una sola instancia despliega en varios clústeres, incluso privados o de otras cuentas, sin VPC peering: el acceso se concede con EKS Access Entries. Las diferencias con la versión upstream importan. Requiere AWS Identity Center para autenticarse, ofrece solo tres roles (admin, editor y viewer) y solo despliega en clústeres EKS. No admite Config Management Plugins, extensiones de UI ni otros proveedores de SSO, y el timeout de sincronización está fijo en 120 segundos.

### ACK: recursos de AWS como recursos de Kubernetes

ACK traduce custom resources de Kubernetes en llamadas a las APIs de AWS. Un manifiesto `Queue` crea una cola SQS y ACK la mantiene alineada con lo declarado. La capacidad gestionada incluye todos los controladores que están disponibles de forma general upstream, pero no los que están en preview. Usa un rol IAM propio, el capability role, en lugar de IRSA, y agrega session tags a cada llamada para auditar por namespace. Dos detalles tienen consecuencias. La corrección de cambios hechos fuera de Kubernetes puede demorar hasta 10 horas, que es el período de resincronización. Y por defecto, borrar el recurso de Kubernetes borra el recurso en AWS.

### kro: APIs propias para los Golden Paths

kro permite definir nuevas APIs de Kubernetes con un recurso llamado `ResourceGraphDefinition` (RGD). Una RGD compone recursos nativos y de ACK, ordena sus dependencias y pasa valores de uno a otro con expresiones CEL. Es la pieza que convierte un conjunto de buenas prácticas en un Golden Path: el desarrollador declara un `JavaService` y la plataforma decide cómo se traduce en Deployment, Service y cola. La capacidad usa los mismos controladores upstream y es compatible con ellos, y puede funcionar sin permisos IAM.

_Qué resuelve cada capacidad y cuándo se puede prescindir de ella (análisis propio)_

| Capacidad | Problema que resuelve | Se puede omitir si… |
|---|---|---|
| Argo CD | Llevar lo que está en Git al clúster y mantenerlo así | Ya hay un GitOps maduro con plugins o SSO que la capacidad no admite |
| ACK | Pedir recursos de AWS con la misma API que la aplicación | Toda la infraestructura vive en Terraform y no se quiere autoservicio desde el clúster |
| kro | Ofrecer una API simple que encapsula los estándares | Los equipos ya consumen plantillas Helm estables y no hace falta componer recursos de AWS |

## Arquitectura de referencia para una fintech

El caso es hipotético. Una fintech tiene 10 equipos, 3 clústeres (desarrollo, staging y producción) y 50 microservicios, casi todos en Java con Spring Boot. Un equipo quiere publicar `conciliacion-api`, que necesita un Deployment, un Service, una cola SQS con su cola de mensajes fallidos y la configuración de observabilidad estándar. La plataforma ofrece todo eso como un único recurso.

_Del Git y el portal a los recursos de AWS (caso hipotético)_

```mermaid
flowchart LR
  DEV["Desarrollador"] --> PORTAL["Portal o IDP<br/>(Backstage)"]
  PORTAL -->|pull request| GIT["Repositorio Git<br/>JavaService"]
  subgraph AWS_PLANE["Operado por AWS"]
    ARGO["Argo CD"]
    KRO["kro"]
    ACK["ACK"]
  end
  subgraph CLUSTER["Clúster de aplicaciones"]
    INST["JavaService<br/>conciliacion-api"]
    DEP["Deployment y Service"]
    OBS["Configuración<br/>de observabilidad"]
    Q["Queue y Queue DLQ<br/>(recursos ACK)"]
  end
  subgraph CUENTA["Cuenta de la app"]
    SQS["Amazon SQS<br/>cola y DLQ"]
  end
  GIT --> ARGO
  ARGO -->|sincroniza| INST
  KRO -->|expande| INST
  INST --> DEP
  INST --> OBS
  INST --> Q
  ACK -->|reconcilia| Q
  Q -.->|API de AWS| SQS
```

La RGD siguiente es una versión reducida de lo que publicaría el equipo de plataforma. Los campos de los recursos de ACK deben verificarse contra la referencia de la API del controlador de SQS antes de usarla.

_platform/rgd/java-service.yaml: el Golden Path como API (ejemplo ilustrativo)_

```yaml
apiVersion: kro.run/v1alpha1
kind: ResourceGraphDefinition
metadata:
  name: java-service
spec:
  schema:
    apiVersion: v1alpha1
    kind: JavaService
    spec:
      name: string
      team: string
      image: string
      replicas: integer | default=2
    status:
      queueUrl: ${queue.status.queueURL}
  resources:
    - id: dlq
      template:
        apiVersion: sqs.services.k8s.aws/v1alpha1
        kind: Queue
        metadata:
          name: ${schema.spec.name}-dlq
        spec:
          queueName: ${schema.spec.name}-dlq
    - id: queue
      template:
        apiVersion: sqs.services.k8s.aws/v1alpha1
        kind: Queue
        metadata:
          name: ${schema.spec.name}
        spec:
          queueName: ${schema.spec.name}
          redrivePolicy: '{"deadLetterTargetArn":"${dlq.status.ackResourceMetadata.arn}","maxReceiveCount":"5"}'
    - id: deployment
      template:
        apiVersion: apps/v1
        kind: Deployment
        metadata:
          name: ${schema.spec.name}
          labels: { app: ${schema.spec.name}, team: ${schema.spec.team} }
        spec:
          replicas: ${schema.spec.replicas}
          selector: { matchLabels: { app: ${schema.spec.name} } }
          template:
            metadata:
              labels: { app: ${schema.spec.name}, team: ${schema.spec.team} }
            spec:
              containers:
                - name: app
                  image: ${schema.spec.image}
                  env:
                    - { name: QUEUE_URL, value: ${queue.status.queueURL} }
                    - { name: OTEL_SERVICE_NAME, value: ${schema.spec.name} }
                    - { name: OTEL_EXPORTER_OTLP_ENDPOINT, value: "http://otel-collector.observability:4317" }
                  readinessProbe:
                    httpGet: { path: /actuator/health/readiness, port: 8080 }
    - id: service
      template:
        apiVersion: v1
        kind: Service
        metadata:
          name: ${schema.spec.name}
        spec:
          selector: { app: ${schema.spec.name} }
          ports: [{ port: 80, targetPort: 8080 }]
```

_apps/conciliacion-api/prod.yaml: lo único que escribe el equipo_

```yaml
apiVersion: kro.run/v1alpha1
kind: JavaService
metadata:
  name: conciliacion-api
  namespace: team-conciliacion
spec:
  name: conciliacion-api
  team: conciliacion
  image: 111122223333.dkr.ecr.us-east-1.amazonaws.com/conciliacion-api:1.8.2
  replicas: 3
```

El rol IAM de la aplicación y su asociación con la ServiceAccount, por ejemplo con EKS Pod Identity, se pueden sumar a la misma RGD. Quedan fuera del ejemplo para no alargarlo.

### Dónde entra Backstage

EKS Capabilities no es una Internal Developer Platform. No tiene catálogo de servicios, documentación, scorecards ni flujos de alta. Es el motor que ejecuta lo que el portal pide. El patrón que propongo es que Backstage, o el IDP que ya exista, genere el pull request con el `JavaService` y muestre el estado que Argo CD y kro reportan. Así la interfaz puede cambiar sin tocar el motor, y el motor puede cambiar sin rehacer la experiencia. En [Internal Developer Platform AI-native](/blog/internal-developer-platform-ai-native-agentes/) analizo qué capas suma un IDP completo.

## La decisión arquitectónica

La decisión no es adoptar o rechazar, sino qué operar y qué delegar. Hay tres alternativas razonables.

_Tres alternativas para operar los controladores de la plataforma (análisis propio sobre la documentación de AWS)_

| Criterio | Autogestionado | EKS Capabilities | Híbrido |
|---|---|---|---|
| Operación de controladores | Del equipo: versiones, HA, parches | De AWS | AWS para lo estándar, el equipo para lo especial |
| Personalización | Total: plugins, imágenes propias, cualquier SSO | Acotada: sin CMP ni extensiones de UI, solo Identity Center | Total donde hace falta |
| Capacidad de los nodos | Los controladores consumen CPU, memoria e IP | No consume nodos | Intermedio |
| Costo directo de AWS | Solo cómputo | Cargo por hora y por recurso gestionado | Mixto |
| Dependencia del proveedor | Baja | Media: los manifiestos son upstream; Identity Center, roles y etiquetas no | Media |
| Riesgo principal | Deuda de actualizaciones | Funciones que no están disponibles | Dos controladores sobre el mismo recurso |

### Terraform frente a ACK

No compiten en todo. Terraform guarda su estado en un archivo y aplica cambios cuando alguien corre `plan` y `apply`: reconcilia por evento. ACK guarda el estado deseado en la API de Kubernetes y reconcilia de forma continua. Terraform es mejor para la base de la cuenta y el clúster (VPC, el propio EKS, Identity Center, el capability role), que cambia poco y necesita revisión cuidadosa. ACK es mejor para recursos con el ciclo de vida de la aplicación, como colas, buckets y tópicos, que conviene ofrecer como autoservicio. ACK puede adoptar recursos existentes con la anotación `adopt-or-create` y también ofrece recursos de solo lectura, lo que permite migrar de a uno.

> **Un recurso, un dueño:** Si Terraform y ACK administran la misma cola, cada uno revierte los cambios del otro. Lo mismo pasa si un controlador de ACK autogestionado y la capacidad corren a la vez sobre el mismo servicio. AWS recomienda listar en `disabledServices` lo que todavía se autogestiona y migrar servicio por servicio, apagando primero el controlador propio. Propongo además etiquetar cada recurso con su herramienta dueña y verificarlo en el pipeline.

**Permisos y aislamiento.** IAM define qué puede hacer la capacidad en AWS y el RBAC de Kubernetes define quién puede crear cada recurso. En producción, AWS recomienda usar `IAMRoleSelector` para que cada namespace use un rol distinto y un equipo no pueda usar los permisos de otro. En Argo CD, los AppProjects con `sourceNamespaces` cumplen esa función. **Auditoría.** Git registra quién pidió el cambio y CloudTrail registra las llamadas de ACK, con session tags que identifican namespace y capacidad. **Dependencia.** Los manifiestos de Argo CD, ACK y kro son upstream y se pueden llevar a una instalación propia. Lo que no se lleva es la integración con Identity Center, el capability role y las etiquetas `eks:`.

> **Revertir Git no recupera datos:** GitOps restaura el estado declarado, no el contenido. Si un pull request borra la cola de un servicio, ACK borra la cola en AWS con sus mensajes, porque esa es la política por defecto. Revertir el commit crea una cola nueva y vacía. Lo mismo ocurre con una instancia de kro: al borrarla se borran sus recursos hijos. Para lo que guarda datos hacen falta la anotación `deletion-policy: retain`, protección contra borrado, copias de seguridad y una revisión explícita de los pull requests que eliminan recursos.

## FinOps: el costo real de la plataforma

Los cargos de EKS Capabilities tienen dos componentes que se facturan por hora: una tarifa base por capacidad habilitada y un cargo por cada recurso que gestiona. Son adicionales al costo del clúster, del cómputo y de los servicios que se aprovisionan. Si ACK crea una cola SQS, el cargo de ACK es por gestionarla; la cola se paga aparte, con el precio de SQS. El modelo siguiente usa los precios del ejemplo oficial para US East (N. Virginia), consultados el 26 de diciembre de 2026, y un mes de 730 horas.

_Supuestos del modelo (fintech ficticia; todos reemplazables)_

| Supuesto | Valor | Origen |
|---|---|---|
| Clústeres con las tres capacidades | 3 (desarrollo, staging, producción) | Caso hipotético |
| Aplicaciones de Argo CD | 180: 50 servicios × 3 entornos + 10 de plataforma por clúster | AWS cuenta cada aplicación por clúster de destino |
| Recursos ACK | 480: 3 por servicio y entorno (cola, DLQ, rol) + 30 compartidos | Caso hipotético |
| Instancias kro | 150: un `JavaService` por servicio y entorno | Caso hipotético |
| Precio de referencia de EC2 | USD 0,172 por hora (m5a.xlarge, 4 vCPU, 16 GiB) | Ejemplo 4 de la página de precios de EKS, en US West (Oregon) |
| Consumo de los controladores autogestionados | 2 vCPU y 8 GiB por clúster en alta disponibilidad, media m5a.xlarge | Supuesto a medir en el piloto |
| Costo cargado de una hora de ingeniería | USD 50 | Supuesto; reemplazar por el propio |

_Costo mensual de EKS Capabilities (US East, N. Virginia, 730 horas)_

| Componente | Cálculo | USD por mes |
|---|---|---|
| Argo CD, tarifa base | 3 × 0,03 × 730 | 65,70 |
| Argo CD, aplicaciones | 180 × 0,0015 × 730 | 197,10 |
| ACK, tarifa base | 3 × 0,005 × 730 | 10,95 |
| ACK, recursos | 480 × 0,00005 × 730 | 17,52 |
| kro, tarifa base | 3 × 0,005 × 730 | 10,95 |
| kro, instancias | 150 × 0,00005 × 730 | 5,48 |
| **Total** |  | **307,70** |

El resultado equivale a unos **USD 6,15 por microservicio y por mes**, con sus tres entornos. El 64% corresponde a las aplicaciones de Argo CD, de modo que la variable que más pesa es cuántas aplicaciones genera cada servicio, no cuántos recursos de AWS crea.

### Comparación con la alternativa autogestionada

Con los supuestos anteriores, los controladores propios ocupan media instancia por clúster: 3 × 0,5 × 0,172 × 730 = USD 188,34 por mes. La diferencia de caja es USD 119,36 por mes a favor de la opción autogestionada. Esa diferencia se compensa si la capacidad gestionada libera 2,4 horas de operación al mes, con una hora a USD 50. Si los controladores propios aprovechan capacidad ociosa que de todos modos se paga, no hay ahorro de nodos y el punto de equilibrio sube a 6,2 horas por mes.

_Análisis de sensibilidad (mismo modelo, una variable por fila)_

| Escenario | USD por mes | Comentario |
|---|---|---|
| Base | 307,70 | 50 servicios, 3 clústeres |
| Una sola instancia de Argo CD (hub) | 263,90 | Baja la tarifa base; las aplicaciones se cuentan igual por destino |
| 100 servicios | 493,85 | Crece casi lineal por las aplicaciones de Argo CD |
| 100 entornos efímeros de revisión | 417,19 | Cada ApplicationSet generado cuenta como aplicación |
| 6 recursos ACK por servicio | 324,12 | Los recursos de ACK pesan poco en el total |
| Hora de ingeniería a USD 30 u 80 | 307,70 | El equilibrio pasa a 4,0 o 1,5 horas por mes |

> **Tiempo liberado no es ahorro de caja:** Las horas que deja de consumir la operación solo se convierten en dinero si se reasignan a trabajo con valor medible o evitan una contratación. Y la media instancia por clúster solo se ahorra si el autoescalado de nodos realmente consolida esa capacidad, como explica el análisis del [costo de cómputo en EKS](/blog/eks-optimizacion-costos-computo-karpenter/). El modelo no demuestra un ahorro; muestra qué habría que observar para que exista.

Para seguir el costo en el tiempo, la documentación indica que los cargos de las capacidades se pueden ver por separado en Cost Explorer y en los Cost and Usage Reports, y que las capacidades se pueden etiquetar. Es el mismo principio que describe [FinOps Usage Optimization](/blog/finops-usage-optimization-optimizar-uso/): primero entender qué se consume y quién lo consume, y después discutir el precio.

## Platform Engineering como producto

Delegar la operación no resuelve la parte difícil, que es decidir qué ofrecer y cómo saber si sirve. Esa parte sigue siendo del equipo de plataforma, y conviene tratarla como un producto.

- **Ownership.** Cada RGD tiene un dueño, una versión y un canal de soporte. Los equipos de producto son dueños de sus instancias, no de la RGD.
- **Roadmap y feedback.** El backlog se alimenta de entrevistas, del registro de pedidos manuales y de las fricciones medidas. En [Developer Experience con IA](/blog/developer-experience-ia-friccion-plataforma/) describo cómo detectar esa fricción.
- **Catálogo y autoservicio.** Pocas APIs bien documentadas, como `JavaService` y `AsyncWorker`, en lugar de una plantilla por caso.
- **Seguridad por defecto.** Valores fijos en la RGD (cifrado, etiquetas, límites) y políticas de admisión que rechacen recursos de ACK creados fuera del Golden Path.
- **Costos por defecto.** Etiquetas de equipo y servicio obligatorias, retención de mensajes acotada y un presupuesto por equipo que se revisa todos los meses.

_Indicadores de la plataforma (propuesta propia)_

| Indicador | Cómo se mide | Señal de mejora |
|---|---|---|
| Tiempo para aprovisionar un servicio | Desde el pedido hasta el primer despliegue sano en desarrollo | De días a minutos |
| Adopción del Golden Path | Servicios creados con una RGD sobre el total de servicios nuevos | Crece sin obligar |
| Lead time de cambios | Del merge al despliegue en producción | Baja o se mantiene |
| Fallos de despliegue | Despliegues que requieren rollback o corrección | Baja |
| Horas operativas de plataforma | Horas registradas en actualizaciones, incidentes y soporte de controladores | Baja y se reasigna |
| Costo por workload | Costo asignado por etiquetas, incluidos los cargos de las capacidades | Visible y estable |

## Plan de adopción: un piloto de 30 días

El piloto busca evidencia para decidir, no una migración. Se hace en desarrollo y staging, con un servicio no crítico, sin tocar producción.

1. **Días 1 a 5, línea de base.** Medir horas de operación de los controladores actuales en los últimos tres meses, consumo de los nodos, tiempo para aprovisionar un servicio y costos. Sin línea de base, el piloto no puede compararse con nada.
2. **Días 6 a 10, selección y diseño.** Elegir un servicio sin datos críticos, con una cola y despliegue frecuente. Crear el capability role con mínimo privilegio, configurar Identity Center y escribir la RGD.
3. **Días 11 a 20, implementación.** Habilitar las capacidades en desarrollo y staging. Si ya hay controladores propios, usar `disabledServices` y migrar uno por vez. Desplegar el servicio desde el portal o desde un pull request.
4. **Días 21 a 25, pruebas de fallo.** Cambiar a mano la cola y medir cuánto tarda la corrección. Borrar y restaurar un recurso para confirmar la política de borrado. Intentar desde otro namespace un recurso sin permiso. Revisar logs en CloudWatch y eventos en CloudTrail.
5. **Días 26 a 30, evaluación.** Comparar contra la línea de base, revisar el costo en Cost Explorer y decidir con los criterios de la tabla siguiente.

_Criterios de decisión al cierre del piloto (propuesta propia)_

| Decisión | Cuándo |
|---|---|
| Adoptar | Ninguna función imprescindible falta, las pruebas de seguridad y de fallo pasan, y las horas liberadas superan el punto de equilibrio con margen |
| Modelo híbrido | Argo CD gestionado no cubre un requisito (un plugin, un SSO), pero ACK y kro sí aportan; o hay controladores en preview que se siguen necesitando |
| Descartar | Identity Center no es viable en la organización, la corrección de drift no cumple los requisitos o el costo no se compensa con horas reales |

_docs/adr/0042-eks-capabilities.md: ADR breve (borrador)_

```markdown
# ADR 0042: Uso de EKS Capabilities para GitOps y recursos de aplicación

Estado: propuesto (piloto de 30 días)

## Contexto
La operación de Argo CD y de los controladores de ACK consume horas del equipo
de plataforma y no diferencia al negocio. Los equipos piden colas y despliegues
con tickets manuales.

## Decisión
Pilotear las capacidades de Argo CD, ACK y kro en desarrollo y staging con un
servicio no crítico. Terraform sigue a cargo de la base: cuenta, red, clúster,
Identity Center y capability roles. ACK solo administra recursos con el ciclo
de vida de la aplicación. Cada recurso tiene una única herramienta dueña.

## Consecuencias
- Se paga un cargo por hora y por recurso gestionado (modelo: USD 307,70/mes).
- Se aceptan las limitaciones de Argo CD gestionado (sin CMP, solo Identity Center).
- Los recursos con datos usan deletion-policy retain y copias de seguridad.
- Se revisa la decisión con los indicadores del piloto al día 30.
```

## Lo que aprendí liderando un equipo de plataforma

En itti lidero un equipo de plataforma de 10 personas organizadas en tres equipos, y trabajamos todos los días con Cloud, Arquitectura, SRE y Seguridad. Entre enero y julio de 2026, un programa del que formamos parte contribuyó a reducir un 48% el gasto de AWS de producción. Fue un logro colectivo de varias áreas y de otra iniciativa: no tuvo relación con EKS Capabilities, y este artículo no describe una implementación propia en producción. Lo menciono por lo que enseñó sobre cómo decidir: los ahorros grandes aparecieron cuando cada costo tuvo un dueño y una métrica, no cuando se agregó una herramienta.

Con EKS Capabilities aplicaría el mismo criterio. Delegar la operación de Argo CD, ACK y kro puede ser una buena decisión, pero solo si el tiempo liberado se dedica a lo que los desarrolladores perciben: APIs más simples, menos esperas y menos incidentes. Si el equipo de plataforma usa ese tiempo para sumar herramientas, el problema vuelve con otro nombre.

## Conclusión

EKS Capabilities resuelve un problema concreto: operar controladores que casi todas las plataformas sobre EKS necesitan y que pocas veces diferencian al negocio. A cambio, impone límites claros, como Identity Center obligatorio para Argo CD, la falta de plugins y la ausencia de controladores en preview. También suma un costo que en el caso analizado ronda los USD 6 por microservicio y por mes. Para la mayoría de los equipos, la pregunta útil no es si AWS opera mejor Argo CD, sino si el equipo de plataforma prefiere dedicar esas horas a operarlo o a diseñar mejores Golden Paths. Un piloto de 30 días con línea de base alcanza para responderla con datos.

## Referencias

- AWS. [Announcing Amazon EKS Capabilities](https://aws.amazon.com/about-aws/whats-new/2025/11/amazon-eks-capabilities/). What’s New, 30 de noviembre de 2025.
- AWS. [EKS Capabilities](https://docs.aws.amazon.com/eks/latest/userguide/capabilities.html), [EKS Capabilities considerations](https://docs.aws.amazon.com/eks/latest/userguide/capabilities-considerations.html) y [Security considerations for EKS Capabilities](https://docs.aws.amazon.com/eks/latest/userguide/capabilities-security.html). Amazon EKS User Guide. Consultadas el 26 de diciembre de 2026.
- AWS. [Continuous Deployment with Argo CD](https://docs.aws.amazon.com/eks/latest/userguide/argocd.html) y [Comparing EKS Capability for Argo CD to self-managed Argo CD](https://docs.aws.amazon.com/eks/latest/userguide/argocd-comparison.html). Consultadas el 26 de diciembre de 2026.
- AWS. [Deploy AWS resources from Kubernetes with ACK](https://docs.aws.amazon.com/eks/latest/userguide/ack.html), [ACK considerations for EKS](https://docs.aws.amazon.com/eks/latest/userguide/ack-considerations.html) y [Comparing EKS Capability for ACK to self-managed ACK](https://docs.aws.amazon.com/eks/latest/userguide/ack-comparison.html). Consultadas el 26 de diciembre de 2026.
- AWS. [Resource Composition with kro](https://docs.aws.amazon.com/eks/latest/userguide/kro.html) y [Comparing EKS Capability for kro to self-managed kro](https://docs.aws.amazon.com/eks/latest/userguide/kro-comparison.html). Consultadas el 26 de diciembre de 2026.
- AWS. [Amazon EKS pricing](https://aws.amazon.com/eks/pricing/). Consultada el 26 de diciembre de 2026.
- AWS. What’s New: [CloudWatch Vended Logs para EKS Capabilities](https://aws.amazon.com/about-aws/whats-new/2026/06/amazon-eks-capabilities-logging/) (junio de 2026), [configuración personalizada de Argo CD](https://aws.amazon.com/about-aws/whats-new/2026/08/amazon-eks-argo-cd-configuration/) (agosto de 2026) y [Argo CD Notifications](https://aws.amazon.com/about-aws/whats-new/2026/11/amazon-eks-argo-cd-notifications/) (noviembre de 2026).

---

**En síntesis: EKS Capabilities traslada a AWS la operación de Argo CD, ACK y kro, a cambio de límites de personalización y de un cargo por hora y por recurso que, en una fintech de 50 servicios, ronda los USD 300 por mes. Conviene cuando las horas que libera superan ese costo y se reinvierten en Golden Paths. Para decidirlo alcanza un piloto de 30 días con línea de base, un único dueño por recurso y protección explícita para todo lo que guarda datos.**
