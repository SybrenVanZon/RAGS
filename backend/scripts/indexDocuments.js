const fs = require('fs-extra');
const path = require('path');
const dotenv = require('dotenv');
const { OpenAI } = require('openai');
const { ChromaClient } = require('chromadb');
const pdfParse = require('pdf-parse');
const winston = require('winston');

// Load environment variables
dotenv.config();

// Initialize logger
const logger = winston.createLogger({
  level: 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.simple()
  ),
  transports: [
    new winston.transports.Console(),
    new winston.transports.File({ filename: 'logs/indexing.log' })
  ]
});

// Initialize OpenAI
const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

// Initialize Chroma client
const chroma = new ChromaClient({
  path: process.env.CHROMA_URL || 'http://localhost:8000'
});

class DocumentIndexer {
  constructor() {
    this.documentsPath = path.join(__dirname, '../documents');
    this.chunkSize = 1000; // Characters per chunk
    this.chunkOverlap = 200; // Overlap between chunks
  }

  async initialize() {
    try {
      // Ensure documents directory exists
      await fs.ensureDir(this.documentsPath);
      
      // Create or get collection
      try {
        this.collection = await chroma.getCollection({ name: process.env.COLLECTION_NAME || 'rag_documents' });
        logger.info('Bestaande collectie gevonden');
      } catch (error) {
        this.collection = await chroma.createCollection({ name: process.env.COLLECTION_NAME || 'rag_documents' });
        logger.info('Nieuwe collectie aangemaakt');
      }
    } catch (error) {
      logger.error('Fout bij initialisatie:', error);
      throw error;
    }
  }

  // Split text into chunks
  splitTextIntoChunks(text) {
    const chunks = [];
    let start = 0;
    
    while (start < text.length) {
      let end = start + this.chunkSize;
      
      // Try to break at sentence boundary
      if (end < text.length) {
        const lastPeriod = text.lastIndexOf('.', end);
        const lastNewline = text.lastIndexOf('\n', end);
        const breakPoint = Math.max(lastPeriod, lastNewline);
        
        if (breakPoint > start + this.chunkSize * 0.5) {
          end = breakPoint + 1;
        }
      }
      
      chunks.push(text.slice(start, end).trim());
      start = end - this.chunkOverlap;
    }
    
    return chunks.filter(chunk => chunk.length > 50); // Filter out very small chunks
  }

  // Read text file
  async readTextFile(filePath) {
    try {
      return await fs.readFile(filePath, 'utf-8');
    } catch (error) {
      logger.error(`Fout bij lezen van tekstbestand ${filePath}:`, error);
      throw error;
    }
  }

  // Read PDF file
  async readPdfFile(filePath) {
    try {
      const dataBuffer = await fs.readFile(filePath);
      const data = await pdfParse(dataBuffer);
      return data.text;
    } catch (error) {
      logger.error(`Fout bij lezen van PDF ${filePath}:`, error);
      throw error;
    }
  }

  // Generate embeddings for text chunks
  async generateEmbeddings(textChunks) {
    const embeddings = [];
    
    for (let i = 0; i < textChunks.length; i++) {
      try {
        const response = await openai.embeddings.create({
          model: 'text-embedding-ada-002',
          input: textChunks[i]
        });
        
        embeddings.push(response.data[0].embedding);
        
        // Add small delay to avoid rate limiting
        if (i < textChunks.length - 1) {
          await new Promise(resolve => setTimeout(resolve, 100));
        }
        
        if ((i + 1) % 10 === 0) {
          logger.info(`Embeddings gegenereerd: ${i + 1}/${textChunks.length}`);
        }
      } catch (error) {
        logger.error(`Fout bij genereren embedding voor chunk ${i}:`, error);
        throw error;
      }
    }
    
    return embeddings;
  }

  // Index a single document
  async indexDocument(filePath) {
    try {
      const fileName = path.basename(filePath);
      const fileExt = path.extname(filePath).toLowerCase();
      
      logger.info(`Indexeren van bestand: ${fileName}`);
      
      let content = '';
      
      // Read file based on extension
      switch (fileExt) {
        case '.txt':
        case '.md':
          content = await this.readTextFile(filePath);
          break;
        case '.pdf':
          content = await this.readPdfFile(filePath);
          break;
        default:
          logger.warn(`Niet-ondersteund bestandstype: ${fileExt}`);
          return;
      }
      
      if (!content.trim()) {
        logger.warn(`Leeg bestand overgeslagen: ${fileName}`);
        return;
      }
      
      // Split into chunks
      const chunks = this.splitTextIntoChunks(content);
      logger.info(`Bestand opgesplitst in ${chunks.length} chunks`);
      
      // Generate embeddings
      const embeddings = await this.generateEmbeddings(chunks);
      
      // Create IDs and metadata
      const ids = chunks.map((_, index) => `${fileName}_chunk_${index}`);
      const metadatas = chunks.map((chunk, index) => ({
        filename: fileName,
        chunk_index: index,
        total_chunks: chunks.length,
        file_path: filePath,
        content_preview: chunk.substring(0, 100) + '...'
      }));
      
      // Add to collection
      await this.collection.add({
        ids: ids,
        embeddings: embeddings,
        documents: chunks,
        metadatas: metadatas
      });
      
      logger.info(`✅ Bestand succesvol geïndexeerd: ${fileName} (${chunks.length} chunks)`);
      
    } catch (error) {
      logger.error(`Fout bij indexeren van ${filePath}:`, error);
      throw error;
    }
  }

  // Index all documents in the documents folder
  async indexAllDocuments() {
    try {
      const files = await fs.readdir(this.documentsPath);
      const supportedFiles = files.filter(file => {
        const ext = path.extname(file).toLowerCase();
        return ['.txt', '.md', '.pdf'].includes(ext);
      });
      
      if (supportedFiles.length === 0) {
        logger.info('Geen ondersteunde bestanden gevonden in de documents map');
        logger.info('Plaats .txt, .md of .pdf bestanden in: ' + this.documentsPath);
        return;
      }
      
      logger.info(`Gevonden ${supportedFiles.length} ondersteunde bestanden`);
      
      for (const file of supportedFiles) {
        const filePath = path.join(this.documentsPath, file);
        await this.indexDocument(filePath);
      }
      
      logger.info(`🎉 Alle bestanden succesvol geïndexeerd!`);
      
    } catch (error) {
      logger.error('Fout bij indexeren van documenten:', error);
      throw error;
    }
  }

  // Clear all documents from collection
  async clearCollection() {
    try {
      await chroma.deleteCollection({ name: process.env.COLLECTION_NAME || 'rag_documents' });
      this.collection = await chroma.createCollection({ name: process.env.COLLECTION_NAME || 'rag_documents' });
      logger.info('Collectie geleegd en opnieuw aangemaakt');
    } catch (error) {
      logger.error('Fout bij legen van collectie:', error);
      throw error;
    }
  }
}

// Main execution
async function main() {
  try {
    const indexer = new DocumentIndexer();
    await indexer.initialize();
    
    // Check command line arguments
    const args = process.argv.slice(2);
    
    if (args.includes('--clear')) {
      logger.info('Collectie wordt geleegd...');
      await indexer.clearCollection();
    }
    
    if (args.includes('--file')) {
      const fileIndex = args.indexOf('--file') + 1;
      if (fileIndex < args.length) {
        const filePath = args[fileIndex];
        await indexer.indexDocument(filePath);
      } else {
        logger.error('Geen bestandspad opgegeven na --file');
      }
    } else {
      await indexer.indexAllDocuments();
    }
    
  } catch (error) {
    logger.error('Fatale fout:', error);
    process.exit(1);
  }
}

// Run if called directly
if (require.main === module) {
  main();
}

module.exports = DocumentIndexer;