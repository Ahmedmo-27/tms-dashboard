"use client";

import { useCallback, useEffect, useState } from "react";
import { formatInTimeZone } from "date-fns-tz";
import { Loader2, Lock, Pencil, Plus, StickyNote, Trash2 } from "lucide-react";
import { toast } from "react-hot-toast";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  addMemberNoteAction,
  deleteMemberNoteAction,
  getMemberNotesAction,
  updateMemberNoteAction,
} from "@/lib/actions/member-note-actions";
import { cn } from "@/lib/utils";
import { MEMBER_NOTE_MAX_LENGTH, type MemberNote } from "@/types/member-notes";

/** A server action rejects, rather than returning, when the connection drops. */
async function settle<T>(
  action: Promise<T>
): Promise<T | { success: false; message: string }> {
  try {
    return await action;
  } catch {
    return {
      success: false,
      message: "Could not reach the server. Check your connection and try again.",
    };
  }
}

const formatDate = (value: string) =>
  formatInTimeZone(new Date(value), "Africa/Cairo", "dd MMM yyyy, hh:mm a");

function NoteEditor({
  initialText = "",
  saving,
  onSave,
  onCancel,
}: {
  initialText?: string;
  saving: boolean;
  onSave: (text: string) => void;
  onCancel: () => void;
}) {
  const [text, setText] = useState(initialText);
  const trimmed = text.trim();

  return (
    <div className="space-y-2">
      <Textarea
        autoFocus
        aria-label="Note"
        placeholder="e.g. Call about renewing the package"
        value={text}
        maxLength={MEMBER_NOTE_MAX_LENGTH}
        disabled={saving}
        onChange={(event) => setText(event.target.value)}
        className="min-h-[72px] bg-background"
      />
      <div className="flex gap-2">
        <Button
          type="button"
          size="sm"
          disabled={saving || !trimmed || trimmed === initialText}
          onClick={() => onSave(trimmed)}
        >
          {saving && <Loader2 className="animate-spin" />}
          Save note
        </Button>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          disabled={saving}
          onClick={onCancel}
        >
          Cancel
        </Button>
      </div>
    </div>
  );
}

/**
 * Private notes the signed-in account keeps about a member. The API only ever
 * returns the caller's own notes, and no member-facing endpoint includes them.
 */
export function MemberNotes({
  uid,
  className,
}: {
  uid: string;
  className?: string;
}) {
  const [notes, setNotes] = useState<MemberNote[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoadError(null);
    const result = await settle(getMemberNotesAction(uid));
    if (result.success) setNotes(result.data);
    else setLoadError(result.message);
  }, [uid]);

  useEffect(() => {
    void load();
  }, [load]);

  const add = async (text: string) => {
    setSaving(true);
    const result = await settle(addMemberNoteAction(uid, text));
    setSaving(false);
    if (!result.success) return void toast.error(result.message);
    setNotes((current) => [result.data, ...(current ?? [])]);
    setAdding(false);
    toast.success("Note added");
  };

  const edit = async (noteId: string, text: string) => {
    setSaving(true);
    const result = await settle(updateMemberNoteAction(uid, noteId, text));
    setSaving(false);
    if (!result.success) return void toast.error(result.message);
    setNotes((current) =>
      (current ?? []).map((note) => (note.id === noteId ? result.data : note))
    );
    setEditingId(null);
    toast.success("Note updated");
  };

  const remove = async (noteId: string) => {
    setSaving(true);
    const result = await settle(deleteMemberNoteAction(uid, noteId));
    setSaving(false);
    if (!result.success) return void toast.error(result.message);
    setNotes((current) => (current ?? []).filter((note) => note.id !== noteId));
    setConfirmingId(null);
    toast.success("Note deleted");
  };

  return (
    <section
      aria-label="My notes"
      className={cn(
        "mx-4 mt-4 rounded-lg border bg-muted/40 p-3.5 sm:mx-6",
        className
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <h2 className="inline-flex items-center gap-1.5 text-sm font-semibold">
            <StickyNote className="h-4 w-4" />
            My notes
            {notes && notes.length > 0 && ` (${notes.length})`}
          </h2>
          <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
            <Lock className="h-3 w-3" />
            Only you can see these
          </span>
        </div>
        {!adding && notes && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="cursor-pointer"
            onClick={() => setAdding(true)}
          >
            <Plus />
            Add note
          </Button>
        )}
      </div>

      {loadError && (
        <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-destructive">
          <span>Could not load your notes. {loadError}</span>
          <Button type="button" size="sm" variant="outline" onClick={load}>
            Try again
          </Button>
        </div>
      )}

      {adding && (
        <div className="mt-3">
          <NoteEditor
            saving={saving}
            onSave={add}
            onCancel={() => setAdding(false)}
          />
        </div>
      )}

      {notes && notes.length > 0 && (
        <ul className="mt-3 max-h-80 space-y-2 overflow-y-auto">
          {notes.map((note) => (
            <li key={note.id} className="rounded-md border bg-background p-3">
              {editingId === note.id ? (
                <NoteEditor
                  initialText={note.text}
                  saving={saving}
                  onSave={(text) => edit(note.id, text)}
                  onCancel={() => setEditingId(null)}
                />
              ) : (
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <p dir="auto" className="whitespace-pre-wrap break-words text-sm">
                      {note.text}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {formatDate(note.createdAt)}
                      {note.updatedAt !== note.createdAt && " · edited"}
                    </p>
                  </div>
                  {confirmingId === note.id ? (
                    <div className="flex shrink-0 gap-1">
                      <Button
                        type="button"
                        size="sm"
                        variant="destructive"
                        disabled={saving}
                        onClick={() => remove(note.id)}
                      >
                        Delete
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        disabled={saving}
                        onClick={() => setConfirmingId(null)}
                      >
                        Keep
                      </Button>
                    </div>
                  ) : (
                    <div className="flex shrink-0">
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        aria-label="Edit note"
                        onClick={() => setEditingId(note.id)}
                      >
                        <Pencil />
                      </Button>
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        aria-label="Delete note"
                        onClick={() => setConfirmingId(note.id)}
                      >
                        <Trash2 />
                      </Button>
                    </div>
                  )}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
