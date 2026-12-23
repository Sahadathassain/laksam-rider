# Deploying to Vercel

**Nothing has been deployed.** `vercel.json` also has `"git": { "deploymentEnabled": false }`, so connecting a Git repository to Vercel will not publish the game by itself. Delete that line when you want automatic deployments.

## What gets deployed

A static site. There is no server, database, API key or environment variable, so there are no secrets to set in Vercel. If you add a service later, remember that anything named `VITE_…` ends up in the public JavaScript.

| Setting | Value (already in `vercel.json`) |
| --- | --- |
| Framework | Vite |
| Install | `npm ci` |
| Build | `npm run build` |
| Output | `dist` |
| Node | 20.19 or later, 22.12 or later, or 24 |

No rewrites are needed: the game has one page and no client-side routes.

## Check before deploying

```bash
npm ci
npm test
npm run build
npm run preview        # open the address it prints and ride for a minute
```

## Deploy

```bash
npx vercel login
npx vercel             # preview address; who can open it depends on the project's Deployment Protection setting
npx vercel --prod      # production
```

The first run asks for a project name. To undo a production deployment, use **Deployments → Promote** on an earlier one, or `npx vercel rollback`.

## Headers

- Files in `/assets/` have a hash in their name and are cached for a year.
- A content security policy allows only the site's own scripts, styles and fonts. If you add analytics, ads or a CDN, extend it in `vercel.json` or the browser will block them.

## Browser support

Needs WebGL 2: current Chrome, Edge, Firefox and Safari 15 or later. If the graphics driver resets, the game shows a message asking the player to reload.

## Licence duty

The map is © OpenStreetMap contributors under the ODbL. Keep the credit on the map screen, and publish changes to the map data under the same licence.
