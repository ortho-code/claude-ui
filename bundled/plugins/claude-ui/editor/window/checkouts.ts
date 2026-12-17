import { CheckoutReads } from '@claude-ui/plugin-kit/app/helpers';
import { reads } from './reads';

/** The Editor's checkout reads, over its own reads: one read of a checkout for every Editor tab on it. */
export const checkoutReads = new CheckoutReads(() => reads);
