export interface LibraryShelf {
  id: string;
  name: string;
  description: string;
}

export interface LibraryDocument {
  id: string;
  shelfId: string;
  name: string;
  /** Lower-case extension without the dot, e.g. "pdf". */
  ext: string;
  /** Bytes. */
  size: number;
  uploadedAt: string;
  /** Object URL when uploaded during the session, otherwise empty. */
  url: string;
  starred: boolean;
}