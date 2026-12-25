"use server";
import { insertInternalNote } from "@/lib/dal/ticket-notes";
import { normalizePositiveBigIntId } from "@/lib/validation";

export async function addInternalNote(ticketId: string, formData: FormData) {
  const id = normalizePositiveBigIntId(ticketId);
  const raw = formData.get("note");
  const body = typeof raw === "string" ? raw.trim() : "";
  if (!id || !body || body.length > 5000)
    return { ok: false, message: "Enter a note of 1 to 5,000 characters." };
  try {
    if (await insertInternalNote(id, body))
      return { ok: true, message: "Internal note saved." };
    return { ok: false, message: "You no longer have access to this ticket." };
  } catch {
    return { ok: false, message: "Unable to save the note. Please try again." };
  }
}
