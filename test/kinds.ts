// The unit tests run the app's code without its start-ups, which give each process the kinds of link it knows; given as the window's start-up gives them, with the kinds of the plugins the app ships and of the tickets fixture (test/tickets.ts) as main tells of them.
import '../src/kinds/in-window';
import { registerAppKinds } from '../src/kinds';
import { registerAppReadings } from '../src/kinds/window';
import { appPluginKinds } from './plugins';
import { ticketKinds } from './tickets';

registerAppKinds([...appPluginKinds(), ...ticketKinds]);
registerAppReadings([...appPluginKinds(), ...ticketKinds]);
