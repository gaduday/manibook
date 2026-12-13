import {
  defineConfig,
  minimal2023Preset,
} from '@vite-pwa/assets-generator/config'

export default defineConfig({
  preset: {
    ...minimal2023Preset,
    transparent: {
      ...minimal2023Preset.transparent,
      padding: 0,
    },
    apple: {
      sizes: [180],
      padding: 0,
      resizeOptions: { background: '#F7EDEC' },
    },
    maskable: {
      sizes: [512],
      padding: 0.15,
      resizeOptions: { background: '#F7EDEC' },
    },
  },
  images: ['assets/bea-icon.png'],
})
