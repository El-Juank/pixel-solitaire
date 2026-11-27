<div align="center">

<img src="docs/logo.png" alt="Solitario" width="360">

![JavaScript](https://img.shields.io/badge/JavaScript-vanilla-f7df1e?style=flat-square&logo=javascript&logoColor=black)
![Sin dependencias](https://img.shields.io/badge/dependencias-0-2d8cff?style=flat-square)
![Sin build](https://img.shields.io/badge/build-no%20necesario-f0545c?style=flat-square)
![Licencia MIT](https://img.shields.io/badge/licencia-MIT-4cc38a?style=flat-square)
![Assets](https://img.shields.io/badge/cartas-Kenney%20CC0-ffa62b?style=flat-square)

<img src="docs/cards.png" alt="Cartas del juego" width="640">

<br>

<img src="docs/screenshot.png" alt="Captura de la partida" width="640">

</div>

---

## ✨ Características

- 🃏 **Klondike completo**: robo de 1 o de 3 cartas, deshacer ilimitado y puntuación con bonus de tiempo.
- 🖱️ **Arrastrar y soltar** con inclinación de las cartas según el movimiento, o un toque para enviar la carta al mejor destino.
- 💡 **Pista inteligente**: resalta la jugada y avisa cuando ya no queda ninguna útil (sin bucles de "volver a robar").
- ⚡ **AUTO**: cuando todo está a la vista, termina la partida solo.
- 🎉 **Cascada de victoria** como en el solitario clásico.
- 🎨 **Personalizable**: 4 reversos, 3 mesas y reyes con el logo en lugar de la corona.
- 🔊 **Sonidos chiptune** generados con WebAudio (sin archivos de audio).
- 💾 **Guardado automático** y estadísticas en el navegador (`localStorage`).
- 🔁 **Partidas con semilla**: repite una partida concreta desde el menú.
- 📺 Efecto **CRT** opcional y fondo animado posterizado.

## 🎮 Controles

| Acción | Cómo |
| --- | --- |
| Mover cartas | Arrastrar, o clic/toque para enviarlas al mejor destino |
| Robar / reciclar | Clic en el mazo, o `Espacio` |
| Deshacer | Botón **DESHACER**, `U` o `Ctrl+Z` |
| Pista | Botón **PISTA** o `H` |
| Nueva partida | Botón **NUEVA** o `N` |
| Menú y ajustes | Botón **MENÚ**, `M` o `Esc` |

## 🗂️ Estructura

```
solitaire/
├── index.html
├── css/style.css
├── js/
│   ├── game.js      # reglas puras (sin DOM): reparto con semilla, movimientos, deshacer, pistas
│   ├── ui.js        # escenario a píxel entero, render de cartas y arrastrar/soltar
│   ├── assets.js    # carga de imágenes, reversos recoloreados, reyes con logo, favicon
│   ├── fx.js        # fondo animado, chispas y cascada de victoria
│   ├── audio.js     # efectos de sonido chiptune
│   └── app.js       # menús, ajustes, guardado, estadísticas y victoria
├── assets/          # cartas, logo, suits, fuentes y favicon
└── docs/            # imágenes de este README
```

## 🖼️ Créditos y licencias

- **Cartas**: [Playing Cards Pack](https://kenney.nl/assets/playing-cards-pack) de [Kenney](https://kenney.nl), licencia CC0. Solo se usa la versión *large* (64×64). Ver `assets/LICENSE-kenney.txt`.
- **Fuente**: [Press Start 2P](https://fonts.google.com/specimen/Press+Start+2P), licencia OFL.
- **Logo** y favicon (reverso de carta con el logo): propios.
- **Código**: licencia [MIT](LICENSE).
- **Logo** (y el banner/favicon que lo incluyen): [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.es). Puede reutilizarse citando la autoría.
- Los assets de terceros mantienen sus propias licencias, indicadas arriba.
- Inspiración estética: *Balatro*. Este proyecto no usa ningún asset de ese juego.
