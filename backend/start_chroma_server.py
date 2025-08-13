#!/usr/bin/env python3
import chromadb
from chromadb.config import Settings
import uvicorn
from chromadb.server.fastapi import FastAPI
import os

# Set the path for ChromaDB
chroma_path = "./chroma_db"

# Create the directory if it doesn't exist
os.makedirs(chroma_path, exist_ok=True)

print(f"Starting ChromaDB server with path: {chroma_path}")
print("Server will be available at http://localhost:8000")

# Start the server
if __name__ == "__main__":
    try:
        # Import the FastAPI app from chromadb
        from chromadb.server.fastapi import app
        
        # Configure the app with our settings
        settings = Settings(
            persist_directory=chroma_path,
            is_persistent=True
        )
        
        # Run the server
        uvicorn.run(
            "chromadb.server.fastapi:app",
            host="localhost",
            port=8000,
            reload=False
        )
    except Exception as e:
        print(f"Error starting server: {e}")
        print("Trying alternative method...")
        
        # Alternative method using uvicorn directly
        uvicorn.run(
            "chromadb.server.fastapi:app",
            host="localhost",
            port=8000,
            reload=False,
            env_file=None
        )