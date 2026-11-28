# PROJECT ECHO 2.0

**Campus infrastructure intelligence, built around reports people can act on.**

New here? Start with the [step-by-step setup guide](START_HERE.md).

ECHO keeps every report visible, then looks for groups that may share a category, building, and time window. It shows the evidence behind each priority score and labels historical trends as estimates. A match is a lead for staff review, not proof of a common root cause.

The attached brief describes the product direction, not a real campus dataset. The starter reports included here are synthetic and marked as demo data.

## Run the app locally

You need Node.js 20+ and Python 3.11+.

1. Install the frontend packages: `npm install`
2. Install backend packages for local development: `python -m pip install -r requirements-local.txt`
3. Start the API in one terminal: `python -m uvicorn main:app --reload --port 8000`
4. Start the frontend in a second terminal: `npm run dev`
5. Open `http://localhost:5173`.

The local API creates `data/echo.db` and inserts synthetic campus reports the first time it runs. To rebuild the static frontend, run `npm run build`. The FastAPI app then serves the static files from `frontend/dist` as well as its API routes.

## Deploy on Vercel and share reports across devices

This project is configured as one Vercel app: Vite builds the React frontend, FastAPI serves the API, and FastAPI's mounted static files serve the built frontend. The root `main.py` exports the FastAPI app. Vercel installs the Python packages from `requirements.txt` automatically; the build command installs the Node packages and creates the React build. `requirements-local.txt` adds Uvicorn for running the API on your computer.

For a shared workspace, configure a Firestore database before the first public deployment:

1. Create a Firebase project and enable Cloud Firestore.
2. Create a service account with only the Firestore access this demo needs, then copy its JSON key into a secure password manager temporarily.
3. In Vercel, set the project framework to **FastAPI** and connect the GitHub repository, or deploy the project folder with the Vercel CLI.
4. In **Vercel → Project Settings → Environment Variables**, set `FIREBASE_PROJECT_ID`, `FIREBASE_SERVICE_ACCOUNT_JSON`, and a long random `ECHO_ADMIN_KEY` for Production and Preview.
5. Add `LLM_API_KEY` only if you want optional API-generated explanations. `LLM_BASE_URL` and `LLM_MODEL` can select another OpenAI-compatible endpoint and model.
6. Deploy or redeploy. Open `/api/health`; it should report `"storage": "firestore"`.

Vercel's Python build installs packages listed in `requirements.txt`; the frontend packages are listed in `package.json`. `vercel.json` runs `npm install && npm run build`. Leave Vercel's custom **Install Command** blank so the Python runtime can package and optimize its dependencies.

Once Firestore is configured, every device on the same deployment reads and writes the same reports. The interface refreshes about every 10 seconds. No names or contact details are requested. Status updates require the campus admin code; ECHO prompts for it and keeps it in session storage for that browser tab.

The live site is [echo-campus-intelligence.vercel.app](https://echo-campus-intelligence.vercel.app). Use `/api/health` to confirm that the shared app is connected to Firestore.

## What the separate code areas do

| Area | Main files | Purpose |
|---|---|---|
| Frontend | `frontend/src/App.jsx`, `styles.css`, `api.js` | Responsive dashboard, report form, filters, charts, incident detail drawer, and API calls |
| Backend | `backend/main.py`, `store.py`, `schemas.py` | FastAPI routes, input validation, Firestore/SQLite storage, status updates, and dashboard response |
| NLP | `nlp/classification.py`, `similarity.py` | Auto category rules and TF-IDF text similarity; optional Sentence Transformers adapter |
| ML | `ml/clustering.py`, `priority.py`, `trends.py` | DBSCAN grouping, explainable weighted priority, and guarded 30-day trend summaries |
| LLM | `llm/insights.py` | Optional short explanations from aggregate incident facts; safe local explanation when no key is set |
| Hosting | `main.py`, `vercel.json`, `requirements.txt` | Vercel FastAPI entry point, frontend build, and Python dependencies |

### NLP and ML scope

- The default text matcher uses scikit-learn TF-IDF with word and two-word features. That is a useful deploy-safe baseline, but it does not understand all paraphrases. Optional Sentence Transformers can be enabled locally with `requirements-advanced.txt` and `ECHO_NLP_MODEL`; that extra model is intentionally not included in a small Vercel function bundle.
- DBSCAN uses a composite distance: 50% text similarity, 20% category match, 20% building/area match, and 10% time proximity. Noise points stay visible as their own issues.
- The priority score starts with severity 35%, report count 25%, earlier reporting dates 20%, time open 10%, and core-system category 10%. These are transparent hackathon assumptions, not trained or validated weights. Report count is only a proxy for reach.
- The trend view compares the last 15 days with the prior 15 days. It shows a directional signal only after at least 8 reports span at least 14 days. It measures reports received; it does not predict equipment failure.
- LLM explanations use incident title, category, location, report count, scoring reasons, and an aggregate trend note. Raw report text and attached images are not sent to the LLM endpoint.
- Image upload is supported as compressed evidence. ECHO does not run image recognition in this version.

## API overview

| Method | Route | Purpose |
|---|---|---|
| `GET` | `/api/health` | Storage and refresh status |
| `GET` | `/api/dashboard` | Reports, incidents, metrics, and trend summary |
| `POST` | `/api/reports` | Add an anonymous report |
| `GET` | `/api/reports/{id}/image` | Retrieve attached image evidence |
| `PATCH` | `/api/incidents/{id}/status` | Update a whole incident group (admin code required in public deployments) |
| `POST` | `/api/incidents/{id}/insight` | Generate an aggregate incident explanation |
| `GET` | `/docs` | FastAPI interactive API documentation |

## Hackathon demo flow

1. Open the Overview and explain that the sample records are synthetic.
2. Point to the AB2 network reports. ECHO groups reports that overlap in wording, location, and time.
3. Open the incident to show the relationship score definition and all weighted priority factors.
4. Compare it with a single projector report and the library water reports.
5. Open Trends and explain the 8-report / 14-day guardrail and report-based forecast caveat.
6. Submit one report from a phone and refresh the shared deployment on another device to show the common Firestore feed.
7. Generate a local explanation. Add an LLM API key only if a live external explanation is needed.

For an honest model evaluation, label report pairs as related/not related and measure precision, recall, F1, and processing time. Compare the TF-IDF baseline with a sentence-transformer model before describing the model as improved.

## Safety and demo data

The app asks reporters not to include names, contact details, faces, or personal information. Do not use real student details in a public hackathon deployment. Admin status updates have a separate access code, while report submission is public so the demo is easy to try. Add campus sign-in, access controls, a retention policy, and a review workflow before using this with real campus data.
