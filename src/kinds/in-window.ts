import { registerAppKinds } from '.';
import { registerAppReadings } from './window';

// Imported first by the window's start-up, so the kinds of link are given before any module that draws them is loaded: the filters build their pills as they load.
registerAppKinds();
registerAppReadings();
