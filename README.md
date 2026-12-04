# 💈 BarberApp

[![CI](https://github.com/VixManDou/barberapp/actions/workflows/ci.yml/badge.svg)](https://github.com/VixManDou/barberapp/actions/workflows/ci.yml)
[![CD](https://github.com/VixManDou/barberapp/actions/workflows/deploy.yml/badge.svg)](https://github.com/VixManDou/barberapp/actions/workflows/deploy.yml)

Sistema de gestión de citas para una barbería. Los clientes se registran, consultan servicios y
reservan una cita con el barbero y horario que prefieran; el personal ve la agenda completa y
confirma o cancela citas.

**Aplicación publicada:** https://vixmandou.github.io/barberapp/

## Tecnologías

| Capa | Herramienta |
| --- | --- |
| Lenguaje | TypeScript |
| Interfaz | React Native + Expo (Expo Router), versión web con react-native-web |
| Backend | Supabase (PostgreSQL, Auth, Realtime, RLS) |
| API remota | Formspree (aviso por correo de cada cita) |
| CI | GitHub Actions — verificación de tipos con `tsc` |
| CD | GitHub Actions → GitHub Pages |
| Monitoreo | UptimeRobot, workflow de disponibilidad, consola (Chrome DevTools), logs de Supabase |
| Rendimiento | Lighthouse CI y k6 |

## Ejecutar en local

```bash
npm install
cp .env.example .env      # y llena tus claves de Supabase y Formspree
npx expo start            # móvil (Expo Go) o tecla "w" para web
```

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
