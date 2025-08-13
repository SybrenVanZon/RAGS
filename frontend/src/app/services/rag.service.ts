import { Injectable } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { catchError, timeout } from 'rxjs/operators';
import { environment } from '../../environments/environment';

export interface QueryRequest {
  question: string;
}

export interface QueryResponse {
  question: string;
  answer: string;
  context: string;
  timestamp: string;
}

export interface ApiError {
  error: string;
  details?: string;
}

export interface CollectionInfo {
  collections: any[];
}

@Injectable({
  providedIn: 'root'
})
export class RagService {
  private readonly apiUrl = environment.apiUrl;
  private readonly requestTimeout = 120000; // 2 minutes to match backend timeout

  constructor(private http: HttpClient) { }

  /**
   * Send a query to the RAG system
   */
  query(question: string): Observable<QueryResponse> {
    const request: QueryRequest = { question };
    
    return this.http.post<QueryResponse>(`${this.apiUrl}/query`, request)
      .pipe(
        timeout(this.requestTimeout),
        catchError(this.handleError)
      );
  }

  /**
   * Get collection information from the vector database
   */
  getCollectionInfo(): Observable<CollectionInfo> {
    return this.http.get<CollectionInfo>(`${this.apiUrl}/collection-info`)
      .pipe(
        timeout(10000), // 10 seconds for info requests
        catchError(this.handleError)
      );
  }

  /**
   * Check if the backend is healthy
   */
  healthCheck(): Observable<any> {
    return this.http.get(`${this.apiUrl}/health`)
      .pipe(
        timeout(5000), // 5 seconds for health check
        catchError(this.handleError)
      );
  }

  /**
   * Handle HTTP errors
   */
  private handleError = (error: HttpErrorResponse): Observable<never> => {
    let errorMessage = 'Er is een onbekende fout opgetreden';
    
    if (error.error instanceof ErrorEvent) {
      // Client-side error
      errorMessage = `Client fout: ${error.error.message}`;
    } else {
      // Server-side error
      switch (error.status) {
        case 0:
          errorMessage = 'Kan geen verbinding maken met de server. Controleer of de backend draait.';
          break;
        case 400:
          errorMessage = error.error?.error || 'Ongeldige aanvraag';
          break;
        case 401:
          errorMessage = 'Niet geautoriseerd';
          break;
        case 403:
          errorMessage = 'Toegang geweigerd';
          break;
        case 404:
          errorMessage = 'Endpoint niet gevonden';
          break;
        case 429:
          errorMessage = 'Te veel aanvragen. Probeer het later opnieuw.';
          break;
        case 500:
          errorMessage = error.error?.error || 'Server fout';
          break;
        case 502:
        case 503:
        case 504:
          errorMessage = 'Server tijdelijk niet beschikbaar';
          break;
        default:
          errorMessage = error.error?.error || `Server fout: ${error.status}`;
      }
    }
    
    console.error('RAG Service Error:', {
      status: error.status,
      message: errorMessage,
      error: error.error,
      url: error.url
    });
    
    return throwError(() => new Error(errorMessage));
  }
}