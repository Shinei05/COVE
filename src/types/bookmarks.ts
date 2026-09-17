export interface BookmarkGroup {
  id: string;
  name: string;
}

export interface Bookmark {
  id: string;
  groupId: string;
  url: string;
  /** Title shown in the UI — either the auto-fetched one or a custom override. */
  title: string;
  /** The title Cove detected when the URL was added. */
  autoTitle: string;
  /** True once the user has renamed it themselves. */
  customTitle: boolean;
  favicon: string;
  note: string;
  addedAt: string;
}