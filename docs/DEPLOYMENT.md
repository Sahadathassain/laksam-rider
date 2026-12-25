# Deploying to Vercel

**Live at https://laksam-rider.vercel.app** (Vercel project `laksam-rider`), first deployed 2026-12-24; version 2.0 went live the same day.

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

To undo a production deployment, use **Deployments → Promote** on an earlier one, or `npx vercel rollback`.

## Headers

- Files in `/assets/` have a hash in their name and are cached for a year.
- Map tiles in `/map/` keep their names between versions, so browsers check them again after an hour.
- A content security policy allows only the site's own scripts, styles and fonts. If you add analytics, ads or a CDN, extend it in `vercel.json` or the browser will block them.

## Browser support

Needs WebGL 2: current Chrome, Edge, Firefox and Safari 15 or later. If the graphics driver resets, the game shows a message asking the player to reload.

## Licence duty

The map uses OpenStreetMap and Overture data under the ODbL, and boundaries under CC BY 3.0 IGO, and building and tree heights under CC BY 4.0. Keep the credits on the map screen and in the README, and publish changes to the map data under the same licence.

## GitHub

The project is not on GitHub yet. Create an empty repository named `laksam-rider` (no README or licence) while signed in, then:

```bash
git remote add origin https://github.com/Sahadathassain/laksam-rider.git
git push -u origin main
npx vercel git connect      # later pushes to main then deploy by themselves
```
