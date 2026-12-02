// Whether this is WSL, which main answers once (`askPlatform`); until it has, everything behaves as it does elsewhere.
let wsl = false;

/** Ask main, once at a window's startup, whether the app runs under WSL. */
export async function askPlatform(): Promise<void> {
  wsl = await window.claudeUi.isWsl();
}

/** Whether the app runs under WSL, as main answered `askPlatform`; false until it has. */
export function onWsl(): boolean {
  return wsl;
}
