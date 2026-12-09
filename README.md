# 💈 BarberApp

[![CI](https://github.com/VixManDou/barberapp/actions/workflows/ci.yml/badge.svg)](https://github.com/VixManDou/barberapp/actions/workflows/ci.yml)
[![CD](https://github.com/VixManDou/barberapp/actions/workflows/deploy.yml/badge.svg)](https://github.com/VixManDou/barberapp/actions/workflows/deploy.yml)

Sistema de gestión de citas para una barbería. Los clientes se registran, consultan servicios y
reservan una cita con el barbero y horario que prefieran; el personal ve la agenda completa y
confirma o cancela citas.

Es una aplicación móvil hecha con Expo y React Native, con versión web. Usa Supabase como backend y Formspree para enviar avisos por correo.

**Aplicación publicada:** https://vixmandou.github.io/barberapp/

## Funcionalidades

- **Cuenta:** inicio de sesión y registro con correo y contraseña. Al registrarse se piden también el nombre completo y el teléfono.
- **Roles:** cliente (`client`), barbero (`barber`) y administrador (`admin`).
- **Inicio:** saludo al usuario y catálogo de servicios con precio, duración y descripción.
- **Reserva de cita:** se elige un servicio, un barbero, un día de los próximos 7 y una hora entre las 10:00 y las 18:00.
  - Los horarios ya ocupados y las horas pasadas aparecen deshabilitados.
  - La cita se guarda en Supabase.
  - Después se envía un aviso a la barbería a través de Formspree. Si el aviso falla, la cita queda guardada igualmente.
- **Citas:** la lista se actualiza en tiempo real.
  - El cliente ve sus citas y puede cancelarlas.
  - El barbero y el administrador ven todas las citas de la barbería y pueden confirmarlas o cancelarlas.

## Tecnologías

| Capa | Herramienta |
| --- | --- |
| Lenguaje | TypeScript |
| Interfaz | React Native 0.86 + React 19.2 con Expo SDK 57 (Expo Router), versión web con react-native-web |
| Backend | Supabase (PostgreSQL, Auth, Realtime, RLS) |
| Sesión | AsyncStorage (mantiene la sesión iniciada) |
| API remota | Formspree (aviso por correo de cada cita) |
| CI | GitHub Actions — verificación de tipos con `tsc` |
| CD | GitHub Actions → GitHub Pages |
| Compilación Android | EAS Build (APK) |
| Monitoreo | UptimeRobot, workflow de disponibilidad, consola (Chrome DevTools), logs de Supabase |
| Rendimiento | Lighthouse CI y k6 |

## Estructura

```
.github/workflows/  CI, CD (GitHub Pages), monitoreo, rendimiento y diagnóstico
docs/
  barbershop_backend.sql  Script de la base de datos de Supabase
  Proyecto_Integrador_Final_BarberApp.pdf  Documento técnico final
  Estrategia de distribución y requisitos del canal – BarberApp.pdf
perf/               Prueba de carga con k6 y script de diagnóstico
src/
  app/              Pantallas (rutas de Expo Router)
    _layout.tsx     Navegación y redirección a /login si no hay sesión
    index.tsx       Inicio y catálogo de servicios
    login.tsx       Inicio de sesión y registro
    book.tsx        Reserva de cita
    appointments.tsx  Lista de citas
  lib/              Cliente de Supabase, autenticación, cliente HTTP, Formspree, caché del catálogo,
                    diálogos (web y móvil), monitoreo, tipos y estilos
CHANGELOG.md        Historial de versiones
```

## Requisitos

- [Node.js](https://nodejs.org) 22, la versión que usa la CI, y npm.
- Para probar la app, una de estas opciones:
  - un teléfono Android con [Expo Go](https://expo.dev/go),
  - un emulador de Android,
  - un navegador (versión web).
- Un proyecto de Supabase con las tablas `profiles`, `services`, `barbers` y `appointments`, y la función RPC `get_booked_slots`. El script SQL para crear las tablas, funciones, políticas RLS y datos de ejemplo está en [`docs/barbershop_backend.sql`](docs/barbershop_backend.sql). Se ejecuta completo en el SQL Editor de Supabase.
- Un formulario de Formspree.
- Para generar el APK: una cuenta de [Expo](https://expo.dev) con acceso al proyecto de EAS.

## Instalación

1. Clona el repositorio e instala las dependencias:

   ```bash
   git clone https://github.com/VixManDou/barberapp.git
   cd barberapp
   npm install
   ```

2. Copia el archivo de ejemplo de variables de entorno:

   ```bash
   cp .env.example .env        # macOS / Linux / Git Bash
   copy .env.example .env      # Windows (cmd)
   ```

3. Edita `.env` y pon tus valores en cada línea:

   | Línea | Variable | Qué va |
   |---|---|---|
   | 1 | `EXPO_PUBLIC_SUPABASE_URL` | La URL de tu proyecto de Supabase (`https://<tu-proyecto>.supabase.co`). |
   | 2 | `EXPO_PUBLIC_SUPABASE_KEY` | La clave **publishable** de Supabase (empieza por `sb_publishable_`). |
   | 3 | `EXPO_PUBLIC_FORMSPREE_URL` | La URL de tu formulario de Formspree (`https://formspree.io/f/<id-del-formulario>`). |

   > ⚠️ Las variables que empiezan por `EXPO_PUBLIC_` se incluyen dentro de la app, así que cualquiera que tenga la app puede verlas. Usa solo la clave *publishable*. **Nunca** pongas la clave `service_role` ni una clave secreta (`sb_secret_...`).
   > El archivo `.env` está en `.gitignore` y no se sube al repositorio.

## Ejecutar en local

```bash
npx expo start            # móvil (escanea el QR con Expo Go) o tecla "w" para web
npx expo start --tunnel   # modo túnel (usa @expo/ngrok), si el teléfono no está en la misma red
npm run android           # abre la app en un emulador o dispositivo Android
npm run export:web        # genera la versión web estática
```

Comprobaciones antes de subir cambios:

```bash
npm run lint              # ESLint (expo lint)
npm run typecheck         # verificación de tipos: tsc --noEmit (la misma que ejecuta la CI)
```

## Generar el APK con EAS

El proyecto ya está enlazado con EAS: `app.json` tiene `extra.eas.projectId` y su `owner`. El paquete de Android es `com.vixmandou.barberapp`.

En `eas.json`, el perfil `preview` está configurado así:
- genera un **APK** (`"buildType": "apk"`);
- usa distribución interna (`"distribution": "internal"`);
- toma las variables del entorno `preview` de EAS (`"environment": "preview"`).

1. Inicia sesión en Expo:

   ```bash
   npx eas-cli@latest login
   ```

2. Registra las variables en EAS. Solo hay que hacerlo una vez. El archivo `.env` no se sube a EAS porque está en `.gitignore`, así que las tres variables deben existir en el entorno `preview`:

   ```bash
   npx eas-cli@latest env:set --environment preview --visibility plaintext --name EXPO_PUBLIC_SUPABASE_URL --value "<valor>"
   npx eas-cli@latest env:set --environment preview --visibility plaintext --name EXPO_PUBLIC_SUPABASE_KEY --value "<valor>"
   npx eas-cli@latest env:set --environment preview --visibility plaintext --name EXPO_PUBLIC_FORMSPREE_URL --value "<valor>"
   npx eas-cli@latest env:list --environment preview   # comprobar
   ```

3. Lanza la compilación:

   ```bash
   npx eas-cli@latest build --profile preview --platform android
   ```

   La primera vez, EAS pregunta si debe generar un keystore de Android. Responde que sí. EAS guarda el keystore en su servidor.

4. Cuando termine, EAS muestra un enlace y un código QR para descargar el `.apk` e instalarlo en el teléfono.

> La versión de la app se toma de `app.json` (`"appVersionSource": "local"` en `eas.json`). Antes de cada nueva versión, sube `expo.version` y `expo.android.versionCode`.

> Si haces un fork y usas tu propia cuenta de Expo, borra `owner` y `extra.eas.projectId` de `app.json` y ejecuta `npx eas-cli@latest init` para crear tu propio proyecto de EAS.

## Flujo de entrega

1. **CI** (`.github/workflows/ci.yml`): en cada push o pull request a `main` instala dependencias y
   ejecuta `tsc --noEmit`.
2. **CD** (`.github/workflows/deploy.yml`): cuando la CI termina con éxito, genera la versión web
   (`expo export --platform web`) y la publica en GitHub Pages. La versión publicada se puede
   consultar en [`/version.json`](https://vixmandou.github.io/barberapp/version.json).
3. **Monitoreo** (`.github/workflows/monitor.yml`): cada 30 minutos comprueba que el sitio y la API
   de Supabase respondan y registra el tiempo de respuesta.
4. **Rendimiento** (`.github/workflows/perf.yml`): ejecución manual de Lighthouse y de una prueba de
   carga con k6 (`perf/k6-load.js`).

### Configuración pública del despliegue

`EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_KEY` (clave *publishable*) y
`EXPO_PUBLIC_FORMSPREE_URL` están en `deploy.yml`: son valores que la app web expone al
navegador de todos modos. Los datos los protege la seguridad por filas (RLS) de Supabase.
Si se crea un secret con el mismo nombre, el workflow lo usa en su lugar.

## Versiones

Ver [CHANGELOG.md](CHANGELOG.md).
