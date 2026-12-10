// The notepad's main-side code, written as a person's own would be: it counts a text's words and says it was asked, so a check can see a call answered and an event heard.

export function activate(host) {
  host.window.handle('words', (text) => {
    host.window.send('counted', text);
    return text.split(/\s+/).filter(Boolean).length;
  });
}
