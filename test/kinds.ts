// The unit tests run the app's code without its start-ups, which give each process the kinds of link it knows; given as the window's start-up gives them, with the bundled plugin's kinds as main tells of them.
import '../src/kinds/in-window';
import { registerAppKinds } from '../src/kinds';
import { registerAppReadings } from '../src/kinds/window';
import { artifactKinds } from './plugins';

registerAppKinds(artifactKinds);
registerAppReadings(artifactKinds);
