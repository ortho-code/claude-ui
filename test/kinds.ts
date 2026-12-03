import { registerAppKinds } from '../src/kinds';
import { registerAppReadings } from '../src/kinds/window';

// The unit tests run the app's code without its start-ups, which give each process the kinds of link it knows.
registerAppKinds();
registerAppReadings();
