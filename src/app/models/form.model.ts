export interface FormFieldConfig {
  type: 'text' | 'number' | 'email' | 'select' | 'checkbox';
  name: string;
  label: string;
  placeholder?: string;
  required: boolean;
  options?: string[];
}

export interface FormGenerationRequest {
  prompt: string;
}

export interface GeneratedFormResult {
  title: string;
  description: string;
  submitLabel: string;
  fields: FormFieldConfig[];
  code: string;
}
