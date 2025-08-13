# RAG System - Retrieval-Augmented Generation

Een volledig werkend RAG (Retrieval-Augmented Generation) systeem gebouwd met Angular frontend en Node.js backend. Het systeem stelt gebruikers in staat om vragen te stellen die beantwoord worden op basis van geïndexeerde documenten.

## 🚀 Functies

- **Angular Frontend** met Angular Material UI
- **Node.js Backend** met Express
- **OpenAI integratie** voor embeddings en text generation
- **ChromaDB** vector database voor document opslag
- **Document indexering** voor .txt, .md en .pdf bestanden
- **Real-time query processing**
- **Responsive design** voor desktop en mobiel
- **Error handling** en logging

## 📋 Vereisten

- Node.js (versie 18 of hoger)
- npm (versie 8 of hoger)
- OpenAI API key
- ChromaDB server (lokaal of remote)

## 🛠️ Installatie

### 1. Project klonen en dependencies installeren

```bash
# Kloon het project
git clone <repository-url>
cd RAGS

# Installeer alle dependencies (root, frontend en backend)
npm run install-all
```

### 2. ChromaDB opzetten

#### Optie A: Docker (Aanbevolen)
```bash
docker run -p 8000:8000 chromadb/chroma
```

#### Optie B: Python installatie
```bash
pip install chromadb
chroma run --host localhost --port 8000
```

### 3. Backend configureren

```bash
# Ga naar backend directory
cd backend

# Kopieer environment template
copy .env.example .env

# Bewerk .env bestand met jouw configuratie
```

**Vul de volgende waarden in je `.env` bestand:**

```env
# OpenAI Configuration
OPENAI_API_KEY=sk-your-openai-api-key-here

# Chroma Database Configuration
CHROMA_URL=http://localhost:8000

# Server Configuration
PORT=3000
NODE_ENV=development

# Frontend Configuration
FRONTEND_URL=http://localhost:4200

# Logging
LOG_LEVEL=info
```

### 4. Documenten voorbereiden

```bash
# Maak documents directory aan
mkdir backend/documents

# Plaats je .txt, .md of .pdf bestanden in deze map
# Bijvoorbeeld:
# backend/documents/
#   ├── document1.txt
#   ├── guide.md
#   └── manual.pdf
```

### 5. Documenten indexeren

```bash
# Ga naar backend directory
cd backend

# Indexeer alle documenten
npm run index-docs

# Of indexeer een specifiek bestand
node scripts/indexDocuments.js --file "path/to/document.txt"

# Om de collectie te legen en opnieuw te indexeren
node scripts/indexDocuments.js --clear
```

## 🚀 Applicatie starten

### Ontwikkeling (beide servers tegelijk)
```bash
# Vanuit root directory
npm run dev
```

Dit start:
- Backend server op http://localhost:3000
- Frontend server op http://localhost:4200

### Handmatig starten

#### Backend
```bash
cd backend
npm run dev
```

#### Frontend
```bash
cd frontend
npm start
```

## 📖 Gebruik

1. **Open de applicatie** in je browser: http://localhost:4200

2. **Stel een vraag** in het invoerveld

3. **Klik op "Verstuur"** om je vraag te verzenden

4. **Bekijk het antwoord** dat gebaseerd is op je geïndexeerde documenten

### Voorbeeld vragen
- "Wat is de hoofdinhoud van document X?"
- "Hoe werkt functie Y volgens de documentatie?"
- "Wat zijn de belangrijkste punten over onderwerp Z?"

## 🏗️ Projectstructuur

```
RAGS/
├── package.json                 # Root package.json voor scripts
├── README.md                    # Deze documentatie
├── backend/                     # Node.js backend
│   ├── package.json
│   ├── server.js               # Express server
│   ├── .env.example            # Environment template
│   ├── scripts/
│   │   └── indexDocuments.js   # Document indexering script
│   ├── documents/              # Map voor te indexeren documenten
│   └── logs/                   # Log bestanden
└── frontend/                   # Angular frontend
    ├── package.json
    ├── angular.json
    ├── src/
    │   ├── app/
    │   │   ├── components/
    │   │   │   ├── query/      # Query component
    │   │   │   └── response/   # Response component
    │   │   ├── services/
    │   │   │   └── rag.service.ts
    │   │   └── app.module.ts
    │   └── environments/
    └── dist/                   # Build output
```

## 🔧 API Endpoints

### Backend API

- `GET /health` - Health check
- `POST /query` - Verstuur een vraag
- `GET /collection-info` - Krijg informatie over de vector database

#### Query Request
```json
{
  "question": "Wat is de hoofdstad van Nederland?"
}
```

#### Query Response
```json
{
  "question": "Wat is de hoofdstad van Nederland?",
  "answer": "De hoofdstad van Nederland is Amsterdam...",
  "context": "Context gevonden",
  "timestamp": "2024-01-01T12:00:00.000Z"
}
```

## 🔍 Troubleshooting

### Veelvoorkomende problemen

#### 1. "Kan geen verbinding maken met de server"
- Controleer of de backend server draait op poort 3000
- Controleer of CORS correct is geconfigureerd

#### 2. "OpenAI API fout"
- Controleer of je OpenAI API key correct is ingesteld
- Controleer of je voldoende credits hebt

#### 3. "ChromaDB verbindingsfout"
- Controleer of ChromaDB server draait op poort 8000
- Controleer de CHROMA_URL in je .env bestand

#### 4. "Geen documenten gevonden"
- Controleer of documenten in de juiste map staan (`backend/documents/`)
- Voer het indexeer script opnieuw uit

### Logs bekijken

```bash
# Backend logs
tail -f backend/logs/combined.log

# Error logs
tail -f backend/logs/error.log
```

## 🚀 Productie Deployment

### Frontend build
```bash
cd frontend
npm run build
```

### Backend productie
```bash
cd backend
NODE_ENV=production npm start
```

### Environment variabelen voor productie
- Update `FRONTEND_URL` naar je productie frontend URL
- Update `CHROMA_URL` naar je productie ChromaDB instance
- Zet `NODE_ENV=production`

## 🤝 Bijdragen

1. Fork het project
2. Maak een feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit je wijzigingen (`git commit -m 'Add some AmazingFeature'`)
4. Push naar de branch (`git push origin feature/AmazingFeature`)
5. Open een Pull Request

## 📝 Licentie

Dit project is gelicenseerd onder de MIT License.

## 🆘 Support

Voor vragen of problemen, open een issue in de GitHub repository.

---

**Gemaakt met ❤️ voor de AI community**