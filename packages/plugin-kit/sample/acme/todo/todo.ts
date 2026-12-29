/** An item of the list, and the session it names. */
export interface TodoItem {
  title: string;
  session: string;
}

/** What the main code answers the window code. */
export interface TodoMainCalls {
  /** Put `item` on the list, in place of its session's item before; answers how many items the list has. */
  add(item: TodoItem): Promise<number>;
}

/** The list's file in the plugin's data folder, which the main code writes and the links script reads. */
export const LIST_FILE = 'todo.json';

const isItem = (raw: unknown): raw is TodoItem => typeof raw === 'object' && raw !== null && typeof (raw as TodoItem).title === 'string' && typeof (raw as TodoItem).session === 'string';

/** The items in what the list's file holds; none for anything else. */
export const itemsOf = (raw: unknown): TodoItem[] => (Array.isArray(raw) ? raw.filter(isItem) : []);

/** The page of the item called `title`. */
export const pageOf = (title: string): string => `https://todo.example.com/items/${encodeURIComponent(title)}`;
