# Higher Studies Assistant


A strict two-tier application for managing graduate exam preparation, university admissions deadlines, and study resources.


**Frontend (src/):** UI-only React + TypeScript + Vite + Tailwind CSS dashboard with a collapsible chat sidebar and light/dark themes.
**Backend (backend/):** Python FastAPI API with SQLAlchemy ORM, business logic, deadline status classification, and AI agent orchestration (google-genai SDK).
**Database (schema.sql):** Normalized PostgreSQL database storing student profiles, learning records, admissions applications, checklists, and resources.


---


## 1. What You Need Before Running


Install these tools and credentials on your machine:


| Requirement | Version / Details | Check Command |
| :--- | :--- | :--- |
| **Python** | 3.11 or newer | macOS: python3 --version · Windows: python --version |
| **Node.js & npm** | Node 20 or newer | node -v && npm -v |
| **PostgreSQL & psql CLI** | PostgreSQL 15 or newer | psql --version |
| **Gemini API Key** | From Google AI Studio | Set in .env as GEMINI_API_KEY |


 **Tip:** Make sure PostgreSQL's bin directory is added to your system PATH so the psql command works in Terminal / PowerShell.


---


## 2. Environment Variables Setup


Create a local .env file from .env.example:
**macOS:**
     
bash
     cp .env.example .env
     
**Windows (PowerShell):**
     
powershell
     Copy-Item .env.example .env
     


2. Open .env and replace every <placeholder> with your real values:
   
env
   # Required: Gemini API key used by the Python backend AI agents
   GEMINI_API_KEY=<your_gemini_api_key>


   # Required: PostgreSQL connection URI (replace user, password, host, port, and db name)
   DATABASE_URL=postgresql://<DB_USER>:<DB_PASSWORD>@<DB_HOST>:<DB_PORT>/<DB_NAME>


   # Optional individual DB placeholders (fill in only if your .env.example includes them)
   DB_HOST=localhost
   DB_PORT=5432
   DB_USER=<your_db_user>
   DB_PASSWORD=<your_db_password>
   DB_NAME=<your_database_name>
   


3. **Security note:** Never commit .env to Git (.env is excluded in .gitignore) and never hardcode credentials or API keys in source files. If your password contains special characters (like @, :, #, /, or ?), URL-encode them in DATABASE_URL.


---


## 3. Running on macOS (Terminal)


### Step A — Start PostgreSQL & create database (if needed)
bash
# Start local PostgreSQL installed via Homebrew (skip if using Postgres.app or a hosted DB)
brew services start postgresql


# Optional: create the database if it does not exist yet
createdb <your_database_name>


### Step B — Terminal 1: Python Backend (FastAPI)
bash
# Go to the project root (keep quotes if the folder path has spaces or parentheses)
cd "/path/to/higher-studies-assistant"


# Create and activate virtual environment
python3 -m venv .venv
source .venv/bin/activate


# Install Python dependencies
pip install -r requirements.txt


# Load environment variables from .env
set -a && source .env && set +a


# Apply database schema (safe to re-run)
psql "$DATABASE_URL" -f schema.sql


# Optional: seed the demo student (Maya Lin) with all 4 deadline status colors
psql "$DATABASE_URL" -f seed_demo_student.sql


# Start FastAPI backend on port 8000
uvicorn backend.main:app --reload --host 127.0.0.1 --port 8000


### Step C — Terminal 2: React Frontend (Vite)
bash
cd "/path/to/higher-studies-assistant"


# Install Node dependencies (first time only)
npm install


# Start Vite dev server
npm run dev


---


## 4. Running on Windows (PowerShell)


### Step A — Start PostgreSQL & create database (if needed)
Open **PowerShell** (run as Administrator only if starting the Windows service fails):
powershell
# Start local PostgreSQL Windows service (skip if using a hosted DB)
Start-Service postgresql*


# Optional: create the database if it does not exist yet (replace <your_db_user> and <your_database_name>)
createdb -U <your_db_user> <your_database_name>


### Step B — PowerShell Window 1: Python Backend (FastAPI)
powershell
# Go to the project root
cd "C:\path\to\higher-studies-assistant"


# Create and activate virtual environment
python -m venv .venv
.\.venv\Scripts\Activate.ps1


# If PowerShell blocks script activation, run this once and activate again:
# Set-ExecutionPolicy -Scope CurrentUser RemoteSigned


# Install Python dependencies
pip install -r requirements.txt


# Load .env variables into this PowerShell session
Get-Content .env | ForEach-Object {
  if ($_ -match '^\s*([^#][^=]+)=(.*)$') {
    [System.Environment]::SetEnvironmentVariable($matches[1].Trim(), $matches[2].Trim(), 'Process')
  }
}


# Apply database schema (safe to re-run)
psql "$env:DATABASE_URL" -f schema.sql


# Optional: seed the demo student (Maya Lin) with all 4 deadline status colors
psql "$env:DATABASE_URL" -f seed_demo_student.sql


# Start FastAPI backend on port 8000
uvicorn backend.main:app --reload --host 127.0.0.1 --port 8000


### Step C — PowerShell Window 2: React Frontend (Vite)
powershell
cd "C:\path\to\higher-studies-assistant"


# Install Node dependencies (first time only)
npm install


# Start Vite dev server
npm run dev


---


## 5. Open the Application


**Frontend:** Open the URL printed by Vite (typically http://localhost:3000 or http://localhost:5173).
**Backend API:** http://127.0.0.1:8000
**Swagger API Docs:** http://127.0.0.1:8000/docs


Vite automatically proxies /api/* requests to the Python backend on port 8000.


---


## 6. Stopping the Application


Press **Ctrl + C** in both Terminal / PowerShell windows.
Type deactivate in Terminal 1 to exit .venv.
Optional — stop local PostgreSQL:
**macOS:** brew services stop postgresql
**Windows (PowerShell):** Stop-Service postgresql*


---


## 7. Project Structure
text
.
├── backend/                # FastAPI routes, SQLAlchemy models, AI agents, domain logic
├── src/
│   ├── components/         # UI-only React components (Header, Tabs, Chart, Chat)
│   ├── App.tsx             # App shell, REST API wiring, field normalizer
│   └── main.tsx            # Frontend entry point
├── schema.sql              # Normalized PostgreSQL schema DDL
├── seed_demo_student.sql   # Optional idempotent demo student seed (Maya Lin)
├── requirements.txt        # Pinned Python dependencies
├── package.json            # Node/Vite dependencies and scripts
├── vite.config.ts          # Vite configuration and /api proxy
├── .env.example            # Environment variable placeholder template
└── README.md               # Setup and run guide


---


## 8. Key Features & Behavior


**Strict Two-Tier Architecture:** All AI calls, prompts, business rules, and SQL persistence live in the Python backend.
**Fresh Chat Sessions:** Chat history is never persisted or replayed—reloading the page, restarting the server, switching students, or resetting always opens an empty session with a new session_id.
**Collapsible Chat Sidebar:** Open/close the assistant sidebar from the top header button or the floating right-edge tab.
**Interactive Pie Chart (Home Tab):** Hover slices for counts/percentages and click to filter the deadlines table:
**Red (#EF4444):** Overdue / Missed
**Orange-Red (#F97316):** Pending (nearing deadline, 0–30 days)
**Yellow-Green (#84CC16):** Pending (plenty of time, > 30 days)
**Green (#22C55E):** Completed
**Tab Overviews & Full CRUD:** Learning, Admissions, and Resources tabs each include a top Overview section and full create/edit/delete persisted in PostgreSQL.
**Zero Toast Notifications:** All dashboard cards, tables, and charts update reactively without toast popups or banners.
**Theme Persistence:** Only light/dark mode preference is stored in localStorage.


---


## 9. Troubleshooting


**psql: command not found:** Install PostgreSQL CLI tools or add PostgreSQL's bin folder to your PATH (then restart your terminal).
**Database connection refused:** Ensure PostgreSQL is running, .env is loaded in your current shell, and DATABASE_URL matches your host, port, username, password, and database name.
**422 Unprocessable Entity on /api/chat:** Confirm the frontend sends session_id, student_id, message, and history matching backend/schemas.py. Inspect exact validation details in **DevTools → Network → chat → Response**.
**Null value error on created_at / updated_at when seeding:** Use the latest seed_demo_student.sql, which passes NOW() explicitly for timestamp columns.
**PowerShell activation blocked on Windows:** Run Set-ExecutionPolicy -Scope CurrentUser RemoteSigned once, then run .\.venv\Scripts\Activate.ps1.
**Paths with spaces or parentheses:** Always wrap directory paths in double quotes ("...") when running cd.