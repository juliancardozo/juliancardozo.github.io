# 8 repositorios para construir agentes con Claude y MCP: lo que la lista no dice

_2026-12-27 · 9 min de lectura_

En LinkedIn circula una lista de 8 repositorios de GitHub que «todo desarrollador de inteligencia artificial debería explorar en 2027»: los dos Claude Agent SDK, los cursos y los cookbooks de Anthropic, los SDK de Model Context Protocol (MCP) para Python y TypeScript, los servidores MCP y Claude Code. La selección es buena. Pero una lista de nombres no dice en qué estado está cada proyecto, y eso importa antes de apostar un equipo a él. Revisé los ocho el 27 de diciembre de 2026 en GitHub, npm y PyPI. Tres datos cambian cómo conviene usarlos. El repositorio de cursos está archivado. Los SDK de MCP pasaron a la versión 2 en julio de 2026, así que muchos tutoriales quedaron desactualizados. Y los servidores MCP oficiales son, según su propio README, implementaciones de referencia que no están listas para producción.

## El mapa: qué es cada repositorio y en qué estado está

Cinco repositorios son de Anthropic (`github.com/anthropics`) y tres del proyecto MCP (`github.com/modelcontextprotocol`). La tabla resume lo que publica cada uno. Las versiones cambian casi a diario, así que valen como foto del 27 de diciembre de 2026, no como recomendación de qué instalar.

_Los 8 repositorios de la lista, al 27 de diciembre de 2026_

| Repositorio | Qué es | Estado |
|---|---|---|
| **1.** `claude-agent-sdk-python` | Agent SDK para Python | Versión 0.2.205 en PyPI, marcada como *Alpha*. Python 3.10 o superior. Licencia MIT |
| **2.** `claude-agent-sdk-typescript` | Agent SDK para TypeScript | Versión 0.3.358 en npm. Node.js 18.14 o superior. La licencia remite a su README, no es MIT |
| **3.** `courses` | Cursos en notebooks | **Archivado**, de solo lectura. Último cambio: 28 de agosto de 2026 |
| **4.** `claude-cookbooks` | Recetas con código: herramientas, agentes y evals | Activo. Licencia MIT. También publicado en platform.claude.com/cookbook |
| **5.** `python-sdk` | SDK oficial de MCP para Python | Versión 2.4.1. Python 3.11 o superior. Licencia MIT |
| **6.** `typescript-sdk` | SDK oficial de MCP para TypeScript | Versión 2 en paquetes nuevos (2.6.0). La versión 1 queda en mantenimiento |
| **7.** `servers` | Servidores MCP de referencia | Activo. Ejemplos educativos, no listos para producción |
| **8.** `claude-code` | Claude Code, el agente de código | Versión 2.1.358 en npm. La licencia remite a su README; GitHub no detecta una licencia abierta |

Se agrupan en tres capas. Los repositorios 1, 2 y 8 son para **ejecutar agentes**. Los 5, 6 y 7 son para **conectar agentes con sistemas**. Y los 3 y 4 son para **aprender**. Cada capa tiene su propia advertencia.

## Claude Agent SDK: Claude Code como biblioteca

Según su documentación, el Agent SDK ofrece las mismas herramientas, el mismo ciclo de agente y la misma gestión de contexto que usa Claude Code, programables desde Python o TypeScript. Antes se llamaba Claude Code SDK. La guía de migración explica que se renombró para reflejar que sirve para agentes que no programan. Los paquetes cambiaron de nombre: `claude-code-sdk` pasó a `claude-agent-sdk` en Python, y en TypeScript el paquete es `@anthropic-ai/claude-agent-sdk`.

Lo que trae incluido es lo que lo distingue de llamar a la API directamente: herramientas para leer, escribir y editar archivos y ejecutar comandos, hooks en el ciclo de vida del agente, subagentes, permisos, sesiones que se retoman, conexión con servidores MCP y carga de skills desde la carpeta `.claude/` del proyecto. El paquete de Python incluye la CLI de Claude Code, así que no hace falta instalarla aparte.

_Un agente con herramientas aprobadas de antemano (adaptado del README del SDK de Python)_

```python
import anyio
from claude_agent_sdk import query, ClaudeAgentOptions

options = ClaudeAgentOptions(
    allowed_tools=["Read", "Write", "Bash"],  # se aprueban sin preguntar
    permission_mode="acceptEdits",           # acepta ediciones de archivos
)

async def main():
    async for message in query(prompt="Create a hello.py file", options=options):
        print(message)

anyio.run(main)
```

La documentación compara cuatro opciones, y elegir bien entre ellas evita mucho trabajo:

_Cuándo usar cada herramienta, según la documentación del Agent SDK_

| Necesidad | Herramienta | Quién ejecuta el agente |
|---|---|---|
| Trabajo interactivo desde la terminal | Claude Code (CLI) | La persona, en su máquina |
| Integrar el agente de Claude Code en una aplicación propia | Agent SDK | Un proceso que opera el equipo |
| Llamar a la API y escribir el ciclo de herramientas propio | Client SDK | El código del equipo |
| Que Anthropic aloje el agente y su sandbox | Managed Agents | Anthropic, o un sandbox propio |

> **Dos cosas a revisar antes de adoptarlo:** El SDK de Python está marcado como *Alpha* y ambos siguen en versiones 0.x, con publicaciones casi diarias: conviene fijar la versión y actualizar a propósito. Y la documentación aclara que, salvo aprobación previa, Anthropic no permite que productos de terceros construidos sobre el SDK ofrezcan inicio de sesión con claude.ai ni sus límites de uso: se autentican con una clave de API.

## Los SDK de MCP: la versión 2 cambia los tutoriales

MCP es un protocolo abierto para que las aplicaciones de IA se conecten con herramientas y datos externos. Los dos SDK oficiales permiten construir **servidores**, que exponen herramientas, recursos y prompts, y **clientes**, que se conectan a cualquier servidor.

El cambio importante es reciente. A fines de julio de 2026 se publicó la versión 2 de ambos SDK, que implementa la especificación del protocolo del 28 de julio de 2026. En Python el paquete sigue siendo `mcp`, ahora en la versión 2.4.1. En TypeScript, el paquete único `@modelcontextprotocol/sdk` se dividió en `@modelcontextprotocol/server` y `@modelcontextprotocol/client`.

Según el README de la versión 1 de TypeScript, esa línea no va a soportar la especificación nueva y recibe correcciones y parches de seguridad durante al menos seis meses desde el lanzamiento de la versión 2, el 27 de julio de 2026. Hago la cuenta: ese plazo mínimo vence a fines de enero de 2027. Un equipo que empiece en 2027 con un tutorial escrito para la versión 1 va a construir sobre una línea en mantenimiento.

_Un servidor MCP con una herramienta, en la versión 2 del SDK de Python (del README oficial)_

```python
from mcp.server import MCPServer

mcp = MCPServer("Demo")


@mcp.tool()
def add(a: int, b: int) -> int:
    """Add two numbers."""
    return a + b
```

**Para aplicar:** antes de seguir un tutorial de MCP, comprobar para qué versión del SDK está escrito. Si el proyecto ya usa la versión 1, ambos SDK tienen guías de migración.

## Servidores MCP: referencia, no producción

El repositorio `modelcontextprotocol/servers` es de los más populares de la lista, pero no es un catálogo. Su README lo dice con una advertencia explícita: son **implementaciones de referencia** para mostrar funciones de MCP y el uso de los SDK, pensadas como ejemplos educativos y no como soluciones listas para producción. Cada equipo debe evaluar sus requisitos de seguridad según su propio modelo de amenazas.

El mismo README aclara que el repositorio aloja solo unos pocos servidores mantenidos por el grupo que dirige el protocolo. Para buscar servidores publicados está el MCP Registry (registry.modelcontextprotocol.io). Estar en ese registro no equivale a una auditoría de seguridad: es un índice.

Un servidor MCP le da al agente acceso real a archivos, bases de datos o APIs, y por eso es superficie de ataque. Como desarrollo en [ingeniería de agentes en la empresa](/blog/ingenieria-agentes-ia-empresa-arquitectura-controles/), los controles van en el servidor y no en el prompt: permisos mínimos, credenciales fuera del alcance del modelo y registro de cada llamada. El servidor de sistema de archivos de referencia muestra el criterio, con una opción para marcar directorios como de solo lectura.

## Para aprender: cursos archivados y cookbooks activos

El repositorio `anthropics/courses` figura en GitHub como **archivado**: se puede leer, pero no recibe cambios. Su último cambio es del 28 de agosto de 2026. Los conceptos de ingeniería de prompts siguen siendo útiles, pero los ejemplos de código pueden referirse a modelos o APIs que ya cambiaron. Conviene leerlo como fundamento, no como referencia actual.

Los cookbooks, en cambio, están activos y son la puerta de entrada más práctica. Además del repositorio, se navegan en platform.claude.com/cookbook, con alrededor de un centenar de recetas al 27 de diciembre de 2026. Las recientes cubren temas que un equipo necesita al pasar a producción: búsqueda de herramientas para escalar a miles de ellas, compactación de contexto en tareas largas, revisión de sesiones de agentes, trazas con OpenTelemetry y medición de latencia contra una evaluación real.

## Claude Code: el producto, no una biblioteca

Claude Code es el agente de código que trabaja desde la terminal, el editor, la app de escritorio o la web. Es el repositorio con más estrellas de la lista. Conviene saber dos cosas. El paquete de npm remite la licencia a su README, y GitHub no detecta una licencia de código abierto en el repositorio: no es un proyecto open source en el sentido habitual. Y es la base del Agent SDK: lo que se configura en Claude Code, como skills, hooks y servidores MCP, se puede reutilizar en un agente propio.

Para equipos que ya lo usan, la lectura que sigue es cómo contenerlo. La resumo en la [guía de los 20 artículos de ingeniería de Anthropic](/blog/anthropic-engineering-agentes-guia-lectura-20-articulos/), en la sección de seguridad.

## Por dónde empezar según el objetivo

La lista presenta los ocho como igual de necesarios. En la práctica, el orden depende de qué quiere lograr el equipo. Esta es mi propuesta:

_Rutas de entrada (propuesta propia)_

| Objetivo | Empezar por | Después |
|---|---|---|
| Usar agentes en el trabajo diario de desarrollo | Claude Code (8) | Cookbooks (4) para patrones |
| Darle a un agente acceso a un sistema interno | SDK de MCP en el lenguaje del equipo (5 o 6) | Servidores de referencia (7) como ejemplo, no como dependencia |
| Construir un producto con un agente embebido | Agent SDK (1 o 2) | SDK de MCP para las herramientas propias |
| Formar a un equipo que empieza | Cookbooks (4) | Cursos (3) para fundamentos de prompts |

## Lo que miraría como Engineering Manager

Explorar un repositorio es gratis. Adoptarlo tiene costos que conviene poner por escrito antes de que lleguen.

1. **Madurez de cada dependencia.** Versiones 0.x y marcas como *Alpha* implican cambios incompatibles. Fijar versiones y asignar a alguien la revisión de los changelogs.
2. **Licencias.** La lista mezcla proyectos MIT con paquetes cuya licencia remite a términos propios de Anthropic. Revisarlas con quien corresponda antes de distribuir algo construido encima.
3. **Seguridad de los servidores MCP.** Tratar cada servidor como una integración con acceso a datos: dueño, permisos mínimos, revisión de código y registro de llamadas.
4. **Costo de uso.** Un agente con herramientas consume muchos más tokens que una conversación. Medir el costo por tarea desde el primer prototipo.
5. **Una plataforma común.** Si varios equipos van a construir agentes, conviene resolver una vez los permisos, las credenciales y la observabilidad. Lo detallo en las [7 capas de una plataforma para agentes de IA](/blog/plataforma-para-agentes-de-ia-7-capas/).

## Conclusión

Los ocho repositorios de la lista son un buen punto de partida para construir agentes con Claude y MCP en 2027. Pero no están en el mismo estado. Los SDK de MCP acaban de cambiar de versión mayor, el Agent SDK todavía está en 0.x, los cursos están archivados y los servidores oficiales son ejemplos. Revisar esos datos lleva media hora y evita construir sobre un tutorial desactualizado o una dependencia que no estaba pensada para producción.

## Referencias

- Anthropic. [Agent SDK overview](https://code.claude.com/docs/en/agent-sdk/overview) y [Migrate to Claude Agent SDK](https://code.claude.com/docs/en/agent-sdk/migration-guide). Consultados el 27 de diciembre de 2026.
- Anthropic. [claude-agent-sdk-python](https://github.com/anthropics/claude-agent-sdk-python), README y paquete [claude-agent-sdk en PyPI](https://pypi.org/project/claude-agent-sdk/), versión 0.2.205.
- Anthropic. [claude-agent-sdk-typescript](https://github.com/anthropics/claude-agent-sdk-typescript) y paquete [@anthropic-ai/claude-agent-sdk en npm](https://www.npmjs.com/package/@anthropic-ai/claude-agent-sdk), versión 0.3.358.
- Anthropic. [courses](https://github.com/anthropics/courses), repositorio archivado.
- Anthropic. [claude-cookbooks](https://github.com/anthropics/claude-cookbooks) y [Claude Cookbook](https://platform.claude.com/cookbook).
- Model Context Protocol. [python-sdk](https://github.com/modelcontextprotocol/python-sdk), README y paquete [mcp en PyPI](https://pypi.org/project/mcp/), versión 2.4.1.
- Model Context Protocol. [typescript-sdk](https://github.com/modelcontextprotocol/typescript-sdk), README de la versión 1 en [@modelcontextprotocol/sdk](https://www.npmjs.com/package/@modelcontextprotocol/sdk) y de la versión 2 en [@modelcontextprotocol/server](https://www.npmjs.com/package/@modelcontextprotocol/server).
- Model Context Protocol. [servers](https://github.com/modelcontextprotocol/servers), README, y [MCP Registry](https://registry.modelcontextprotocol.io/).
- Anthropic. [claude-code](https://github.com/anthropics/claude-code), [documentación de Claude Code](https://code.claude.com/docs/en/overview) y paquete [@anthropic-ai/claude-code en npm](https://www.npmjs.com/package/@anthropic-ai/claude-code), versión 2.1.358.

---

**En síntesis: los 8 repositorios que circulan en LinkedIn cubren tres capas, ejecutar agentes (Agent SDK y Claude Code), conectarlos con sistemas (SDK y servidores MCP) y aprender (cookbooks y cursos). Antes de adoptarlos conviene saber su estado: los SDK de MCP pasaron a la versión 2 en julio de 2026, el Agent SDK sigue en 0.x, el repositorio de cursos está archivado y los servidores oficiales son ejemplos de referencia, no productos para producción.**
