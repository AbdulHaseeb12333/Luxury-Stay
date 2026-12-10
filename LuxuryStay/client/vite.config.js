import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const LANDING_CSS_FILES = [
  'LandingPage.module.css',
  'Rooms.module.css',
  'About.module.css',
  'Facilities.module.css',
  'Dining.module.css',
  'ExploreMap.module.css',
  'Contact.module.css',
];


export default defineConfig({
  plugins: [react()],
  css: {
    modules: {
      generateScopedName: (localName, filename) => {
        const isLandingCss = LANDING_CSS_FILES.some((f) => filename.endsWith(f));
        if (isLandingCss) return localName;

        const hash = Math.abs(
          filename.split('').reduce((a, b) => ((a << 5) - a + b.charCodeAt(0)) | 0, 0)
        )
          .toString(36)
          .slice(0, 5);
        return `${localName}_${hash}`;
      },
    },
  },
})