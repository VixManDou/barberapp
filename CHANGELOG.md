# Changelog

Formato basado en [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/) y
[Versionado Semántico](https://semver.org/lang/es/).

## [1.1.0] - Mejoras de rendimiento
### Mejorado
- Caché compartida del catálogo de servicios y barberos (`src/lib/catalog.ts`): se pide una
  vez y se reutiliza 5 minutos; la pantalla Reservar abre sin esperar a la red y funciona
  con la última copia si no hay conexión.
- Agenda de citas: consulta limitada a los últimos 30 días y 100 filas, recargas agrupadas
  y cambio de estado instantáneo.

## [1.0.1] - Corrección posterior al despliegue y monitoreo
### Agregado
- `src/lib/monitor.ts`: mide el tiempo de cada consulta y pantalla, registra errores
  (también los no controlados del navegador) y los muestra en la consola con el prefijo
  `[BarberApp]`. En la consola: `barberMetrics.summary()`.
- La versión de la app se muestra en el inicio de sesión y en la pantalla principal.
### Corregido
- En la versión web los mensajes de error del inicio de sesión no aparecían y el botón
  "Cancelar" de una cita no hacía nada, porque `Alert.alert` no funciona en el navegador.
  Se agregó `src/lib/dialog.ts`, que usa `window.alert`/`window.confirm` en web.

## [1.0.0] - Primera liberación
### Incluye
- Registro e inicio de sesión con Supabase Auth (roles cliente, barbero y administrador).
- Catálogo de servicios y barberos.
- Reserva de citas por servicio, barbero, día y hora, sin horarios duplicados.
- Agenda en tiempo real; el personal confirma o cancela citas.
- Aviso por correo de cada cita mediante Formspree.
- CI con verificación de tipos y CD a GitHub Pages.
