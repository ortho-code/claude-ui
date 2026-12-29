// A module's stylesheet is imported beside it for its effect alone, and the build bundles it; TypeScript refuses a side-effect import it has no declaration for.
declare module '*.css';
