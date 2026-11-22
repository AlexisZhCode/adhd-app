# 缓缓 API

Thin Express API that holds the Gemini key and returns a day plan JSON.

## Local

```bash
cd services/api
npm install
cp .env.example .env   # set GEMINI_API_KEY
npm run dev            # http://localhost:8788
```

## Env

- `GEMINI_API_KEY` — required
- `PORT` — default `8788`

## Endpoints

- `GET /health`
- `POST /v1/plan` — body `{ input, date, nowIso?, bufferMinutes? }`
