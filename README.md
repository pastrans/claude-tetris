# Tetris

Implementación del clásico **Tetris** en JavaScript vanilla, usando HTML5 Canvas y CSS. Sin dependencias externas, sin frameworks, sin proceso de build: solo abrir y jugar.

![Tech](https://img.shields.io/badge/HTML5-Canvas-orange)
![Tech](https://img.shields.io/badge/CSS3-blueviolet)
![Tech](https://img.shields.io/badge/JavaScript-Vanilla-yellow)

---

## Tabla de contenidos

- [Tetris](#tetris)
  - [Tabla de contenidos](#tabla-de-contenidos)
  - [Qué hace el proyecto](#qué-hace-el-proyecto)
  - [Cómo ejecutar el juego](#cómo-ejecutar-el-juego)
    - [Opción 1: abrir el archivo directamente](#opción-1-abrir-el-archivo-directamente)
    - [Opción 2: servidor local (recomendado)](#opción-2-servidor-local-recomendado)
  - [Controles](#controles)
  - [Cómo funciona](#cómo-funciona)
    - [1. `index.html`](#1-indexhtml)
    - [2. `style.css`](#2-stylecss)
    - [3. `game.js`](#3-gamejs)
    - [4. `records.js`](#4-recordsjs)
    - [5. `skins.js`](#5-skinsjs)
    - [Flujo del juego](#flujo-del-juego)
  - [Tecnologías](#tecnologías)
  - [Estructura del proyecto](#estructura-del-proyecto)
  - [Personalización](#personalización)
  - [Licencia](#licencia)

---

## Qué hace el proyecto

Es una versión jugable del Tetris clásico con todas las mecánicas que esperarías:

- Tablero de **10 × 20** celdas.
- Las **7 piezas estándar** (I, O, T, S, Z, J, L) con colores diferenciados.
- **Rotación** con _wall kicks_ básicos (pequeños desplazamientos para que la pieza pueda rotar pegada a la pared).
- **Soft drop** (bajada acelerada) y **hard drop** (caída instantánea).
- **Pieza fantasma** (_ghost piece_): muestra dónde aterrizará la pieza actual.
- **Vista previa** de la siguiente pieza.
- **Sistema de puntuación** clásico de Tetris (100 / 300 / 500 / 800 multiplicado por nivel).
- **Niveles** que aumentan cada 10 líneas y aceleran la caída.
- **Power-ups**: cada 10 líneas aparece una pieza especial que activa un efecto al fijarse. La primera es **Gravedad** (rosa, con `▼`): compacta todos los huecos del tablero, y las líneas que se completen se eliminan y puntúan.
- **Menú de pausa**: reanudar, reiniciar, ver los controles y elegir el **nivel inicial** (1–10) de la próxima partida.
- **Game Over** con opción de reinicio.
- **Pantalla de inicio** con la tabla de records.
- **Records locales**: las 5 mejores puntuaciones con nombre, el mejor combo y las líneas máximas en una partida. Se guardan en el navegador (`localStorage`) y se pueden borrar desde la pantalla de inicio.
- **Skins**: Retro, Neon, Pastel y Pixel art. Se cambian al momento desde el panel, incluso en pausa, y la elección se recuerda. Conviven con el tema claro/oscuro, salvo Neon, que siempre usa fondo negro.

---

## Cómo ejecutar el juego

No hay nada que instalar ni compilar. Tienes dos opciones:

### Opción 1: abrir el archivo directamente

```bash
open index.html        # macOS
xdg-open index.html    # Linux
start index.html       # Windows
```

### Opción 2: servidor local (recomendado)

Cualquier servidor estático funciona. Algunos ejemplos:

```bash
# Con Python 3
python3 -m http.server 8000

# Con Node.js (npx)
npx serve .

# Con PHP
php -S localhost:8000
```

Después abre `http://localhost:8000` en el navegador.

---

## Controles

| Tecla     | Acción                            |
| --------- | --------------------------------- |
| `←` / `→` | Mover la pieza horizontalmente    |
| `↑` o `X` | Rotar la pieza en sentido horario |
| `↓`       | Soft drop (bajar más rápido)      |
| `Espacio` | Hard drop (caída instantánea)     |
| `P` o `Escape` | Abrir / cerrar el menú de pausa |

---

## Cómo funciona

El juego se compone de cuatro archivos que cooperan:

### 1. `index.html`

Define la estructura visual:

- Un `<canvas id="board">` de **300 × 600** píxeles donde se renderiza el tablero.
- Un panel lateral con `SCORE`, `LINES`, `LEVEL`, vista de la siguiente pieza y la lista de controles.
- Un overlay para **GAME OVER** (`#overlay`) y otro para el menú de pausa (`#pause-menu`), con una vista principal y otra de controles.
- La pantalla de inicio (`#start-screen`), con la tabla de records.

### 2. `style.css`

Aporta el aspecto visual con estética _dark / retro arcade_: fondo oscuro, tipografía monoespaciada para los marcadores y _backdrop blur_ en los overlays.

### 3. `game.js`

Contiene toda la lógica del juego. A grandes rasgos:

- **Modelo del tablero**: una matriz `ROWS × COLS` donde cada celda guarda `0` (vacía) o un índice de color (1–7) que identifica la pieza.
- **Piezas**: definidas como matrices cuadradas. Para rotar se calcula la transposición + reverso de filas (`rotateCW`).
- **Detección de colisiones** (`collide`): comprueba que ninguna celda de la pieza salga del tablero ni se solape con bloques ya fijados.
- **Wall kicks** (`tryRotate`): si la rotación choca, intenta desplazar la pieza ±1 y ±2 columnas antes de descartar el giro.
- **Game loop** (`loop`): basado en `requestAnimationFrame`, acumula el tiempo transcurrido y baja la pieza una fila cuando se supera `dropInterval`.
- **Limpieza de líneas** (`clearLines`): recorre el tablero de abajo hacia arriba; cada fila completa se elimina y se inserta una vacía en la cima.
- **Puntuación**: usa la tabla clásica `[0, 100, 300, 500, 800]` multiplicada por el nivel actual; el hard drop suma 2 puntos por celda recorrida y el soft drop 1 punto por fila.
- **Power-ups** (`POWER_UPS`): cada entrada define color, icono y una función `apply()` que modifica el tablero. Si se eliminan más de 4 líneas a la vez, se puntúan en grupos de 4 (`linePoints`).
- **Nivel y velocidad**: el nivel es el inicial de la partida más uno por cada 10 líneas; la velocidad de caída se calcula en `dropIntervalFor()` como `max(100, 1000 − (level − 1) × 90)` milisegundos.
- **Ghost piece** (`ghostY`): proyecta la posición final de la pieza actual hacia abajo y la dibuja con `globalAlpha = 0.2` (cada skin puede cambiarlo con `ghostAlpha`).

### 4. `records.js`

Se carga antes que `game.js` y guarda los records en la clave `tetris-records` de `localStorage`:

- **Top 5**: si la puntuación entra, el game over resalta la fila y pide un nombre (máximo 12 caracteres; vacío se guarda como «Anónimo»). Reiniciar, recargar o cerrar la página sin pulsar **Guardar** también la guarda, con lo que haya escrito.
- **Mejor combo**: fijados consecutivos que eliminan al menos una línea. Es una estadística y no da puntos; una pieza con power-up cuenta como un solo paso.
- **Líneas máximas**: la mayor cantidad de líneas en una partida.
- Las dos marcas se actualizan en cada game over. Reiniciar una partida a medias no registra nada.
- Si los datos están dañados o `localStorage` está bloqueado, el juego sigue funcionando.

### 5. `skins.js`

Se carga antes de `game.js` y contiene el registro `SKINS`. Cada skin define su nombre visible, su paleta de 7 colores y la función `drawBlock()` que pinta una celda. Neon, Pastel y Pixel art dibujan cada bloque una sola vez en un canvas auxiliar y después lo copian, para no recalcular el brillo o la textura en cada frame. Los colores del resto de la página están al final de `style.css`, por `data-skin`.

### Flujo del juego

```
showStartScreen()                   → tabla de records; «Jugar» llama a init()

init()
  ├─ createBoard()                  → matriz vacía
  ├─ next = nextPiece()
  ├─ spawn()                        → mueve next a current y genera nueva next
  └─ requestAnimationFrame(loop)
        ↓
   loop(timestamp)
     ├─ acumula dt
     ├─ si dt ≥ dropInterval → baja la pieza o llama a lockPiece()
     ├─ draw()  (grid + tablero + ghost + pieza actual)
     └─ requestAnimationFrame(loop)

   keydown → mover / rotar / soft-drop / hard-drop / pausa

lockPiece()
  ├─ merge() → clearLines()
  ├─ si la pieza es especial → apply() del power-up → clearLines()
  ├─ actualiza combo y maxCombo
  └─ spawn()
```

Cuando una pieza recién generada ya colisiona al aparecer (`spawn`), se dispara `endGame()` y se muestra el overlay de **Game Over** con los records.

---

## Tecnologías

- **HTML5** — marcado y dos elementos `<canvas>` (tablero y vista previa).
- **CSS3** — _flexbox_, variables de color, `backdrop-filter` y `box-shadow`.
- **JavaScript (ES6+) vanilla** — `const`/`let`, _arrow functions_, _spread operator_, `Array.from`, _template literals_…
- **Canvas 2D API** — para todo el renderizado del juego.
- **`requestAnimationFrame`** — para el bucle de juego sincronizado con el navegador.

**Sin dependencias.** No hay `package.json`, ni bundler, ni transpilador.

---

## Estructura del proyecto

```
03-tetris/
├── index.html      # Estructura del DOM y canvas
├── style.css       # Estilos del juego (dark theme)
├── records.js      # Records en localStorage y su interfaz
├── skins.js        # Skins: paletas y dibujo de los bloques
├── game.js         # Toda la lógica del Tetris (~300 líneas)
└── README.md
```

---

## Personalización

Algunos parámetros fáciles de tunear en `game.js`:

| Constante      | Significado                              | Por defecto           |
| -------------- | ---------------------------------------- | --------------------- |
| `COLS`         | Columnas del tablero                     | `10`                  |
| `ROWS`         | Filas del tablero                        | `20`                  |
| `BLOCK`        | Tamaño en píxeles de cada celda          | `30`                  |
| `SKINS`        | Paletas y dibujo de bloques (`skins.js`) | 4 skins               |
| `LINE_SCORES`  | Puntos por 1, 2, 3 o 4 líneas eliminadas | `[0,100,300,500,800]` |
| `dropIntervalFor()` | Velocidad de caída en ms según el nivel | `1000` en el nivel 1 |
| `POWER_UP_EVERY` | Líneas eliminadas entre power-ups      | `10`                  |

> Si cambias `COLS`, `ROWS` o `BLOCK`, recuerda ajustar también `width` y `height` del `<canvas id="board">` en `index.html` para que coincida (`COLS × BLOCK` × `ROWS × BLOCK`).

---

## Licencia

Proyecto de uso libre con fines educativos y de práctica.
