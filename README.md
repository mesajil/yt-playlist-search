# YouTube Playlist Search

Extensión de Chrome que agrega un **buscador al menú «Guardar en...» de YouTube** y otro en la **página de playlists** (`/feed/playlists`), para encontrar rápidamente la lista de reproducción que buscas sin revisar todas a mano.

## Qué hace

- Inserta una casilla de búsqueda justo debajo del título «Guardar en...» cuando abres el menú de guardar de un video.
- En `https://www.youtube.com/feed/playlists`, inserta la misma casilla («Buscar lista...») para filtrar tus playlists por nombre mientras escribes o al cargar más al hacer scroll.
- Filtra tus listas mientras escribes: solo se muestran las que coinciden con el texto ingresado.
- La búsqueda ignora mayúsculas/minúsculas y tildes, y acepta varias palabras (todas deben aparecer en el nombre de la lista).
- En el menú «Guardar en...», enfoca la casilla automáticamente al abrir el menú y la limpia al volver a abrirlo.
- Muestra «No se encontraron listas» si nada coincide.
- Incluye un botón «×» para limpiar la búsqueda; `Esc` limpia el texto si hay algo escrito.
- Bloquea los atajos de teclado de YouTube mientras escribes (por ejemplo `k`, `m`, espacio), para que no se pause o silencie el video.
- Soporta la navegación interna de YouTube (SPA): el filtro de la página de playlists aparece al entrar a esa ruta y se quita al salir.
- No requiere permisos especiales: solo se ejecuta en `youtube.com`.

## Instalación en Chrome (modo desarrollador)

1. Descarga o clona este repositorio y, si viene en `.zip`, descomprímelo en una carpeta fija (que no vayas a borrar).
2. Abre `chrome://extensions` en Chrome.
3. Activa **Modo de desarrollador** (arriba a la derecha).
4. Haz clic en **Cargar descomprimida** y selecciona la carpeta `yt-playlist-search`.
5. Recarga la pestaña de YouTube. Prueba el buscador abriendo un video y haciendo clic en **Guardar**, o ve a [Tus playlists](https://www.youtube.com/feed/playlists).

Funciona también en navegadores basados en Chromium (Edge, Brave, etc.) con el mismo procedimiento.

## Estructura de archivos

```
yt-playlist-search/
├── manifest.json   # Configuración de la extensión (Manifest V3)
├── content.js      # Detecta el menú «Guardar en...» y la página de playlists; inserta y gestiona el buscador
├── styles.css      # Estilos del buscador (claro/oscuro según YouTube)
├── README.md
├── LICENSE
└── .gitignore
```

## Licencia

Este proyecto se distribuye bajo la licencia [MIT](LICENSE). Copyright (c) 2026 Luis Hernán Mesajil López.
