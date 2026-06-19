import { Component, computed, inject, signal } from '@angular/core';
import { FormGeneratorService } from './services/form-generator.service';
import { GeneratedFormResult } from './models/form.model';

@Component({
  selector: 'app-root',
  imports: [],
  templateUrl: './app.html',
  styleUrl: './app.css'
})
export class App {
  private readonly formGenerator = inject(FormGeneratorService);
  private requestSequence = 0;
  private activeAbortController: AbortController | null = null;

  protected readonly promptDraft = signal('');
  protected readonly generatedForm = signal<GeneratedFormResult | null>(null);
  protected readonly generatedCode = signal('');
  protected readonly loading = signal(false);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly copyState = signal<'idle' | 'copied'>('idle');
  protected readonly codeStatus = signal<'idle' | 'copied'>('idle');

  protected readonly brand = 'FormAI Studio';
  protected readonly headline = computed(
    () => this.generatedForm()?.title ?? 'Transformez vos idees en formulaire premium.'
  );
  protected readonly description = computed(
    () =>
      this.generatedForm()?.description ??
      'Saisis une intention, laisse le modele structurer le formulaire, et visualise le rendu comme le code.'
  );
  protected readonly formFields = computed(() => this.generatedForm()?.fields ?? []);
  protected readonly hasPrompt = computed(() => this.promptDraft().trim().length > 0);

  protected readonly pillars = [
    'Interface raffinee',
    'Generation rapide',
    'Composants prets a l emploi'
  ];

  protected readonly metrics = [
    { value: '12x', label: 'plus rapide a prototyper' },
    { value: '98%', label: 'de clarte visuelle' },
    { value: '7', label: 'types de champs couverts' }
  ];

  protected onPromptInput(event: Event): void {
    const target = event.target as HTMLTextAreaElement;
    this.promptDraft.set(target.value);
  }

  protected async generate(): Promise<void> {
    const prompt = this.promptDraft().trim();
    const requestId = ++this.requestSequence;

    this.activeAbortController?.abort();
    this.activeAbortController = new AbortController();

    if (!prompt) {
      this.errorMessage.set('Ecris ta description avant de generer le formulaire.');
      return;
    }

    this.loading.set(true);
    this.errorMessage.set(null);
    this.generatedCode.set('');

    try {
      const result = await this.formGenerator.generate(prompt, this.activeAbortController.signal);

      if (requestId !== this.requestSequence) {
        return;
      }

      this.generatedForm.set(result);
      this.generatedCode.set(result.code ?? '');
      await this.copyGeneratedCode(result.code ?? '');
      this.loading.set(false);
    } catch {
      if (requestId !== this.requestSequence) {
        return;
      }

      this.generatedForm.set(null);
      this.generatedCode.set('');
      this.loading.set(false);
      this.errorMessage.set(
        'Impossible de generer le formulaire. Verifie ton backend et OPENAI_API_KEY.'
      );
    }
  }

  protected async copyCode(): Promise<void> {
    const code = this.generatedCode().trim() || this.generatedForm()?.code?.trim() || '';
    if (!code) {
      return;
    }

    await this.copyGeneratedCode(code);
  }

  protected downloadCode(): void {
    const code = this.generatedCode().trim() || this.generatedForm()?.code?.trim() || '';
    if (!code) {
      return;
    }

    const file = new Blob([code], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(file);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'generated-form.ts';
    link.click();
    URL.revokeObjectURL(url);
  }

  private async copyGeneratedCode(code: string): Promise<void> {
    if (!code.trim()) {
      return;
    }

    try {
      await navigator.clipboard.writeText(code.trim());
      this.copyState.set('copied');
      this.codeStatus.set('copied');
      window.setTimeout(() => {
        this.copyState.set('idle');
        this.codeStatus.set('idle');
      }, 1500);
    } catch {
      this.copyState.set('idle');
      this.codeStatus.set('idle');
    }
  }
}
