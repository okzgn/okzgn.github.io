/* Spanish texts for the projects page (/es/projects/all-open-source-projects/).

   GitHub has the description of some projects in English. Each of them has its Spanish text here, by the
   name of its repository, next to the fingerprint of the description it translates. When a description
   changes on GitHub its fingerprint no longer matches, and the page shows the new description, in
   English, until its Spanish text and fingerprint are written here. "node tools/update-projects.js"
   lists the descriptions that have no Spanish text, each with its fingerprint.

   The page loads this file before the script of the list (projects/all-open-source-projects/main.js);
   Node.js loads it to write the copy of the list that the page ships. */

var OKZGN_PROJECT_DESCRIPTIONS = {
  'dx-server-js': ['1awnhav', 'Servidor de desarrollo y producción, y herramienta de compilación, ligero y de alto rendimiento para aplicaciones frontend modernas. Incluye mejoras de experiencia de desarrollo (Developer eXperience) como recarga en caliente, enrutamiento SPA integrado, generación automática de SSL autofirmado y un sistema único de Build Ingestion para supervisar los procesos de compilación directamente desde la consola o el navegador.'],
  'wal-ingestion-engine-go': ['1e8c2a4', 'Motor de ingesta de webhooks en Go, de alto rendimiento y resistente a caídas, basado en registro de escritura anticipada (WAL), puntos de control in situ y descarte controlado de carga.'],
  'estructura': ['1tnpju7', 'Framework de JS de despacho múltiple guiado por tipos en tiempo de ejecución: un framework de JavaScript ligero y sin dependencias que permite asignar funciones para que se asocien automáticamente a tipos de datos personalizados o extendidos, según uno o varios argumentos.'],
  'turbo-go': ['1hplqy6', 'Servidor web HTTP multiplataforma y de alto rendimiento, con una interfaz visual de gestión en tiempo real. Gestiona dominios ilimitados y subdominios comodín de varios niveles, certificados SSL, reescrituras de URI, preprocesamiento de solicitudes y límites detallados de tasa y tamaño de las solicitudes, además de alias, encabezados, tipos MIME e índices personalizados.'],
  'dx-save-js': ['11pmkn2', 'Motor de persistencia de datos agnóstico, asíncrono y reactivo para JavaScript y TypeScript. Diseñado para gestionar con fluidez el autoguardado, la interfaz optimista (optimistic UI), el debouncing y la recuperación de errores sin provocar bucles reactivos infinitos.'],
  'dx-data-js': ['1az01h6', 'Gestión reactiva del estado para JavaScript y TypeScript. Sin dependencias y solo ESM. DATAX: almacén basado en proxies con adaptadores de reactividad intercambiables (Vanilla, Angular, etc.) e interceptación profunda de objetos. DATA: interceptor ligero de propiedades con middleware get/set apilable.'],
  'dx-central-js': ['1d5bzra', 'Sistema robusto y sin dependencias para gestionar la configuración de las aplicaciones y el estado compartido. Impone una inmutabilidad estricta, de modo que los objetos de configuración son, en la práctica, de escritura única y lectura múltiple (Write Once Read Many).'],
  'dx-bind-js': ['els4oq', 'Utilidad ligera, sin dependencias e independiente de cualquier framework, diseñada para simplificar la inyección dinámica de dependencias y el enlace de propiedades.'],
  'dx-object-js': ['1wjwcb6', 'Proxy profundamente observable con autovivificación segura. El acceso a rutas inexistentes devuelve proxies «fantasma» (Ghost) que se materializan al asignarles un valor. Ofrece un seguimiento completo de mutaciones, eliminaciones y accesos a valores no definidos mediante callbacks configurables (onMutation, onUndefined, onError).'],
  'project-prompt-gen-node-js': ['ly9i6q', 'Herramienta de línea de comandos para Node.js, ligera y sin dependencias, diseñada para empaquetar una base de código completa (o módulos específicos) en un único prompt de contexto en Markdown, estructurado, para modelos de lenguaje de gran tamaño (LLM).'],
  'simple-hosting-platform-2019-php': ['momxn0', 'Motor de hosting web y CMS multiinquilino y multisitio, ligero y de alto rendimiento, construido en PHP nativo y sin dependencias de bases de datos.'],
  'directory-search-ui-prototype-2020-php': ['1rj5dzd', 'Prototipo sencillo de búsqueda, filtrado y descarga de nombres, teléfonos, direcciones y etiquetas. No está pensado para uso en producción.']
};

if (typeof module === 'object' && module.exports) { module.exports = OKZGN_PROJECT_DESCRIPTIONS; }
