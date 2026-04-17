# 🛡️ GigRakshak — Parametric Income Insurance for Gig Workers

> **Team TrailBytes · DEVTrails 2026 · Powered by Guidewire**

GigRakshak is an AI-powered parametric insurance platform that protects gig delivery workers (Swiggy, Zomato, Zepto, Blinkit) from income loss caused by weather events, pollution, and civic disruptions — with **automatic payouts, no claim forms, no waiting.**

---

## 🌐 Live Demo

| | Link |
|---|---|
| 🚀 **Live App** | **https://gigshield-frontend-sh-v3-final.onrender.com** |
| 🔧 **Backend API** | https://gigshield-backend-p3-v3-final-sh.onrender.com/api/health |
| 📂 **GitHub Repo** | https://github.com/shruthanaj/Trailbytes |

> ⚠️ Hosted on Render free tier — first load may take **30–50 seconds** to wake up. After that, it's fast!

---

## 🔑 Demo Credentials

| Role | Login | Password |
|---|---|---|
| 👷 Gig Worker | Phone: `9876543210` | `demo123` |
| 🔐 Admin | Email: `admin@gigrakshak.com` | `admin123` |

---

## ✨ Key Features

| Feature | Status |
|---|---|
| Worker registration with AI-priced premium quote | ✅ |
| Dynamic premium — Zone × Platform × Experience + GST | ✅ |
| 6 parametric triggers (Rain, Heat, AQI, Flood, Curfew, Cyclone) | ✅ |
| Real-time Composite Disruption Score (CDS) | ✅ |
| Auto-claim filing when thresholds are crossed | ✅ |
| 5-check AI fraud detection engine | ✅ |
| 24hr same-trigger cooldown (no bypass) | ✅ |
| Max 3 paid claims/week cap (enforced) | ✅ |
| UPI payout simulation | ✅ |
| Standard insurance exclusions | ✅ |
| Separate Admin portal at `/admin` | ✅ |
| Admin approve/reject held claims | ✅ |
| Loss ratio & zone heatmap analytics | ✅ |

---

## 🎯 How It Works

1. **Worker registers** → AI calculates weekly premium based on zone flood risk, platform, and years of experience
2. **Policy activates** → worker is covered for 6 parametric triggers for 7 days
3. **Disruption occurs** → system detects threshold breach (e.g. rainfall ≥ 64.5mm/hr)
4. **Claim auto-filed** → fraud engine runs 5 checks in milliseconds
5. **Payout sent to UPI** → worker receives compensation within minutes — no forms, no calls

---

## 🗂️ Demo Flow

### Worker App — https://gigshield-frontend-sh-v3-final.onrender.com
1. Login with demo credentials → you're **Arjun Kumar, Swiggy, Velachery**
2. **Dashboard** → Click any "Simulate Disruption" button → watch CDS jump to RED
3. **My Policy** → See AI premium breakdown, 6 triggers, standard exclusions
4. **Claims** → Select trigger → Click "File Parametric Claim" → Fraud engine runs 5 checks → Paid to UPI instantly
5. Try filing same trigger again → 24hr cooldown blocks it
6. After 3 paid claims → weekly cap is enforced

### Admin Portal — /admin route
1. Navigate to the app → click Admin login
2. Login with `admin@gigrakshak.com` / `admin123`
3. View all workers, policies, and claims across the platform
4. Approve/Reject flagged claims
5. View loss ratio, zone heatmap, fraud analytics

---

## 🏗️ Architecture

```
gigrakshak/
├── frontend/          # React.js app (port 3000)
│   ├── src/
│   │   ├── pages/     # Login, Dashboard, Policy, Claims, Register, Admin
│   │   ├── context/   # AuthContext (JWT)
│   │   └── api.js     # Axios API client
│   └── package.json
│
└── backend/           # Node.js + Express API (port 5000)
    ├── routes/        # auth, policies, disruptions, admin
    ├── middleware/    # JWT auth middleware
    ├── data/          # In-memory DB + seed data
    └── server.js
```

### Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React.js, CSS3, Axios |
| Backend | Node.js, Express.js |
| Auth | JWT + bcrypt |
| Database | In-memory (demo mode — resets on restart) |
| Deployment | Render (backend) + Render Static Site (frontend) |
| Version Control | GitHub |

---

## 🚀 Run Locally

**Windows:**
```bash
# Double-click START_WINDOWS.bat
# OR run manually:

# Terminal 1 — Backend
cd backend
npm install
node server.js

# Terminal 2 — Frontend
cd frontend
npm install
npm start
```

**Mac/Linux:**
```bash
chmod +x start.sh && ./start.sh
```

Then open **http://localhost:3000**

---

## ⚡ Parametric Triggers & Payouts

| Trigger | Threshold | Payout |
|---|---|---|
| 🌧️ Heavy Rainfall | ≥ 64.5 mm/hr | 80% of daily coverage |
| 🌡️ Extreme Heat | ≥ 42°C | 60% of daily coverage |
| 😷 Severe Air Pollution | AQI ≥ 300 | 50% of daily coverage |
| 🌊 Flood Alert | Official IMD alert | 100% of daily coverage |
| 🚫 Curfew / Strike | Official alert | 100% of daily coverage |
| 🌀 Cyclone Warning | IMD cyclone alert | 100% of daily coverage |

---

## ❌ Standard Exclusions

War/Terrorism · Pandemic (declared) · Nuclear Events · Vehicle Repairs · Health/Life/Accidents

---

*Built with ❤️ by Team TrailBytes for DEVTrails 2026 · Guidewire Hackathon*
