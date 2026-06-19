import { TestBed } from '@angular/core/testing';
import { App } from './app';
import { FormGeneratorService } from './services/form-generator.service';

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [
        {
          provide: FormGeneratorService,
          useValue: {
            generate: async () => ({
              title: 'Formulaire premium',
              description: 'Description',
              submitLabel: 'Generer',
              fields: [],
              code: 'const form = [];'
            })
          }
        }
      ]
    }).compileComponents();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it('should render title', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('h1')?.textContent).toContain('Formulaire premium');
  });
});
