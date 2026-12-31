# Contratuerca

Juego de robots en tiempo real. Sin base de datos: las salas viven en memoria y desaparecen al vaciarse.
Lo único que se recuerda es tu robot y tu nombre, en tu propio navegador.

## Probar en tu computadora
Necesitas Node.js 18 o superior.

    npm install
    npm start

Abre http://localhost:3000. Amigos en tu mismo wifi: http://TU-IP-LOCAL:3000

## Subirlo a internet
Usa un alojamiento que ejecute Node de forma continua y admita WebSocket.
Comando de instalación: `npm install`. Comando de inicio: `npm start`. El puerto se lee de la variable `PORT`.
Usa una sola instancia: las salas están en la memoria de ese proceso.
Un alojamiento solo de archivos estáticos no sirve.

## Jugar
Pulsa «Invitar»: se copia un enlace con tu sala. Todos lo abren y pulsan «Entrar».
