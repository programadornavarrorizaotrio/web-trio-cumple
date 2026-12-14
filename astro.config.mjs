// @ts-check
import { defineConfig } from 'astro/config';

import tailwindcss from '@tailwindcss/vite';

// URL pública de la web: hace falta para la imagen de vista previa de WhatsApp (og:image).
// En Vercel se toma sola; en otro hosting, definir SITE_URL.
const site =
  process.env.SITE_URL ??
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : 'http://localhost:4321');

// La versión de producción no se publica a medias: sin base de datos o sin registro obligatorio, la web
// enseñaría a los invitados los datos de ejemplo. Vercel pone VERCEL_ENV y las variables del proyecto al compilar.
if (process.env.VERCEL_ENV === 'production') {
  const faltan = ['PUBLIC_SUPABASE_URL', 'PUBLIC_SUPABASE_ANON_KEY'].filter((v) => !process.env[v]);
  if (process.env.PUBLIC_EXIGIR_REGISTRO !== 'true') faltan.push('PUBLIC_EXIGIR_REGISTRO=true');
  if (faltan.length) throw new Error(`Producción sin configurar (variables de Vercel → Production): falta ${faltan.join(', ')}`);
}

// https://astro.build/config
export default defineConfig({
  site,
  vite: {
    plugins: [tailwindcss()]
  }
});