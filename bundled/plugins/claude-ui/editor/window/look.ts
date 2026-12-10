import { app } from './app';
import type { LookKit } from '@claude-ui/plugin-kit/app';

/** The app's own components, which the Editor draws with: `look` of the API it was started with. */
export const look = (): LookKit => app().look;
