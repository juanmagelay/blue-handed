# Manos en la masa

![La Directora Norma, sentada en su despacho, con una hoja manchada de azul sobre el escritorio.](public/compartir.png)

Sos Juli, una nena de primaria. Te llevan a dirección por arruinar el trabajo de un compañero, y no fuiste vos. Tenés que explicarle a la Directora Norma qué pasó antes de que decida citar a tus padres.

Norma contesta con inteligencia artificial. Se le puede escribir, hablar o responder con las sugerencias. Dura entre 3 y 6 minutos y tiene cinco finales.

**[Jugar](https://juanmagelay.github.io/blue-handed/)**, gratis y sin registrarse, en la compu o en el celular.

Está en español rioplatense. La versión en inglés, *Blue-handed*, está en camino.

## La idea

El juego es sobre la integridad: decir la verdad aunque no te convenga, y no asegurar lo que no viste. Juli puede suponer quién volcó el frasco, pero no lo vio.

Dos decisiones ordenan el resto:

- **La IA no decide quién gana.** Habla como Norma y clasifica lo que dijo Juli. Los puntos, las acusaciones y los finales son reglas comunes, con tests.
- **El juego nunca depende de la IA.** Si se acaba el cupo gratuito del día o falla la conexión, se termina igual con las respuestas sugeridas.

## Cómo está hecho

- **Página:** TypeScript y Vite, sin librerías en el navegador. La cinemática se dibuja en tiempo real con un motor propio, chico, que no necesita placa de video. La música, los ruidos y la voz de Norma también se arman en el momento.
- **Servidor:** un Cloudflare Worker que usa Gemma 4 para contestar y Whisper para pasar la voz a texto. Las instrucciones de la IA se arman ahí, y la página no puede cambiarlas.
- **Cuidados:** límites por conexión, un tope diario y ningún registro de lo que se escribe o se dice.
- **Accesibilidad:** está pensado para jugarse entero con teclado y seguirse con lector de pantalla. La cinemática se puede saltear y respeta la preferencia de menos movimiento.

## Quién hizo qué

Lo diseñó y lo dirigió [Juan Manuel Gelay](https://juanmagelay.github.io/): la historia, los finales, las dos barras, las reglas de acusación y las decisiones sobre cada pantalla. También lo jugó y pidió los cambios.

El código lo escribió Claude, de Anthropic, a partir de esas decisiones. También propuso textos y armó las escenas, la música y las pruebas. Los personajes, el aula y algunos sonidos son de otros autores, y están en los créditos.

## Correrlo en tu computadora

Hace falta Node 22.19 o más nuevo.

```
npm install
npm run dev
```

Se juega con las respuestas sugeridas. Las instrucciones de Norma no están publicadas, así que la charla libre solo funciona en la versión en línea.

`npm test` corre los tests y `npm run build` arma la página.

## Créditos

Los autores, los links y las licencias de cada recurso están en [CREDITOS.md](CREDITOS.md). Los personajes son de Kayque Rotondo, el aula de geneshokai y las voces parten de alpa-es, de Francisco Carlos Erra.
