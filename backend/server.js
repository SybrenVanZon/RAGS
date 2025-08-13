const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const axios = require('axios');
const winston = require('winston');

// Load environment variables
dotenv.config();

// Initialize logger
const logger = winston.createLogger({
  level: 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.json()
  ),
  transports: [
    new winston.transports.File({ filename: 'logs/error.log', level: 'error' }),
    new winston.transports.File({ filename: 'logs/combined.log' }),
    new winston.transports.Console({
      format: winston.format.simple()
    })
  ]
});

// Initialize Express app
const app = express();
const PORT = process.env.PORT || 3000;

// Ollama configuration
const OLLAMA_BASE_URL = process.env.OLLAMA_URL || 'http://localhost:11434';
const OLLAMA_MODEL = process.env.OLLAMA_MODEL || 'llama3.2';
const OLLAMA_EMBEDDING_MODEL = process.env.OLLAMA_EMBEDDING_MODEL || 'nomic-embed-text';

// Simple in-memory document store
let documentStore = [];
let isDocumentsLoaded = false;

// Function to load documents into memory
async function loadDocumentsIntoMemory() {
  try {
    const fs = require('fs');
    const path = require('path');
    const pdfParse = require('pdf-parse');
    
    const documentsDir = path.join(__dirname, 'documents');
    
    if (!fs.existsSync(documentsDir)) {
      logger.error('Documents directory niet gevonden:', documentsDir);
      return;
    }
    
    const files = fs.readdirSync(documentsDir);
    let allChunks = [];
    let chunkIndex = 0;
    
    for (const file of files) {
      if (file === '.gitkeep') continue;
      
      const filePath = path.join(documentsDir, file);
      const fileExt = path.extname(file).toLowerCase();
      
      try {
        let content = '';
        
        if (fileExt === '.md' || fileExt === '.txt') {
          content = fs.readFileSync(filePath, 'utf8');
        } else if (fileExt === '.pdf') {
          const dataBuffer = fs.readFileSync(filePath);
          const pdfData = await pdfParse(dataBuffer);
          content = pdfData.text;
        } else {
          logger.warn(`Bestandstype ${fileExt} wordt niet ondersteund: ${file}`);
          continue;
        }
        
        // Split content into chunks
        const chunks = content.split('\n\n').filter(chunk => chunk.trim().length > 0);
        
        // Add chunks to store
        const fileChunks = chunks.map((chunk, index) => ({
          id: `doc_${chunkIndex++}`,
          content: chunk,
          source: file,
          chunk_id: index
        }));
        
        allChunks = allChunks.concat(fileChunks);
        logger.info(`${chunks.length} chunks geladen uit ${file}`);
        
      } catch (error) {
        logger.error(`Fout bij laden van ${file}:`, error.message);
      }
    }
    
    documentStore = allChunks;
    isDocumentsLoaded = true;
    logger.info(`Totaal ${allChunks.length} documenten geladen in geheugen uit ${files.length - 1} bestanden`);
    
  } catch (error) {
    logger.error('Fout bij laden documenten in geheugen:', error);
  }
}

// Middleware
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:4200',
  credentials: true
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ status: 'OK', timestamp: new Date().toISOString() });
});

// Query endpoint for RAG
app.post('/query', async (req, res) => {
  try {
    const { question } = req.body;
    
    if (!question) {
      return res.status(400).json({ error: 'Vraag is verplicht' });
    }

    logger.info(`Ontvangen vraag: ${question}`);

    // Load documents if not already loaded
    if (!isDocumentsLoaded) {
      await loadDocumentsIntoMemory();
    }

    // Simple text search in document store
    const questionLower = question.toLowerCase();
    const relevantChunks = documentStore.filter(chunk => {
      const chunkLower = chunk.content.toLowerCase();
      // Direct match for the full question
      if (chunkLower.includes(questionLower)) {
        return true;
      }
      // Match individual words (including short important ones like "RAG")
      return questionLower.split(' ').some(word => {
        word = word.trim();
        // Include important short terms and longer words
        return (word.length >= 2 && ['rag', 'ai', 'llm', 'gpt'].includes(word)) ||
               (word.length > 3 && chunkLower.includes(word));
      });
    });
    
    logger.info(`Gevonden ${relevantChunks.length} relevante chunks voor vraag: ${question}`);

    // Extract relevant context
    const context = relevantChunks.slice(0, 3).map(chunk => chunk.content).join('\n\n');
    
    logger.info(`Context voor vraag "${question}": ${context.substring(0, 200)}...`);

    // Generate response using OpenAI with context
    const prompt = `Context: ${context}\n\nVraag: ${question}\n\nGeef een uitgebreid antwoord op basis van de gegeven context. Als de context niet voldoende informatie bevat, geef dit dan aan.`;
    
    const completion = await axios.post(`${OLLAMA_BASE_URL}/api/generate`, {
      model: OLLAMA_MODEL,
      prompt: prompt,
      stream: false
    }, {
      timeout: 120000 // 2 minutes timeout
    });

    const answer = completion.data.response;
    
    logger.info(`Antwoord gegenereerd voor vraag: ${question}`);
    
    res.json({
      question,
      answer,
      context: context ? 'Context gevonden' : 'Geen relevante context gevonden',
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    logger.error('Fout bij verwerken van vraag:', error);
    res.status(500).json({ 
      error: 'Er is een fout opgetreden bij het verwerken van uw vraag',
      details: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// Load documents endpoint
app.post('/load-documents', async (req, res) => {
  try {
    await loadDocumentsIntoMemory();
    
    res.json({ 
      message: `${documentStore.length} documenten succesvol geladen`,
      chunks: documentStore.length
    });
    
  } catch (error) {
    logger.error('Fout bij laden documenten:', error);
    res.status(500).json({ error: 'Kon documenten niet laden', details: error.message });
  }
});

// Get collection info
app.get('/collection-info', async (req, res) => {
  try {
    res.json({ 
      documentsLoaded: isDocumentsLoaded,
      totalChunks: documentStore.length,
      documents: documentStore.map(doc => ({
        id: doc.id,
        source: doc.source,
        preview: doc.content.substring(0, 100) + '...'
      }))
    });
  } catch (error) {
    logger.error('Fout bij ophalen collectie info:', error);
    res.status(500).json({ error: 'Kon collectie informatie niet ophalen' });
  }
});

// Error handling middleware
app.use((err, req, res, next) => {
  logger.error('Onverwachte fout:', err);
  res.status(500).json({ error: 'Er is een onverwachte fout opgetreden' });
});

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({ error: 'Endpoint niet gevonden' });
});

// Start server
app.listen(PORT, () => {
  logger.info(`Server draait op poort ${PORT}`);
  console.log(`🚀 RAG Backend server draait op http://localhost:${PORT}`);
});

module.exports = app;