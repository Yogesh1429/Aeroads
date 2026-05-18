# FIDS AdSlot Full Stack Demo With Upload

This package includes:
- `ml-python`
- `backend-node`
- `frontend-react`

## Run order

### 1) Python ML service
```bash
cd ml-python
py -3.12 -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

### 2) Node backend
```bash
cd backend-node
npm install
npm run dev
```

### 3) React frontend
```bash
cd frontend-react
npm install
npm run dev
```

Then open:
`http://localhost:5173`

## Upload support
- Upload images and videos from the UI
- Files are stored in `backend-node/uploads`
- Uploaded metadata is stored in `backend-node/src/data/uploadedCampaigns.json`
