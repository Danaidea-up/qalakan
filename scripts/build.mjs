// web/ + game/ -> www/ (what the site, the Android app and the iPhone app all run)
import { cpSync, rmSync, mkdirSync, readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
rmSync('www', { recursive: true, force: true }); mkdirSync('www/vendor', { recursive: true }); mkdirSync('www/fonts');
cpSync('game', 'www', { recursive: true }); cpSync('web', 'www', { recursive: true });
cpSync('node_modules/@supabase/supabase-js/dist/umd/supabase.js', 'www/vendor/supabase.js');
const F = 'node_modules/@fontsource/noto-kufi-arabic/files'; let css = '';
if (existsSync(F)) for (const w of [500, 700, 900]) for (const [s, r] of [['arabic', 'U+0600-06FF,U+0750-077F,U+08A0-08FF,U+200C-200F,U+FB50-FDFF,U+FE70-FEFF'], ['latin', 'U+0000-00FF,U+2000-206F,U+2212,U+00D7']]) {
  const n = readdirSync(F).find(f => f === `noto-kufi-arabic-${s}-${w}-normal.woff2`); if (!n) continue;
  cpSync(`${F}/${n}`, `www/fonts/${n}`); css += `@font-face{font-family:"Noto Kufi Arabic";font-weight:${w};font-display:swap;src:url(${n}) format("woff2");unicode-range:${r}}\n`;
}
writeFileSync('www/fonts/fonts.css', css);
const { SUPABASE_URL: url, SUPABASE_KEY: key, GAME_LINK: link, CONTACT_MAIL: mail } = process.env;
if (url && key) writeFileSync('www/config.js', 'window.GAME_CONFIG = ' + JSON.stringify({ url, key, link: link || '', mail: mail || '' }) + ';\n');
const cfg = readFileSync('www/config.js', 'utf8').replace(/(^|\s)\/\/.*$/gm, ''); // values only, not the comments
if (/service_role|sb_secret_/.test(cfg)) { console.error('STOP: config holds a secret key. Use the publishable (anon) key.'); process.exit(1); }
const jwt = cfg.match(/eyJ[\w-]+\.([\w-]+)\./); if (jwt && /service_role/.test(Buffer.from(jwt[1], 'base64url').toString())) { console.error('STOP: this is the service_role key. Use the publishable (anon) key.'); process.exit(1); }
if (!/url["']?\s*:\s*["']https:/.test(cfg)) console.warn('NOTE: no Supabase address yet, so online play is off. Fill in web/config.js.');
writeFileSync('www/sw.js', readFileSync('www/sw.js', 'utf8').replace('__BUILD__', Date.now().toString(36)));
console.log('www/ is ready');
