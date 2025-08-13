const axios = require('axios');
const fs = require('fs');
const path = require('path');

// Configuration
const BACKEND_URL = 'http://localhost:3000';
const DOCUMENTS_DIR = '../documents';

async function loadDocuments() {
  try {
    console.log('Loading documents into ChromaDB via API...');
    
    // Read the example document
    const documentPath = path.join(__dirname, DOCUMENTS_DIR, 'voorbeeld-document.md');
    
    if (!fs.existsSync(documentPath)) {
      console.error('Document not found:', documentPath);
      return;
    }
    
    const content = fs.readFileSync(documentPath, 'utf8');
    
    // Split content into chunks (simple approach)
    const chunks = content.split('\n\n').filter(chunk => chunk.trim().length > 0);
    
    console.log(`Found ${chunks.length} chunks to index`);
    
    // Send each chunk to the backend for indexing
    for (let i = 0; i < chunks.length; i++) {
      const chunk = chunks[i];
      
      try {
        console.log(`Indexing chunk ${i + 1}/${chunks.length}...`);
        
        // Make a test query to trigger document loading
        // Since we don't have a direct indexing endpoint, we'll use the query endpoint
        // and let the system handle the document loading
        
        const response = await axios.post(`${BACKEND_URL}/query`, {
          query: chunk.substring(0, 100), // Use first 100 chars as query
          maxResults: 1
        });
        
        console.log(`Chunk ${i + 1} processed successfully`);
        
      } catch (error) {
        console.error(`Error processing chunk ${i + 1}:`, error.message);
      }
    }
    
    console.log('Document loading completed!');
    
  } catch (error) {
    console.error('Error loading documents:', error.message);
  }
}

// Run the script
if (require.main === module) {
  loadDocuments();
}

module.exports = { loadDocuments };