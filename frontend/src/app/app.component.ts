import { Component } from '@angular/core';

export interface QueryResponse {
  question: string;
  answer: string;
  context: string;
  timestamp: string;
}

@Component({
  selector: 'app-root',
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.scss']
})
export class AppComponent {
  title = 'RAG System';
  currentResponse: QueryResponse | null = null;
  isLoading = false;

  onQuerySubmitted(isLoading: boolean) {
    this.isLoading = isLoading;
    if (isLoading) {
      this.currentResponse = null;
    }
  }

  onResponseReceived(response: QueryResponse) {
    this.currentResponse = response;
    this.isLoading = false;
  }

  onError() {
    this.isLoading = false;
    this.currentResponse = null;
  }
}