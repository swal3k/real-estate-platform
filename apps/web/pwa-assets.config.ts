import { defineConfig, minimal2023Preset } from '@vite-pwa/assets-generator/config';

// Generates the app icons in public/ from the single source logo.
export default defineConfig({
  preset: {
    ...minimal2023Preset,
    maskable: { ...minimal2023Preset.maskable, resizeOptions: { background: '#1f472e' } },
    apple: { ...minimal2023Preset.apple, resizeOptions: { background: '#1f472e' } },
  },
  images: ['public/icon.svg'],
});
