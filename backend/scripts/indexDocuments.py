#!/usr/bin/env python3
"""
Document indexing script for RAG system
"""

import os
import sys
import chromadb
from pathlib import Path
import logging
from typing import List, Dict
import hashlib
import requests
import json

# Setup logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

class DocumentIndexer:
    def __init__(self, db_path: str = "./chroma_db", collection_name: str = "rag_documents"):
        self.db_path = db_path
        self.collection_name = collection_name
        self.client = None
        self.collection = None
        self.chunk_size = 1000
        self.chunk_overlap = 200
        self.ollama_url = os.getenv('OLLAMA_URL', 'http://localhost:11434')
        self.ollama_model = os.getenv('OLLAMA_MODEL', 'llama3.2')
        self.ollama_embedding_model = os.getenv('OLLAMA_EMBEDDING_MODEL', 'nomic-embed-text')
        
    def initialize(self):
        """Initialize ChromaDB client and collection"""
        try:
            # Create database directory if it doesn't exist
            os.makedirs(self.db_path, exist_ok=True)
            
            # Initialize ChromaDB client
            self.client = chromadb.PersistentClient(path=self.db_path)
            logger.info(f"ChromaDB client initialized at {self.db_path}")
            
            # Get or create collection
            try:
                self.collection = self.client.get_collection(name=self.collection_name)
                logger.info(f"Existing collection '{self.collection_name}' found")
            except Exception:
                self.collection = self.client.create_collection(name=self.collection_name)
                logger.info(f"New collection '{self.collection_name}' created")
                
        except Exception as e:
            logger.error(f"Error initializing ChromaDB: {e}")
            raise
            
    def split_text_into_chunks(self, text: str) -> List[str]:
        """Split text into overlapping chunks"""
        chunks = []
        start = 0
        
        while start < len(text):
            end = start + self.chunk_size
            
            # Try to break at sentence boundary
            if end < len(text):
                last_period = text.rfind('.', start, end)
                last_newline = text.rfind('\n', start, end)
                break_point = max(last_period, last_newline)
                
                if break_point > start + self.chunk_size * 0.5:
                    end = break_point + 1
                    
            chunk = text[start:end].strip()
            if len(chunk) > 50:  # Filter out very small chunks
                chunks.append(chunk)
                
            start = end - self.chunk_overlap
            
        return chunks
        
    def read_file(self, file_path: Path) -> str:
        """Read content from file"""
        try:
            if file_path.suffix.lower() in ['.txt', '.md']:
                with open(file_path, 'r', encoding='utf-8') as f:
                    return f.read()
            else:
                logger.warning(f"Unsupported file type: {file_path.suffix}")
                return ""
        except Exception as e:
            logger.error(f"Error reading file {file_path}: {e}")
            return ""
            
    def generate_document_id(self, filename: str, chunk_index: int) -> str:
        """Generate unique ID for document chunk"""
        return f"{filename}_chunk_{chunk_index}"
        
    def generate_embeddings(self, texts: List[str]) -> List[List[float]]:
        """Generate embeddings using Ollama"""
        embeddings = []
        for text in texts:
            try:
                response = requests.post(
                    f"{self.ollama_url}/api/embeddings",
                    json={
                        "model": self.ollama_embedding_model,
                        "prompt": text
                    },
                    timeout=60
                )
                response.raise_for_status()
                embedding = response.json().get('embedding')
                if embedding:
                    embeddings.append(embedding)
                else:
                    logger.error(f"No embedding returned for text: {text[:50]}...")
                    # Use a zero vector as fallback
                    embeddings.append([0.0] * 768)  # Default embedding size for nomic-embed-text
            except Exception as e:
                logger.error(f"Error generating embedding: {e}")
                # Use a zero vector as fallback
                embeddings.append([0.0] * 768)
        return embeddings
        
    def index_document(self, file_path: Path):
        """Index a single document"""
        try:
            filename = file_path.name
            logger.info(f"Indexing document: {filename}")
            
            # Read file content
            content = self.read_file(file_path)
            if not content.strip():
                logger.warning(f"Empty file skipped: {filename}")
                return
                
            # Split into chunks
            chunks = self.split_text_into_chunks(content)
            logger.info(f"Document split into {len(chunks)} chunks")
            
            if not chunks:
                logger.warning(f"No chunks created for {filename}")
                return
                
            # Prepare data for ChromaDB
            ids = [self.generate_document_id(filename, i) for i in range(len(chunks))]
            metadatas = [
                {
                    "filename": filename,
                    "chunk_index": i,
                    "total_chunks": len(chunks),
                    "file_path": str(file_path),
                    "content_preview": chunk[:100] + "..." if len(chunk) > 100 else chunk
                }
                for i, chunk in enumerate(chunks)
            ]
            
            # Generate embeddings for chunks
            logger.info("Generating embeddings...")
            embeddings = self.generate_embeddings(chunks)
            
            # Add to collection
            self.collection.add(
                ids=ids,
                documents=chunks,
                metadatas=metadatas,
                embeddings=embeddings
            )
            
            logger.info(f"✅ Document indexed successfully: {filename} ({len(chunks)} chunks)")
            
        except Exception as e:
            logger.error(f"Error indexing document {file_path}: {e}")
            raise
            
    def index_all_documents(self, documents_path: str = "./documents"):
        """Index all supported documents in the documents folder"""
        try:
            docs_dir = Path(documents_path)
            if not docs_dir.exists():
                logger.error(f"Documents directory not found: {documents_path}")
                return
                
            # Find supported files
            supported_extensions = ['.txt', '.md']
            files = []
            for ext in supported_extensions:
                files.extend(docs_dir.glob(f"*{ext}"))
                
            if not files:
                logger.info(f"No supported files found in {documents_path}")
                logger.info(f"Supported file types: {', '.join(supported_extensions)}")
                return
                
            logger.info(f"Found {len(files)} supported files")
            
            # Index each file
            for file_path in files:
                self.index_document(file_path)
                
            logger.info("🎉 All documents indexed successfully!")
            
        except Exception as e:
            logger.error(f"Error indexing documents: {e}")
            raise
            
    def clear_collection(self):
        """Clear all documents from collection"""
        try:
            self.client.delete_collection(name=self.collection_name)
            self.collection = self.client.create_collection(name=self.collection_name)
            logger.info("Collection cleared and recreated")
        except Exception as e:
            logger.error(f"Error clearing collection: {e}")
            raise
            
    def get_collection_info(self):
        """Get information about the collection"""
        try:
            count = self.collection.count()
            logger.info(f"Collection '{self.collection_name}' contains {count} documents")
            return count
        except Exception as e:
            logger.error(f"Error getting collection info: {e}")
            return 0

def main():
    """Main execution function"""
    try:
        # Initialize indexer
        indexer = DocumentIndexer()
        indexer.initialize()
        
        # Check command line arguments
        if len(sys.argv) > 1:
            if '--clear' in sys.argv:
                logger.info("Clearing collection...")
                indexer.clear_collection()
                
            if '--info' in sys.argv:
                indexer.get_collection_info()
                return
                
        # Index all documents
        indexer.index_all_documents()
        
        # Show final info
        indexer.get_collection_info()
        
    except Exception as e:
        logger.error(f"Fatal error: {e}")
        sys.exit(1)

if __name__ == "__main__":
    main()