# Contratuerca

Juego de construir robots y pelear en tiempo real, en el navegador. Hasta 8 jugadores por sala; los robots ocupan los puestos libres.

Sin base de datos: las salas viven en la memoria del servidor y desaparecen al vaciarse. Tu robot y tu nombre se recuerdan solo en tu navegador.

## Ponerlo en internet

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/jalbornoz14/contratuerca)

El botón usa `render.yaml`. También sirve cualquier alojamiento que mantenga Node encendido y admita WebSocket: instala con `npm install`, arranca con `npm start` y el puerto se lee de `PORT`. Usa una sola instancia. GitHub Pages no sirve, porque solo entrega archivos.

## Probar en tu computadora

Necesitas Node.js 18 o superior.

    npm install
    npm start

Abre http://localhost:3000. Para amigos en tu mismo wifi, abre tú también http://TU-IP:3000 y así el enlace de invitación les servirá.

## Jugar con amigos

- **Crear sala e invitar:** abre una sala privada y muestra enlace, WhatsApp y código QR.
- **Invitar**, durante la partida: vuelve a mostrar el enlace. Si estabas jugando contra robots, convierte esa partida en una sala sin reiniciarla.
- **Partida rápida:** entra en una mesa pública.

Quien abre el enlace pulsa «Entrar en la sala». Se puede entrar con la partida empezada.

## Archivos

- `server.js`: sirve el juego y reenvía mensajes.
- `public/sim.js`: reglas, armas, habilidades y robots controlados por el juego.
- `public/net.js` y `public/room-ws.js`: salas y conexión.
- `public/render.js`: gráficos 3D.
- `public/main.js` y `public/index.html`: taller, controles e interfaz.
