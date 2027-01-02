# Editorial design gate

Playwright check any site repo can run against preview URLs. It measures 390×844 and 1440×900 and writes the numbers to the job summary.

## Fail rules

At 390px:

- page horizontal overflow greater than 0
- interactive targets under 44px, excluding inline links inside prose paragraphs
- initial DOM over 2,000 nodes on a data index, or over 1,200 on an article page (configurable per route)

At 1440px:

- more than 7 visible top-nav links

On every viewport:

- an H1 whose child elements concatenate without whitespace

## Local

```bash
cd actions/design-gate/runtime && npm install && npx playwright install chromium
node ../gate.mjs --url http://127.0.0.1:4173 --routes /before.html,/after.html
```

## GitHub Action

```yaml
- uses: Bramwell-Inc/machinerelations-plugins/actions/design-gate@main
  with:
    url: ${{ steps.preview.outputs.url }}
    routes: /,/index,/best/fintech
    config: design-gate.json
```

Example `design-gate.json`:

```json
{
  "url": "https://preview.example",
  "routes": [
    { "path": "/", "kind": "article" },
    { "path": "/index", "kind": "index", "maxNodes": 2000 },
    { "path": "/ai-startup-funding/2026", "kind": "index" }
  ]
}
```
