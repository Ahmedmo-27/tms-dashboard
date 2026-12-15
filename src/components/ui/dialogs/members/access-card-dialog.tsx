"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { format } from "date-fns";
import { Loader2, Nfc, ShieldOff, Wand2 } from "lucide-react";
import toast from "react-hot-toast";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  getMemberAccessCards,
  issueMemberAccessCard,
  revokeAccessCard,
  type AccessCard,
} from "@/lib/data/checkin";

interface AccessCardDialogProps {
  uid: string;
  memberName: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

function formatDate(value?: string) {
  if (!value) return "—";
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? "—" : format(d, "MMM d, yyyy h:mm a");
}

export function AccessCardDialog({
  uid,
  memberName,
  open,
  onOpenChange,
}: AccessCardDialogProps) {
  const [cards, setCards] = useState<AccessCard[]>([]);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [cardNumber, setCardNumber] = useState("");
  const [revoking, setRevoking] = useState(false);
  const [revokeReason, setRevokeReason] = useState("");
  const cardInputRef = useRef<HTMLInputElement>(null);

  const activeCard = cards.find((c) => c.status === "ACTIVE");
  const pastCards = cards
    .filter((c) => c.status !== "ACTIVE")
    .sort((a, b) => (b.issuedAt ?? "").localeCompare(a.issuedAt ?? ""));

  const loadCards = useCallback(async () => {
    setLoading(true);
    const result = await getMemberAccessCards(uid);
    setLoading(false);
    if (!result.ok) {
      toast.error(result.message);
      return;
    }
    setCards(result.data);
  }, [uid]);

  useEffect(() => {
    if (!open) return;
    setCardNumber("");
    setRevoking(false);
    setRevokeReason("");
    void loadCards();
  }, [open, loadCards]);

  // Keep the card field focused so a USB desk reader can type into it.
  useEffect(() => {
    if (open && !loading && !busy && !revoking) {
      const t = setTimeout(() => cardInputRef.current?.focus(), 50);
      return () => clearTimeout(t);
    }
  }, [open, loading, busy, revoking]);

  const issue = async (code?: string) => {
    if (activeCard) {
      const ok = window.confirm(
        `This replaces the active card ${activeCard.code}, which stops working. Continue?`,
      );
      if (!ok) return;
    }
    setBusy(true);
    const result = await issueMemberAccessCard(uid, code);
    setBusy(false);
    if (!result.ok) {
      toast.error(
        result.code === "CARD_CODE_IN_USE"
          ? "This card number is already linked to another member."
          : result.message,
      );
      setCardNumber("");
      return;
    }
    toast.success(code ? "Card linked" : `Code generated: ${result.data.code}`);
    setCardNumber("");
    await loadCards();
  };

  const handleLinkSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const code = cardNumber.trim();
    if (!code) {
      toast.error("Tap the card on the reader or type its number");
      return;
    }
    void issue(code);
  };

  const handleRevoke = async () => {
    if (!activeCard) return;
    setBusy(true);
    const result = await revokeAccessCard(activeCard._id, revokeReason);
    setBusy(false);
    if (!result.ok) {
      toast.error(result.message);
      return;
    }
    toast.success("Card revoked");
    setRevoking(false);
    setRevokeReason("");
    await loadCards();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Access card</DialogTitle>
          <DialogDescription>
            {memberName}&apos;s RFID card for access-card branches. One card
            covers open gym and classes.
          </DialogDescription>
        </DialogHeader>

        {loading ? (
          <div className="flex items-center justify-center py-10">
            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <div className="space-y-5">
            <section className="rounded-lg border p-4">
              <p className="text-xs font-medium uppercase text-muted-foreground">
                Active card
              </p>
              {activeCard ? (
                <div className="mt-2 space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="font-mono text-lg font-semibold">
                        {activeCard.code}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Issued {formatDate(activeCard.issuedAt)}
                      </p>
                    </div>
                    {!revoking && (
                      <Button
                        variant="outline"
                        size="sm"
                        className="gap-1.5 text-destructive"
                        onClick={() => setRevoking(true)}
                        disabled={busy}
                      >
                        <ShieldOff className="h-3.5 w-3.5" />
                        Revoke
                      </Button>
                    )}
                  </div>
                  {revoking && (
                    <div className="space-y-2 rounded-md bg-muted/50 p-3">
                      <Label htmlFor="revoke-reason">Reason (optional)</Label>
                      <Input
                        id="revoke-reason"
                        value={revokeReason}
                        onChange={(e) => setRevokeReason(e.target.value)}
                        placeholder="Lost, damaged, membership ended..."
                        autoFocus
                      />
                      <div className="flex justify-end gap-2">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setRevoking(false)}
                          disabled={busy}
                        >
                          Cancel
                        </Button>
                        <Button
                          variant="destructive"
                          size="sm"
                          onClick={handleRevoke}
                          disabled={busy}
                        >
                          {busy && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
                          Revoke card
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <p className="mt-2 text-sm text-muted-foreground">
                  No active card.
                </p>
              )}
            </section>

            <section className="space-y-2">
              <form onSubmit={handleLinkSubmit} className="space-y-2">
                <Label htmlFor="access-card-number">
                  {activeCard ? "Replace with a new card" : "Link card"}
                </Label>
                <div className="flex gap-2">
                  <Input
                    id="access-card-number"
                    ref={cardInputRef}
                    value={cardNumber}
                    onChange={(e) => setCardNumber(e.target.value)}
                    placeholder="Tap the card on the desk reader"
                    autoComplete="off"
                    className="font-mono"
                    disabled={busy}
                  />
                  <Button type="submit" disabled={busy || !cardNumber.trim()}>
                    {busy ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Nfc className="h-4 w-4" />
                    )}
                    <span className="ml-1.5">Link</span>
                  </Button>
                </div>
              </form>
              <Button
                variant="link"
                size="sm"
                className="h-auto gap-1.5 px-0"
                onClick={() => void issue()}
                disabled={busy}
              >
                <Wand2 className="h-3.5 w-3.5" />
                No card number? Generate a code
              </Button>
            </section>

            {pastCards.length > 0 && (
              <section className="space-y-2">
                <p className="text-xs font-medium uppercase text-muted-foreground">
                  Past cards
                </p>
                <div className="max-h-48 divide-y overflow-y-auto rounded-lg border">
                  {pastCards.map((card) => (
                    <div key={card._id} className="px-3 py-2 text-sm">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono">{card.code}</span>
                        <Badge variant="secondary">Revoked</Badge>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        Issued {formatDate(card.issuedAt)} · Revoked{" "}
                        {formatDate(card.revokedAt)}
                        {card.revokeReason ? ` · ${card.revokeReason}` : ""}
                      </p>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
