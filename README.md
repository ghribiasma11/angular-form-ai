# FormAi

This project was generated using [Angular CLI](https://github.com/angular/angular-cli) version 22.0.1.

## OpenAI setup

Copy `.env.example` to `.env`, then fill in your key:

```bash
copy .env.example .env
```

Set `OPENAI_API_KEY` inside `.env`.
For a free OpenRouter setup, use `OPENAI_MODEL=google/gemma-4-31b-it:free`.
If you want another fixed model, you can still set `OPENAI_MODEL` to a concrete slug.

The backend loads `.env` automatically when you run `npm run api`.

## Run locally

Start the API server:

```bash
npm run api
```

Start Angular in another terminal:

```bash
npm start
```

The app sends `/api/generate-form` through the Angular proxy to the local server.

## Development server

To start a local development server, run:

```bash
ng serve
```

Once the server is running, open your browser and navigate to `http://localhost:4200/`. The application will automatically reload whenever you modify any of the source files.

## Code scaffolding

Angular CLI includes powerful code scaffolding tools. To generate a new component, run:

```bash
ng generate component component-name
```

For a complete list of available schematics (such as `components`, `directives`, or `pipes`), run:

```bash
ng generate --help
```

## Building

To build the project run:

```bash
ng build
```

This will compile your project and store the build artifacts in the `dist/` directory. By default, the production build optimizes your application for performance and speed.

## Running unit tests

To execute unit tests with the [Vitest](https://vitest.dev/) test runner, use the following command:

```bash
ng test
```

## Running end-to-end tests

For end-to-end (e2e) testing, run:

```bash
ng e2e
```

Angular CLI does not come with an end-to-end testing framework by default. You can choose one that suits your needs.

## Additional Resources

For more information on using the Angular CLI, including detailed command references, visit the [Angular CLI Overview and Command Reference](https://angular.dev/tools/cli) page.
