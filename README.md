# Juggling Roulette

Pass-the-phone party game where jugglers draw cards to build a trick, then attempt it for points.

The rules are in `rules.md`. The game runs on one shared device and keeps its state in the browser.

## Running it

Needs Node 20.19+, 22.13+ or 24+.

```bash
npm install
npm run dev -- --port 4340
```

Then open <http://localhost:4340>. The command fails if the port is taken.

To play on a phone on the same network, run the production build, then open the Network address it prints. Buttons don't
work over the network with `npm run dev`, because Next blocks other devices from its dev server.

```bash
npm run build
npm start -- --port 4340
```

## Tests

```bash
npm test
```

## Manual setup

- GitHub: the repo is public. Settings are managed in the GitHub dashboard; there are no workflows in this repo.
- It isn't deployed anywhere.
