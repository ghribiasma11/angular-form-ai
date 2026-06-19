import { Injectable } from '@angular/core';
import { GeneratedFormResult } from '../models/form.model';

@Injectable({
  providedIn: 'root'
})
export class FormGeneratorService {
  private readonly baseUrl = 'http://localhost:3000';

  async generate(prompt: string, abortSignal?: AbortSignal): Promise<GeneratedFormResult> {
    const response = await fetch(`${this.baseUrl}/api/generate-form`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ prompt }),
      signal: abortSignal
    });

    if (!response.ok) {
      const details = await response.text();
      throw new Error(details || 'Generation failed');
    }

    return (await response.json()) as GeneratedFormResult;
  }
}
