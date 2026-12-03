export interface MemberNote {
  id: string;
  text: string;
  createdAt: string;
  updatedAt: string;
}

/** Matches the limit enforced by the API. */
export const MEMBER_NOTE_MAX_LENGTH = 2000;
