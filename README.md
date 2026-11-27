# El Pulsador Mágico

Webapp de magia para iPhone: un pulsador rojo de concurso sobre piedra negra.
Suena una campana al pulsarlo; cuando se "atasca", se desenrosca el tapón con un
gesto de rosca y aparece una carta doblada en cuatro (dorso Bicycle rojo, de la
foto de tu propia baraja).

## Cómo se usa el truco

1. Abre la página en el iPhone (mejor en Safari a pantalla completa).
2. Cada pulsación suena. Tras el número de timbrazos configurado (3 por defecto),
   el botón se queda atascado.
3. Gira el dedo sobre el botón como si desenroscaras: 3 vueltas y el tapón salta,
   dejando el hueco roscado a la vista.
4. La carta doblada aparece encima. Se puede arrastrar con el dedo; al sacarla de
   la pantalla desaparece.
5. Un toque en la base del botón lo rearma todo para la siguiente vez.

Zona secreta de ajustes: 4 toques rápidos en la esquina superior izquierda.
Ahí cambias el número de timbrazos antes del atasco (1 a 10) y el dorso
(rojo o azul). Los ajustes se guardan en el propio iPhone.

Nota: si el iPhone está en silencio (interruptor lateral), el sonido web no
suena. Es cosa de iOS, no de la app.

## Publicarla en internet (lo fácil)

La carpeta `dist/` ya está compilada y lista. No necesitas saber programar:

- **Netlify Drop**: entra en https://app.netlify.com/drop y arrastra la carpeta
  `dist/`. Te da un enlace público al momento, gratis.
- **GitHub Pages**: sube el contenido de `dist/` a un repositorio y activa
  Pages en la configuración.
- **Cualquier hosting estático**: sube el contenido de `dist/` por FTP o panel.

Funciona en cualquier carpeta o subdominio (las rutas son relativas).

## Modificarla (opcional)

El código fuente está en `src/` (React + TypeScript + Vite):

- `src/App.tsx`: toda la lógica y la escena (botón, rosca, carta, sonido).
- `src/style.css`: el aspecto visual.
- `src/photos/cardquad.jpg`: el cuarto del dorso de la carta. Sustitúyelo por
  otra imagen de 224x312 (o similar) para cambiar el dorso.

Para reconstruir hace falta Node.js (https://nodejs.org):

```bash
npm install     # solo la primera vez
npm run dev     # probar en local, en http://localhost:5173
npm run build   # genera de nuevo la carpeta dist/
```

La única dependencia "de plataforma" se sustituyó por `src/instinct-files.tsx`,
que guarda los ajustes en localStorage. Todo lo demás es estándar.

## Demo

https://magodago.github.io/el-pulsador-magico/
