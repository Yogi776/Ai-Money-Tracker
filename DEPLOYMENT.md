# Deployment Guide - AI Money Tracker

Deploy the AI Money Tracker application for **FREE** using Vercel, Render, Neon, and Upstash.

## Architecture Overview

```
┌─────────────────┐     ┌─────────────────┐     ┌─────────────────┐
│    Frontend     │     │    Backend      │     │    Database     │
│    (Vercel)     │────▶│    (Render)     │────▶│    (Neon)       │
│   Next.js 15    │     │  Express.js     │     │  PostgreSQL 16  │
└─────────────────┘     └────────┬────────┘     └─────────────────┘
                                 │
                                 ▼
                        ┌─────────────────┐
                        │     Cache       │
                        │   (Upstash)     │
                        │     Redis       │
                        └─────────────────┘
```

## Free Tier Limits

| Service | Free Tier |
|---------|-----------|
| **Vercel** | Unlimited deploys, 100GB bandwidth/month |
| **Render** | 750 hours/month, auto-sleep after 15min |
| **Neon** | 0.5GB storage, auto-suspend after 5min |
| **Upstash** | 10,000 commands/day |

---

## Step 1: Create PostgreSQL Database (Neon)

1. **Sign up** at [https://neon.tech](https://neon.tech)

2. **Create a new project**:
   - Project name: `ai-money-tracker`
   - Region: Select closest to you (e.g., `US East`)

3. **Enable required extensions** - Go to SQL Editor and run:
   ```sql
   CREATE EXTENSION IF NOT EXISTS vector;
   CREATE EXTENSION IF NOT EXISTS pg_trgm;
   CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
   ```

4. **Copy your connection string** from the dashboard:
   ```
   postgresql://user:password@ep-xxx.us-east-2.aws.neon.tech/neondb?sslmode=require
   ```

> **Note**: Add `?connect_timeout=15` to handle auto-suspend reconnections.

---

## Step 2: Create Redis Cache (Upstash)

1. **Sign up** at [https://upstash.com](https://upstash.com)

2. **Create a new Redis database**:
   - Name: `ai-money-tracker-cache`
   - Region: Select closest to your backend (US West if using Render Oregon)
   - Type: Regional

3. **Copy your connection string** from the dashboard:
   ```
   redis://default:xxx@global-xxx.upstash.io:6379
   ```

---

## Step 3: Deploy Backend (Render)

### Option A: One-Click Deploy (Recommended)

1. **Sign up** at [https://render.com](https://render.com)

2. **Connect your GitHub repository**

3. **Create New Web Service**:
   - Select your repository
   - Root Directory: `backend`
   - Runtime: `Node`
   - Build Command: `npm ci && npx prisma generate && npm run build`
   - Start Command: `npx prisma migrate deploy && npm run start`

4. **Set Environment Variables** in the Render dashboard:

   | Variable | Value |
   |----------|-------|
   | `NODE_ENV` | `production` |
   | `PORT` | `4001` |
   | `DATABASE_URL` | Your Neon connection string |
   | `REDIS_URL` | Your Upstash connection string |
   | `JWT_SECRET` | Generate: `openssl rand -base64 32` |
   | `JWT_EXPIRES_IN` | `7d` |
   | `CORS_ORIGIN` | `https://your-app.vercel.app` (update after deploying frontend) |
   | `OPENAI_API_KEY` | Your OpenAI API key |
   | `OPENAI_MODEL` | `gpt-4-turbo-preview` |

5. **Deploy** and note your backend URL (e.g., `https://ai-money-tracker-api.onrender.com`)

### Option B: Using render.yaml

The `render.yaml` file is already configured. Just connect your repo and Render will auto-detect it.

---

## Step 4: Deploy Frontend (Vercel)

### Option A: One-Click Deploy

1. **Sign up** at [https://vercel.com](https://vercel.com)

2. **Import your GitHub repository**

3. **Configure project**:
   - Root Directory: `frontend`
   - Framework Preset: `Next.js`

4. **Set Environment Variable**:

   | Variable | Value |
   |----------|-------|
   | `NEXT_PUBLIC_API_URL` | Your Render backend URL (e.g., `https://ai-money-tracker-api.onrender.com`) |

5. **Deploy** and note your frontend URL

### Option B: Using Vercel CLI

```bash
# Install Vercel CLI
npm install -g vercel

# Login to Vercel
vercel login

# Deploy from frontend directory
cd frontend
vercel

# Set environment variable
vercel env add NEXT_PUBLIC_API_URL production
# Enter your Render backend URL when prompted

# Deploy to production
vercel --prod
```

---

## Step 5: Update CORS Origin

After deploying the frontend, go back to **Render Dashboard** and update:

```
CORS_ORIGIN = https://your-app.vercel.app
```

Then redeploy the backend (or it will auto-redeploy).

---

## Step 6: Initialize Database

Run Prisma migrations on your production database. You can do this:

### Option A: Via Render Shell
1. Go to your Render service
2. Click "Shell" tab
3. Run: `npx prisma migrate deploy`

### Option B: Locally (with production DATABASE_URL)
```bash
cd backend
DATABASE_URL="your-neon-connection-string" npx prisma migrate deploy
```

---

## Step 7: Seed Initial Data (Optional)

To seed demo data:

```bash
cd backend
DATABASE_URL="your-neon-connection-string" npm run db:seed
```

Demo credentials:
- **Email**: `demo@moneytracker.com`
- **Password**: `Demo@123456`

---

## Keep Backend Awake (Prevent Cold Starts)

Render's free tier sleeps after 15 minutes of inactivity. To prevent this:

1. **Sign up** at [https://cron-job.org](https://cron-job.org) (free)

2. **Create a new cron job**:
   - URL: `https://your-api.onrender.com/health`
   - Interval: Every 10 minutes
   - Method: GET

This will ping your backend regularly to keep it awake.

---

## Environment Variables Summary

### Backend (Render)

```env
NODE_ENV=production
PORT=4001
DATABASE_URL=postgresql://...@neon.tech/...?sslmode=require
REDIS_URL=redis://...@upstash.io:6379
JWT_SECRET=your-generated-secret
JWT_EXPIRES_IN=7d
CORS_ORIGIN=https://your-app.vercel.app
OPENAI_API_KEY=sk-proj-...
OPENAI_MODEL=gpt-4-turbo-preview
LOG_LEVEL=info
```

### Frontend (Vercel)

```env
NEXT_PUBLIC_API_URL=https://your-api.onrender.com
```

---

## Troubleshooting

### Backend not connecting to database
- Check if DATABASE_URL includes `?sslmode=require`
- Neon auto-suspends after 5min, first request may take ~2s to wake up
- Add `?connect_timeout=15` to connection string

### CORS errors
- Ensure `CORS_ORIGIN` matches your frontend URL exactly
- Include the protocol (`https://`)
- No trailing slash

### Redis connection issues
- Upstash free tier has 10k commands/day limit
- Check if REDIS_URL is correct
- Redis is optional - app works without it (no caching)

### Slow cold starts
- Render free tier sleeps after 15min
- First request after sleep takes ~30s
- Use cron-job.org to keep it awake

### OpenAI API errors
- Check if OPENAI_API_KEY is valid
- Verify you have API credits
- AI features are optional - app works without them

---

## Estimated Costs

| Service | Free Tier | Paid (if needed) |
|---------|-----------|------------------|
| Vercel | $0 | $20/month Pro |
| Render | $0 | $7/month Starter |
| Neon | $0 | $19/month Pro |
| Upstash | $0 | $10/month Pay-as-you-go |
| OpenAI | Pay-per-use | ~$0.01-0.03 per query |

**Total for hobby/personal use: $0** (excluding OpenAI API costs)

---

## Production Checklist

- [ ] PostgreSQL database created (Neon)
- [ ] Redis cache created (Upstash)
- [ ] Backend deployed (Render)
- [ ] Frontend deployed (Vercel)
- [ ] CORS_ORIGIN updated with frontend URL
- [ ] Database migrations run
- [ ] Health check cron job set up
- [ ] Test login/signup flow
- [ ] Test creating transactions
- [ ] Test AI assistant (if OpenAI configured)

---

## Support

If you encounter issues:
1. Check Render logs: Dashboard → Service → Logs
2. Check Vercel logs: Dashboard → Project → Functions
3. Check Neon logs: Dashboard → Project → Monitoring

Happy deploying! 🚀
