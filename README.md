## SURYA Crop Recommendation System

### Frontend
- Open `index.html` directly in your browser (no build required).
- Smooth animations are handled by `assets/style.css` + `assets/app.js`.

### Backend (Node.js + Express)
```
cd server
npm install
npm run dev
```
- Health: GET `http://localhost:3000/health`
- Example analyze: POST `http://localhost:3000/api/analyze` with JSON `{ "n": 40, "p": 20, "k": 60, "ph": 6.5 }`
- Temporary storage:
  - Save: POST `http://localhost:3000/api/results` with body `{ n,p,k,ph,moist,ec,fertility, topCrops }`
  - List: GET `http://localhost:3000/api/results`
  - Note: This is in-memory only and resets on server restart. We'll replace with a real DB later.

### Frontend ↔ Backend
- The frontend shows API health in the footer when the backend is running.
- You can later wire the form submission to POST to `/api/analyze` for server-side processing and DB persistence.


