import { Component, Input, OnChanges, SimpleChanges } from '@angular/core';
import { QueryResponse } from '../../services/rag.service';

@Component({
  selector: 'app-response',
  templateUrl: './response.component.html',
  styleUrls: ['./response.component.scss']
})
export class ResponseComponent implements OnChanges {
  @Input() response: QueryResponse | null = null;
  
  formattedAnswer: string = '';
  responseTime: string = '';
  hasContext: boolean = false;

  ngOnChanges(changes: SimpleChanges) {
    if (changes['response'] && this.response) {
      this.processResponse();
    }
  }

  private processResponse() {
    if (!this.response) return;

    // Format the answer text
    this.formattedAnswer = this.formatAnswerText(this.response.answer);
    
    // Format timestamp
    this.responseTime = this.formatTimestamp(this.response.timestamp);
    
    // Check if context was found
    this.hasContext = this.response.context !== 'Geen relevante context gevonden';
  }

  private formatAnswerText(text: string): string {
    if (!text) return '';
    
    // Convert line breaks to HTML
    let formatted = text.replace(/\n/g, '<br>');
    
    // Make text between ** bold
    formatted = formatted.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
    
    // Make text between * italic
    formatted = formatted.replace(/\*(.*?)\*/g, '<em>$1</em>');
    
    // Convert numbered lists
    formatted = formatted.replace(/(\d+\.)\s/g, '<br><strong>$1</strong> ');
    
    // Convert bullet points
    formatted = formatted.replace(/^[-•]\s/gm, '<br>• ');
    
    return formatted;
  }

  private formatTimestamp(timestamp: string): string {
    try {
      const date = new Date(timestamp);
      return date.toLocaleString('nl-NL', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
      });
    } catch (error) {
      return timestamp;
    }
  }

  copyToClipboard() {
    if (!this.response?.answer) return;
    
    navigator.clipboard.writeText(this.response.answer).then(() => {
      // Could add a snackbar notification here
      console.log('Answer copied to clipboard');
    }).catch(err => {
      console.error('Failed to copy to clipboard:', err);
    });
  }

  shareResponse() {
    if (!this.response) return;
    
    const shareData = {
      title: 'RAG System Antwoord',
      text: `Vraag: ${this.response.question}\n\nAntwoord: ${this.response.answer}`
    };
    
    if (navigator.share) {
      navigator.share(shareData).catch(err => {
        console.error('Error sharing:', err);
        this.fallbackShare();
      });
    } else {
      this.fallbackShare();
    }
  }

  private fallbackShare() {
    if (!this.response) return;
    
    const text = `Vraag: ${this.response.question}\n\nAntwoord: ${this.response.answer}`;
    navigator.clipboard.writeText(text).then(() => {
      console.log('Response copied to clipboard for sharing');
    }).catch(err => {
      console.error('Failed to copy for sharing:', err);
    });
  }
}