import { tms } from "@/lib/tms-api";
import type { MemberNote } from "@/types/member-notes";

const notesUrl = (uid: string) =>
  `/admin/member/${encodeURIComponent(uid)}/notes`;

/** Notes the signed-in account wrote about this member; the API returns no others. */
export const getMemberNotes = async (uid: string): Promise<MemberNote[]> => {
  const response = await tms.get(notesUrl(uid));
  return response.data.data?.notes ?? [];
};

export const addMemberNote = async (
  uid: string,
  text: string
): Promise<MemberNote> => {
  const response = await tms.post(notesUrl(uid), { text });
  return response.data.data.note;
};

export const updateMemberNote = async (
  uid: string,
  noteId: string,
  text: string
): Promise<MemberNote> => {
  const response = await tms.patch(
    `${notesUrl(uid)}/${encodeURIComponent(noteId)}`,
    { text }
  );
  return response.data.data.note;
};

export const deleteMemberNote = async (
  uid: string,
  noteId: string
): Promise<void> => {
  await tms.delete(`${notesUrl(uid)}/${encodeURIComponent(noteId)}`);
};
