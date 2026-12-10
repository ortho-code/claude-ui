import { copyPathItems } from '../../ui/copy-path';
import { element } from '../../ui/dom';
import { flash } from '../../ui/flash';
import { placeChildren, setMarkup } from '../../ui/keyed';
import { openMenu } from '../../ui/menu';
import { menuCaret } from '../../ui/menu-caret';
import { mutedText } from '../../ui/muted';
import { installSplitResizer } from '../../ui/resizer';
import { chevronIcon, closeIcon, outsideIcon, RETURN_ICON } from '../../ui/svg';
import { setTooltip } from '../../ui/tooltip';
import { actionButton, tabsHeader } from '../headers';
import { HeaderTabs } from '../tabs';
import { viewButton } from '../view-switch';

/**
 * THE KIT OF THE APP'S LOOK, handed to a plugin's window code as `app.look`: the app's own components, drawn from its tokens, so a plugin's menus, tooltips, tabs and icons are the app's and follow a look of the app's.
 * Under the names and signatures the app's own code uses, the icons gathered under `icons`, part of the window API's version 1.
 */
export const look = {
  element,
  placeChildren,
  setMarkup,
  openMenu,
  menuCaret,
  setTooltip,
  flash,
  mutedText,
  copyPathItems,
  installSplitResizer,
  actionButton,
  tabsHeader,
  HeaderTabs,
  viewButton,
  icons: { chevronIcon, closeIcon, outsideIcon, RETURN_ICON },
};

export type LookKit = typeof look;
