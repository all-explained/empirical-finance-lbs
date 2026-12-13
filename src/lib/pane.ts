/**
 * The course pane (the left table of contents): open or closed, and what it lists.
 *
 * Contract for the rest of the site: the state is an attribute on <html> (`data-pane="open|closed"`), set before
 * first paint by the inline script in BaseLayout. The pane is a column on a wide screen and a drawer over the page
 * on a narrow one.
 */
import type { PartInfo } from '../data/curriculum';

export type PaneState = 'open' | 'closed';

/** Wide screens show the pane as a column; narrower ones as a drawer. Keep in step with the CSS in BaseLayout. */
export const PANE_WIDE_QUERY = '(min-width: 961px)';
export const PANE_STORAGE_KEY = 'pane';

/**
 * The state a page starts in. A wide screen starts open unless the reader closed it before. A narrow screen always
 * starts closed: the drawer covers the page, so it never opens by itself.
 */
export function initialPaneState(wide: boolean, saved: string | null | undefined): PaneState {
  return wide && saved !== 'closed' ? 'open' : 'closed';
}

export interface NavChapter {
  number: number;
  title: string;
  /** Content-collection id of the published chapter; undefined while it is still to come. */
  id: string | undefined;
  current: boolean;
}

export interface NavGroup {
  number: number;
  roman: string;
  title: string;
  /** The Part that holds the current chapter starts expanded. */
  open: boolean;
  chapters: NavChapter[];
}

/** One group per Part, in curriculum order, each chapter once; `current` marks the chapter being read, if any. */
export function courseNavGroups(
  parts: readonly PartInfo[],
  published: ReadonlyMap<number, string>,
  current?: number,
): NavGroup[] {
  return parts.map((part) => {
    const chapters = part.chapters.map((ch) => ({
      number: ch.number,
      title: ch.title,
      id: published.get(ch.number),
      current: ch.number === current,
    }));
    return { number: part.number, roman: part.roman, title: part.title, open: chapters.some((ch) => ch.current), chapters };
  });
}
