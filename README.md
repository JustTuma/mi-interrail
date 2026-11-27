# Mi Interrail

App personal para un viaje en Interrail: ruta, pase, gastos en varias monedas, documentos, diario con mapa, mochila y asistente con IA (Gemini).

Es una web app instalable (PWA): en el iPhone se abre desde Safari y se añade a la pantalla de inicio. Todos los datos se guardan en el propio móvil y funciona sin conexión.

## Probar en el ordenador

```bash
npm install
npm run dev
```

Abre http://localhost:5173.

## Generar la versión para publicar

```bash
npm run build
```

La carpeta `dist/` es la app completa. Se puede subir a cualquier hosting estático con HTTPS (GitHub Pages, Netlify, Cloudflare Pages, Vercel…). Hace falta HTTPS para que funcione sin conexión y se pueda instalar.

## Instalar en el iPhone

1. Abre la dirección publicada en Safari.
2. Botón Compartir → «Añadir a pantalla de inicio».

## Asistente con IA

Usa la API de Gemini (Google AI Studio), que tiene un nivel gratuito.

1. Crea una clave en https://aistudio.google.com/apikey.
2. En la app: Ajustes → «Clave de Gemini» → «Probar la conexión».

La clave se guarda solo en el móvil (localStorage) y las peticiones van directas del móvil a Google.

## Datos

- Ruta, gastos, diario y listas: `localStorage` (clave `mi-interrail-v1`).
- Fotos y documentos: IndexedDB del navegador.
- Copia de seguridad: Ajustes → Exportar / Importar (las fotos no van en la copia).

Las horas de tren del mapa son aproximadas (`src/data/europe.ts`). Los tipos de cambio se actualizan desde el BCE con https://api.frankfurter.dev.
