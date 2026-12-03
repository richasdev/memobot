# Memobot — site

Página de download do Memobot. Só front-end: React, anime.js e Motion. Nove idiomas (pt, en, es, ja, zh, ko, ru, de, fr), escolhidos por `?lang=`, pela escolha salva ou pelo idioma do navegador.

```sh
npm install
npm run dev      # http://127.0.0.1:5173
npm run build    # gera dist/
```

## Vercel

Importe o repositório e defina **Root Directory = `site`**. O `vercel.json` já indica Vite, `npm run build` e `dist`. Defina `VITE_SITE_URL` com o endereço público para que a prévia social use a imagem hospedada no próprio site.

## Onde mexer

- Textos: `src/i18n.ts` (todas as línguas têm as mesmas chaves; o TypeScript acusa se faltar alguma).
- Link de download: `DOWNLOAD` em `src/App.tsx` (enquanto não houver um instalador publicado, leva à página de releases do GitHub). Quando existir uma release, troque o destino pelo link direto para o `.dmg`.
