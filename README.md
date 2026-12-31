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

- **Crear sala e invitar:** abre una sala de espera privada de hasta 8 jugadores y muestra enlace, WhatsApp y código QR. Cada invitado arma su robot y pulsa «Listo»; solo quien creó la sala ve «Empezar partida». Al terminar una ronda, puede llevar a todos de vuelta a la sala.
- Si quien creó la sala se va, el mando pasa a quien lleva más tiempo dentro.
- **Invitar**, durante la partida: vuelve a mostrar el enlace. Si estabas jugando contra robots, convierte esa partida en una sala sin reiniciarla.
- **Partida rápida:** entra en una mesa pública.

Quien abre el enlace pulsa «Entrar en la sala». Se puede entrar con la partida empezada.

## Si va lento

Abajo a la derecha se ven dos números durante la partida:

- **fps**: si baja de 40, es la computadora. En Perfil, elige gráficos «Rápidos», cierra pestañas y comprueba que el navegador tenga activada la aceleración por hardware.
- **ms**: retraso con el servidor. Si pasa de 200, es la conexión o la región del servidor (`region` en `render.yaml`).

## Archivos

- `server.js`: sirve el juego, lleva las salas y simula cada partida con las reglas de `public/sim.js`.
- `public/sim.js`: reglas, armas, habilidades y robots controlados por el juego.
- `public/net.js` y `public/room-ws.js`: salas y conexión.
- `public/render.js`: gráficos 3D.
- `public/main.js` y `public/index.html`: taller, controles e interfaz.
