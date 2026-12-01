import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

// Owner-only admin dashboard. Uses the same public Supabase settings as the app (apps/web/.env.local).
export default defineConfig({
  plugins: [react(), tailwindcss()],
  envDir: '../web',
})
