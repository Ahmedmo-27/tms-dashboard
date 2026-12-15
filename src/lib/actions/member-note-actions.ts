"use server";

import {
  addMemberNote,
  deleteMemberNote,
  getMemberNotes,
  updateMemberNote,
} from "../data/member-notes";
import { getApiErrorMessage } from "../utils/api-error-message";

type ActionResult<T> =
  | { success: true; data: T }
  | { success: false; message: string };

async function run<T>(request: () => Promise<T>): Promise<ActionResult<T>> {
  try {
    return { success: true, data: await request() };
  } catch (error) {
    return { success: false, message: getApiErrorMessage(error) };
  }
}

export async function getMemberNotesAction(uid: string) {
  return run(() => getMemberNotes(uid));
}

export async function addMemberNoteAction(uid: string, text: string) {
  return run(() => addMemberNote(uid, text));
}

export async function updateMemberNoteAction(
  uid: string,
  noteId: string,
  text: string
) {
  return run(() => updateMemberNote(uid, noteId, text));
}

export async function deleteMemberNoteAction(uid: string, noteId: string) {
  return run(() => deleteMemberNote(uid, noteId));
}
