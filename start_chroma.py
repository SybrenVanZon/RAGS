#!/usr/bin/env python3
"""
Initialize ChromaDB for RAG system
"""

import chromadb
import os

def setup_chromadb():
    """Setup ChromaDB with persistent storage"""
    print("Setting up ChromaDB...")
    
    # Create chroma_db directory if it doesn't exist
    db_path = "./chroma_db"
    if not os.path.exists(db_path):
        os.makedirs(db_path)
        print(f"Created directory: {db_path}")
    
    # Create ChromaDB client with persistent storage
    try:
        client = chromadb.PersistentClient(path=db_path)
        print("ChromaDB client created successfully!")
        
        # Test the client by creating a test collection
        try:
            # Delete existing test collection if it exists
            try:
                client.delete_collection("test_collection")
            except:
                pass
            
            collection = client.create_collection("test_collection")
            print("Test collection created successfully!")
            
            # Add a test document
            collection.add(
                documents=["This is a test document for ChromaDB"],
                metadatas=[{"source": "test"}],
                ids=["test_doc_1"]
            )
            print("Test document added successfully!")
            
            # Query the test document
            results = collection.query(
                query_texts=["test document"],
                n_results=1
            )
            print(f"Query results: {results}")
            
            print("\n✅ ChromaDB is working correctly!")
            print(f"Database location: {os.path.abspath(db_path)}")
            
        except Exception as e:
            print(f"Error testing ChromaDB: {e}")
            
    except Exception as e:
        print(f"Error creating ChromaDB client: {e}")
        return False
    
    return True

if __name__ == "__main__":
    setup_chromadb()