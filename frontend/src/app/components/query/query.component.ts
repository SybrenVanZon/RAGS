import { Component, EventEmitter, Input, Output } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { MatSnackBar } from '@angular/material/snack-bar';
import { RagService, QueryResponse } from '../../services/rag.service';

@Component({
  selector: 'app-query',
  templateUrl: './query.component.html',
  styleUrls: ['./query.component.scss']
})
export class QueryComponent {
  @Input() isLoading = false;
  @Output() querySubmitted = new EventEmitter<boolean>();
  @Output() responseReceived = new EventEmitter<QueryResponse>();
  @Output() error = new EventEmitter<void>();

  queryForm: FormGroup;
  recentQueries: string[] = [];
  maxRecentQueries = 5;

  constructor(
    private fb: FormBuilder,
    private ragService: RagService,
    private snackBar: MatSnackBar
  ) {
    this.queryForm = this.fb.group({
      question: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(500)]]
    });

    this.loadRecentQueries();
  }

  get questionControl() {
    return this.queryForm.get('question');
  }

  get isFormValid() {
    return this.queryForm.valid && !this.isLoading;
  }

  onSubmit() {
    if (!this.isFormValid) {
      return;
    }

    const question = this.questionControl?.value?.trim();
    if (!question) {
      return;
    }

    this.submitQuery(question);
  }

  onQuestionKeyPress(event: KeyboardEvent) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      this.onSubmit();
    }
  }

  useRecentQuery(query: string) {
    this.questionControl?.setValue(query);
  }

  clearForm() {
    this.queryForm.reset();
  }

  private submitQuery(question: string) {
    this.querySubmitted.emit(true);
    
    this.ragService.query(question).subscribe({
      next: (response: QueryResponse) => {
        this.responseReceived.emit(response);
        this.addToRecentQueries(question);
        this.clearForm();
        this.showSuccessMessage('Antwoord ontvangen!');
      },
      error: (error: Error) => {
        this.error.emit();
        this.showErrorMessage(error.message);
      }
    });
  }

  private addToRecentQueries(question: string) {
    // Remove if already exists
    this.recentQueries = this.recentQueries.filter(q => q !== question);
    
    // Add to beginning
    this.recentQueries.unshift(question);
    
    // Keep only max number of queries
    if (this.recentQueries.length > this.maxRecentQueries) {
      this.recentQueries = this.recentQueries.slice(0, this.maxRecentQueries);
    }
    
    this.saveRecentQueries();
  }

  private loadRecentQueries() {
    try {
      const saved = localStorage.getItem('ragRecentQueries');
      if (saved) {
        this.recentQueries = JSON.parse(saved);
      }
    } catch (error) {
      console.warn('Could not load recent queries:', error);
      this.recentQueries = [];
    }
  }

  private saveRecentQueries() {
    try {
      localStorage.setItem('ragRecentQueries', JSON.stringify(this.recentQueries));
    } catch (error) {
      console.warn('Could not save recent queries:', error);
    }
  }

  private showSuccessMessage(message: string) {
    this.snackBar.open(message, 'Sluiten', {
      duration: 3000,
      panelClass: ['success-snackbar']
    });
  }

  private showErrorMessage(message: string) {
    this.snackBar.open(message, 'Sluiten', {
      duration: 5000,
      panelClass: ['error-snackbar']
    });
  }
}