<div align="center">

<img src="assets/logo.svg" alt="Labkia" width="300" />

**Te espera a tu ritmo, te sopla si lo pides.**

Un apuntador para ensayar presentaciones en voz alta, hecho para personas que tartamudean.

<br />

[![Supabase](https://img.shields.io/badge/Supabase-Auth%20·%20Postgres%20·%20RLS-3ECF8E?style=for-the-badge&logo=supabase&logoColor=white)](https://supabase.com)
[![Vercel](https://img.shields.io/badge/Vercel-deploy-000000?style=for-the-badge&logo=vercel&logoColor=white)](https://supaxclaudehack.vercel.app)
[![Sin LLM](https://img.shields.io/badge/Lógica-determinista-1D2A28?style=for-the-badge)](#cómo-funciona)
[![Builder Day](https://img.shields.io/badge/Supabase%20Builder%20Day-CDMX%202026-F0B13A?style=for-the-badge)](#)

<br />

[**Probar Labkia**](https://supaxclaudehack.vercel.app)

</div>

---

## El problema

Presentar en clase, en un pitch o en una entrevista ya es difícil. Si tartamudeas, un bloqueo frente a la gente puede borrarte el guion entero.

Los teleprompters siguen corriendo aunque te detengas, y los coaches de voz con IA te califican cada pausa. Ninguno distingue un **bloqueo** de un **olvido**.

## La idea

Labkia te deja ensayar **tu propio guion** en voz alta con un apuntador que:

| | Otros apuntadores | **Labkia** |
|---|---|---|
| Pausa larga | Avanza o te marca error | **Te espera.** Una pausa no es un error |
| Ayuda | Siempre visible o nunca | **Solo cuando la pides** (botón, espacio o diciendo "eh") |
| Qué te dice | Frases genéricas | **Tu siguiente palabra**, en grande y en voz baja |
| Después | Una calificación | **Un mapa de dónde pediste ayuda** para repasar |

## Demo en 30 segundos

1. **Pega tu guion.** Labkia lo divide en oraciones.
2. **Empieza el ensayo**. La oración actual se resalta mientras hablas.
3. **¿Te bloqueas?** Toca **Ayuda**, presiona espacio o di **"eh"**: aparece tu siguiente palabra y se dice en voz alta.
4. **Termina.** Verás un mapa de calor con las oraciones donde pediste ayuda, y tus 3 oraciones para repasar sumando todos tus ensayos.

> Sin micrófono o sin red, el botón **Ver demo** reproduce un ensayo grabado con un bloqueo y una petición de ayuda.

## Cómo funciona

```
voz ──► Web Speech API ──► transcripción en vivo
                                │
                                ▼
                  alineación por palabras con tu guion
                  (ventana de 6 palabras, tolera errores)
                                │
        ┌───────────────────────┼────────────────────────┐
        ▼                       ▼                        ▼
  resalta dónde vas     pides ayuda ("eh",       silencio > 2.5× tu pausa
                        botón, espacio)          mediana (mínimo 6 s)
                                │                        │
                                ▼                        ▼
                     muestra y DICE la palabra   solo la MUESTRA
                                │                        │
                                └──────────┬─────────────┘
                                           ▼
                                 Supabase: tabla cues
```

- **Sin LLM.** La lógica es determinista: compara lo que dices con tu guion palabra por palabra.
- **Respeta los bloqueos.** Una pausa nunca dispara ayuda en voz alta; solo una pausa muy por encima de tu propio ritmo muestra la palabra en silencio.
- **Datos honestos.** El mapa de calor cuenta solo eventos reales de tus sesiones; no hay métricas de precisión inventadas.

## Supabase

| Pieza | Uso |
|---|---|
| **Auth anónima** | Entras sin registrarte; cada ensayo es tuyo |
| **Postgres** | `scripts` (tu guion), `sessions` (cada ensayo), `cues` (cada ayuda) |
| **RLS** | Cada tabla solo permite `user_id = auth.uid()` |

El esquema completo está en [`supabase/schema.sql`](supabase/schema.sql).

## Correr en local

```bash
git clone https://github.com/crisMmolina/labkiaxsupaxclaude.git labkia
cd labkia
python3 -m http.server 5173
```

Abre `http://localhost:5173` en **Chrome** (Web Speech API).

Para tu propio proyecto de Supabase:

1. Ejecuta [`supabase/schema.sql`](supabase/schema.sql) en el SQL Editor.
2. Activa **Authentication → Sign In / Providers → Allow anonymous sign-ins**.
3. Pon tu Project URL y tu publishable key en [`config.js`](config.js). Es una clave pública: RLS protege los datos.

## Stack

`HTML` · `CSS` · `JavaScript` (sin build) · `supabase-js` · `Web Speech API` · `speechSynthesis` · `Vercel`

## Privacidad y alcance

- **Tu audio nunca se guarda.** Solo se guarda en qué oración pediste ayuda y de qué tipo.
- Labkia **no es una herramienta médica ni de terapia**: es un espacio para ensayar.

<div align="center">

<br />

Hecho en el **Supabase Builder Day · Ciudad de México · 10 dic 2026**

</div>
