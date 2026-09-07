import { defineConfig } from 'vite';
export default defineConfig({base:'./', server:{proxy:{'/socket':{target:'ws://127.0.0.1:4173',ws:true}}}, build:{target:'es2022'}});
