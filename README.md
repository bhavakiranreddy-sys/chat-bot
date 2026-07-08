# Aura - Premium AI Voice and Text Chatbot

Aura is a full-stack, voice-activated AI conversational chatbot. It features client-side Speech Recognition (speech-to-text) and Speech Synthesis (text-to-speech) utilizing the Web Speech API integrated with a Next.js 15 front-end, talking to a high-speed FastAPI backend powered by the Groq Llama 3 Completion API.

---

## 1. Project Directory Structure

```text
chat bot/
├── backend/
│   ├── app/
│   │   ├── services/
│   │   │   └── groq_service.py   # Groq SDK API connection & prompt formatting
│   │   ├── config.py             # Config settings loading environment variables
│   │   ├── main.py               # FastAPI router entry, CORS and endpoints
│   │   └── schemas.py            # Pydantic validation schemas
│   ├── .env                      # Local environment configurations (ignored by git)
│   ├── .env.example              # Blueprint configuration file
│   ├── Dockerfile                # Deployment container configuration
│   └── requirements.txt          # Python dependencies
│
└── frontend/
    ├── src/
    │   ├── app/
    │   │   ├── globals.css       # Audio equalizer animations & CSS styling
    │   │   ├── layout.tsx        # Next.js app wrapper & SEO metadata
    │   │   └── page.tsx          # Chat dashboard UI & state orchestration
    │   ├── hooks/
    │   │   ├── useSpeechRecognition.ts # Custom Speech-to-text browser wrapper
    │   │   └── useSpeechSynthesis.ts   # Custom Text-to-speech browser wrapper
    │   └── lib/
    │       └── api.ts            # Axios configuration & backend endpoints integration
    ├── .env.local                # Local API endpoint pointer (ignored by git)
    ├── .env.local.example        # Blueprint frontend configuration
    ├── next.config.ts            # Next.js custom settings
    ├── package.json              # Frontend dependency tracker
    └── tsconfig.json             # TypeScript configuration rules
```

---

## 2. Installation Commands

### Prerequisites
- [Node.js](https://nodejs.org/) (version 18.x or higher)
- [Python](https://www.python.org/) (version 3.10 or higher)
- [Groq API Key](https://console.groq.com/)

### Backend Setup
1. Navigate to the backend directory:
   ```bash
   cd backend
   ```
2. Create and activate a virtual environment:
   - **Windows**:
     ```bash
     python -m venv venv
     .\venv\Scripts\activate
     ```
   - **macOS/Linux**:
     ```bash
     python3 -m venv venv
     source venv/bin/activate
     ```
3. Install dependencies:
   ```bash
   pip install -r requirements.txt
   ```

### Frontend Setup
1. Navigate to the frontend directory:
   ```bash
   cd ../frontend
   ```
2. Install npm dependencies:
   ```bash
   npm install
   ```

---

## 3. Environment Variables

### Backend Configuration (`backend/.env`)
Create a `.env` file in the `backend/` folder and insert your Groq API key:
```env
# Get your API key from https://console.groq.com/
GROQ_API_KEY=gsk_your_actual_groq_api_key

# Server binding properties
PORT=8000
HOST=0.0.0.0

# Allowed client origins for CORS requests
CORS_ORIGINS=http://localhost:3000,http://127.0.0.1:3000,http://localhost:3001
```

### Frontend Configuration (`frontend/.env.local`)
Create a `.env.local` file in the `frontend/` folder to tell Next.js where the FastAPI backend is listening:
```env
# URL pointing to the FastAPI server
NEXT_PUBLIC_API_URL=http://localhost:8000
```

---

## 4. API Integration Details

The frontend connects to the backend over HTTP REST using Axios.
- **Health Check**: `GET /health` determines if the backend is reachable.
- **Chat completions**: `POST /api/chat` processes user queries.

### Request Body Format
```json
{
  "message": "Explain general relativity.",
  "history": [
    { "role": "user", "content": "Hello!" },
    { "role": "assistant", "content": "Hello! How can I help you today?" }
  ]
}
```

### Response Body Format
```json
{
  "reply": "General relativity is Einstein's theory that gravity is actually the bending of space and time caused by massive objects like planets and stars.",
  "success": true,
  "error": null
}
```

---

## 5. Running the Application Locally

For local development, you should run both servers simultaneously.

### 1. Launch FastAPI Backend
From the `backend/` folder, with virtual environment activated:
```bash
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```
The server will start at [http://localhost:8000](http://localhost:8000). You can visit [http://localhost:8000/docs](http://localhost:8000/docs) to view the interactive API swagger playground.

### 2. Launch Next.js Frontend
From the `frontend/` folder:
```bash
npm run dev
```
The developer server will boot up at [http://localhost:3000](http://localhost:3000). Open this address in your browser (preferably Google Chrome or Edge for full Web Speech support).

---

## 6. Deployment Guide

### Backend Deployment (Railway)
Railway is excellent for hosting Dockerized or Python applications.

1. **Prepare Repo**: Ensure your project is in a GitHub repository.
2. **Sign In**: Log in to [Railway.app](https://railway.app/).
3. **New Project**: Click **New Project** -> **Deploy from GitHub repo**. Select your repository.
4. **Subdirectory Selection**: Specify the root directory of the backend project as `backend` during setup, or let Railway auto-detect your `Dockerfile` inside the `backend` folder.
5. **Add Environment Variables**:
   Go to the **Variables** tab of the service on Railway and insert:
   - `GROQ_API_KEY`: Your Groq API Key.
   - `PORT`: `8000` (or leave it to let Railway allocate one automatically).
   - `CORS_ORIGINS`: Set to your deployed Vercel frontend URL (e.g. `https://your-app.vercel.app`).
6. **Deploy**: Railway builds the container using the provided `Dockerfile` and deploys it. You will get a public domain URL (e.g., `https://backend-production-xyz.up.railway.app`).

### Frontend Deployment (Vercel)
Vercel is the natural choice for Next.js deployments.

1. **Sign In**: Log in to [Vercel.com](https://vercel.com/).
2. **Add New Project**: Click **Add New** -> **Project** -> Import your GitHub repository.
3. **Configure Settings**:
   - **Framework Preset**: Next.js.
   - **Root Directory**: Select `frontend` as the root directory.
4. **Environment Variables**:
   Under the **Environment Variables** accordion, add:
   - Name: `NEXT_PUBLIC_API_URL`
   - Value: The public URL of your deployed Railway backend (e.g., `https://backend-production-xyz.up.railway.app`).
5. **Deploy**: Click **Deploy**. Vercel will build and serve your static and dynamic Next.js routes.
