# LinkedIn: Amazon EKS Capabilities

## Metadatos SEO del artículo

- **Slug:** `amazon-eks-capabilities-plataforma-interna-argo-cd-ack-kro`
- **URL:** https://juliancardozo.github.io/blog/amazon-eks-capabilities-plataforma-interna-argo-cd-ack-kro/
- **Título:** Amazon EKS Capabilities: ¿conviene delegar la operación de nuestra plataforma interna a AWS?
- **Título SEO:** Amazon EKS Capabilities: Argo CD, ACK y kro gestionados por AWS para tu plataforma interna
- **Descripción SEO:** Cuándo conviene delegar en AWS la operación de Argo CD, ACK y kro: arquitectura de referencia fintech, comparación con controladores autogestionados, modelo de costos reproducible y piloto de 30 días.
- **Categoría:** Arquitectura y plataforma · **Pilar:** Platform Engineering y arquitectura
- **Tags:** AWS, Kubernetes, Platform Engineering, FinOps
- **Fecha:** 2026-12-26 · **Fuentes consultadas:** 26 de diciembre de 2026

## Post

¿Cuántas horas por mes dedica tu equipo de plataforma a mantener Argo CD funcionando?

Hace un año AWS lanzó EKS Capabilities: Argo CD, ACK y kro operados por AWS, fuera de los nodos del clúster. Escribí un análisis para decidir si conviene usarlas, con números y no con entusiasmo.

Algunas conclusiones:

→ No es un IDP. Es el motor que ejecuta lo que el portal pide. Backstage sigue teniendo su lugar.
→ En una fintech ficticia de 50 servicios y 3 clústeres, las tres capacidades cuestan unos USD 308 por mes. El 64% son aplicaciones de Argo CD, que se cobran por clúster de destino.
→ Contra controladores propios, el punto de equilibrio está en unas 2,4 horas de operación liberadas por mes. Pero tiempo liberado no es ahorro de caja si no se reinvierte.
→ Revertir Git no recupera datos. Si un pull request borra una cola, revertirlo crea una cola nueva y vacía.
→ Un recurso, un dueño. Terraform y ACK sobre la misma cola se pisan.

Incluyo una arquitectura de referencia, una comparación entre autogestionado, gestionado e híbrido, un piloto de 30 días con criterios para adoptar o descartar y un ADR.

La madurez de una plataforma no se mide por cuántas herramientas opera el equipo, sino por la autonomía que les da a los desarrolladores.

¿Ustedes operan sus controladores o ya los delegaron?

#PlatformEngineering #Kubernetes #AWS #FinOps
