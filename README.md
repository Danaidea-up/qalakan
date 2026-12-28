# شەڕی قەڵاکان: وەشانی سەربەخۆ

وێبسایت، ئەپی ئەندرۆید و ئەپی ئایفۆن لە یەک پڕۆژەدا. سێرڤەرەکە Supabase ە.

## ١. سێرڤەر
پڕۆژەی Supabase ی `sharri-qalakan` (فرانکفۆرت) دروست کراوە، خشتەکان دانراون و `web/config.js` پڕ کراوەتەوە. دوو شت لە داشبۆرد ماون:
1. Authentication > Sign In / Providers: **Email** کارا بێت و **Allow anonymous sign-ins** کوژاوە بێت. تا SMTP دانەنرێت، **Confirm email** یش بکوژێنەوە، چونکە Supabase بەبێ SMTP ئیمەیڵ بۆ یاریزانان نانێرێت.
2. Realtime > Settings: **Allow public access** بکوژێنەوە.

پلانی Free پڕۆژەی بێ چالاکی دەوەستێنێت؛ ئەگەر وەستا، لە داشبۆردەوە Restore بکە.
ئەگەر سێرڤەرێکی تر دروست دەکەیت، فایلەکانی `supabase/migrations/` بە ڕیز لە SQL Editor جێبەجێ بکە. کلیلی `secret` یان `service_role` هەرگیز لەناو یارییەکە دامەنێ.

## ٢. ڕێکخستن
لە `web/config.js` تەنها `mail` (ئیمەیڵی پەیوەندی) ماوە.
ناسنامەی ئەپەکە `com.danaideaup.qalakan` ە (`capacitor.config.json`). ئەگەر دەتەوێت بیگۆڕیت، پێش بڵاوکردنەوە بیکە، چونکە دواتر ناگۆڕدرێت.

### کۆدی ئیمەیڵ
1. لە Authentication > Emails > SMTP Settings خزمەتگوزارییەکی ئیمەیڵ دابنێ.
2. لە Emails > Templates، ناوەڕۆکی `supabase/emails/confirm.html` لە **Confirm sign up** و `recovery.html` لە **Reset password** دابنێ. `{{ .Token }}` دەبێت تێیدا بمێنێت.
3. پاشان **Confirm email** کارا بکە. یارییەکە خۆی داوای کۆد دەکات.

## ٣. تاقیکردنەوە لەسەر کۆمپیوتەر (Node 22)
```
npm install
npm start
```
لە دوو وێبگەڕی جیاواز بیکەرەوە و شەڕی ئۆنلاین تاقی بکەرەوە.

## ٤. وێبسایت
`npm run build` فۆڵدەری `www` دروست دەکات. لە هەر هۆستێک دایبنێ (Netlify، Vercel، Cloudflare Pages). یان لە GitHub: Settings > Pages > Source = GitHub Actions، پاشان Actions > Website > Run workflow.

## ٥. ئەندرۆید
**بەبێ Android Studio، لەسەر GitHub:** پڕۆژەکە بخەرە ریپۆیەکی تایبەت، پاشان Actions > Android app > Run workflow. فایلی `test-apk` دابەزێنە و لەسەر مۆبایل دایمەزرێنە.
ئەگەر `web/config.js` پڕ نەکەیتەوە، لە Settings > Secrets and variables > Actions > Variables ئەمانە دابنێ: `SUPABASE_URL`، `SUPABASE_KEY`، `GAME_LINK`، `CONTACT_MAIL`.

**فایلی فرۆشگا (AAB):** یەک جار کلیلێک دروست بکە و بە باشی هەڵیبگرە:
```
keytool -genkeypair -v -keystore key.jks -alias qala -keyalg RSA -keysize 2048 -validity 10000
base64 -w0 key.jks
```
لە Secrets ئەمانە دابنێ: `KEYSTORE_BASE64`، `KEYSTORE_PASSWORD`، `KEY_ALIAS`. جاری داهاتوو `store-aab` یش دروست دەبێت.

**بە Android Studio:** `npm run android` پاشان `npx cap open android`.

## ٦. ئایفۆن
Mac و Xcode 26 و هەژماری Apple Developer پێویستن: `npm run ios` پاشان `npx cap open ios`، Team هەڵبژێرە، Product > Archive.

## ٧. فرۆشگاکان
وێنەکان لە `store/` دان: ئایکۆن، وێنەی سەرەکی 1024x500، و ٤ وێنەی یارییەکە. App Store قەبارەی تایبەتی خۆی دەوێت، بۆیە لە Simulator وێنە بگرە.
لینکی تایبەتمەندی: `privacy.html` لەسەر وێبسایتەکەت.
Data safety: ئیمەیڵ، User IDs، نازناو و پێشکەوتنی یاری؛ سڕینەوە لەناو ئەپەکەدا هەیە؛ ڕیکلام و کڕین نییە.

## فایلەکان
- `game/` یارییەکە · `web/backend.js` پەیوەندی بە سێرڤەر · `web/config.js` ڕێکخستن
- `supabase/` داتابەیس · `scripts/` دروستکردن · `.github/workflows/` ئۆتۆماتیک

## سنوورەکان
- هەر شەڕێک نزیکەی ١٧ پەیامی ڕاستەوخۆ لە چرکەیەکدا بەکاردەهێنێت. پلانی Free ی Supabase ١٠٠ پەیام لە چرکەدا دەدات، واتە نزیکەی ٥ شەڕ لە یەک کاتدا؛ پلانی Pro ٢٥٠٠، واتە نزیکەی ١٤٠.
- شەڕەکە لەسەر ئامێری یەکێک لە یاریزانەکان بەڕێوە دەچێت. ئەنجام پێویستی بە ڕاپۆرتی هەردوولایە، بەڵام ئەمە بەتەواوی ڕێگری لە فێڵ ناکات. بۆ پاڵەوانێتیی ڕاستەقینە پێویستە شەڕەکە لەسەر سێرڤەر بەڕێوە بچێت.
