"use client";
import { RegisterMemberTrigger } from "@/components/ui/dialogs/triggers";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useEffect, useState } from "react";
import { useActionState } from "react";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Copy } from "lucide-react";
import { ApiError } from "@/core/api-error";
import { toast } from "react-hot-toast";
import { registerUser } from "@/lib/actions/auth-actions";
import { useRouter, useSearchParams } from "next/navigation";

interface ActionState {
  success: boolean;
  errors: Record<string, string> | null | ApiError;
  data: any | null;
  defaultValues?: {
    name: string;
    phoneNumber: string;
    password: string;
    nationalId?: string;
  };
}

export function RegisterMember({
  defaultOpen = false,
}: {
  /** Start open; used when the dialog is downloaded on demand. */
  defaultOpen?: boolean;
}) {
  const initialState: ActionState = {
    success: false,
    errors: null,
    data: null,
    defaultValues: {
      name: "",
      password: "",
      phoneNumber: "",
      nationalId: "",
    },
  };

  const router = useRouter();
  const searchParams = useSearchParams();
  const [isOpen, setIsOpen] = useState(defaultOpen);
  const [isLoading, setIsLoading] = useState(false);
  const [generatedPassword, setGeneratedPassword] = useState("");
  const [name, setName] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [nationalId, setNationalId] = useState("");
  const [copiedMessage, setCopiedMessage] = useState("");

  const [state, formAction, pending] = useActionState(
    async (currentState: any, formData: FormData) => {
      setIsLoading(true);
      const defaultValues = {
        name: formData.get("name") as string,
        password: formData.get("password") as string,
        phoneNumber: formData.get("phoneNumber") as string,
        nationalId: formData.get("nationalId") as string,
      };

      const result = await registerUser(currentState, formData);

      if (result.success) {
        router.push(`/dashboard/our-members/${result.data._id}`);
        return initialState;
      }

      setIsLoading(false); 
      return {
        ...result,
        defaultValues,
      };
    },
    initialState
  );

  const handleCopy = () => {
    navigator.clipboard.writeText(copiedMessage);
    toast.success("Copied!", { duration: 1500, position: "top-center" });
  };

  useEffect(() => {
    if (searchParams.get("register") !== "1") return;
    setIsOpen(true);
    const params = new URLSearchParams(searchParams.toString());
    params.delete("register");
    const query = params.toString();
    router.replace(query ? `/dashboard/our-members?${query}` : "/dashboard/our-members");
  }, [router, searchParams]);

  useEffect(() => {
    const randomDigits = Array.from({ length: 4 }, () =>
      Math.floor(Math.random() * 10)
    ).join("");
    const usedName = name.replace(/\s/g, "") + "-";
    const password = usedName + randomDigits;
    const message = `Hello ${name}
Welcome to The Mind Space! 🚀🌟

We’re so happy to have you as part of our community! 💚
You can now log in to our app using 
your 
Phone number: ${phoneNumber} 
Password: ${password}

Once you’re in, you’ll be able to:
-Book your classes
-Track your package and remaining sessions
✨ Stay connected with everything happening at The Mind Space.

If you need any help, feel free to reach out anytime.

The Mind Space Team 💫`;
    setCopiedMessage(message);
    setGeneratedPassword(password);
  }, [name, phoneNumber]);

  return (
    <div>
      {/* Full-screen loader when redirecting */}
      {isLoading && (
        <div className="fixed inset-0 flex items-center justify-center bg-black/50 z-50">
          <div className="bg-white p-6 rounded-xl shadow-md">
            <p className="text-lg font-semibold">Redirecting...</p>
          </div>
        </div>
      )}

      <RegisterMemberTrigger onClick={() => setIsOpen(true)} />

      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent className="z-50 w-[95vw] max-w-md sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-lg sm:text-xl font-semibold">
              Adding Member
            </DialogTitle>
            <DialogDescription className="text-sm">Add member data</DialogDescription>
          </DialogHeader>

          <form action={formAction} className="mt-4">
            <input type="hidden" name="password" defaultValue={generatedPassword} />

            <div className="flex flex-col space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
                <div className="space-y-2">
                  <Label htmlFor="register-member-name" className="text-sm font-medium">
                    Name
                  </Label>
                  <Input
                    id="register-member-name"
                    name="name"
                    type="text"
                    className="w-full min-h-[40px]"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                  />
                  {state?.errors &&
                    typeof state.errors == "object" &&
                    "name" in state.errors && (
                      <p className="text-destructive text-xs sm:text-sm">
                        {(state.errors as Record<string, string>).name}
                      </p>
                    )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="register-member-phone" className="text-sm font-medium">
                    Phone Number
                  </Label>
                  <Input
                    id="register-member-phone"
                    name="phoneNumber"
                    type="tel"
                    inputMode="numeric"
                    className="w-full min-h-[40px]"
                    value={phoneNumber}
                    onChange={(e) => setPhoneNumber(e.target.value)}
                    required
                  />
                  {state?.errors &&
                    typeof state.errors == "object" &&
                    "phoneNumber" in state.errors && (
                      <p className="text-destructive text-xs sm:text-sm">
                        {(state.errors as Record<string, string>).phoneNumber}
                      </p>
                    )}
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="register-member-national-id" className="text-sm font-medium">
                  National ID Number <span className="text-muted-foreground font-normal text-xs">(Optional)</span>
                </Label>
                <Input
                  id="register-member-national-id"
                  name="nationalId"
                  type="text"
                  placeholder="e.g. 29901011234567"
                  className="w-full min-h-[40px]"
                  value={nationalId}
                  onChange={(e) => setNationalId(e.target.value)}
                />
                {state?.errors &&
                  typeof state.errors == "object" &&
                  "nationalId" in state.errors && (
                    <p className="text-destructive text-xs sm:text-sm">
                      {(state.errors as Record<string, string>).nationalId}
                    </p>
                  )}
              </div>

              <div className="space-y-4 sm:space-y-6 w-full">
                <div className="space-y-2 w-full">
                  <Label className="text-sm font-medium">Generated Password</Label>
                  <div className="flex gap-2 sm:gap-3">
                    <Input
                      type="string"
                      readOnly
                      disabled
                      className="w-full min-h-[40px]"
                      value={generatedPassword}
                    />
                    <TooltipProvider>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Button
                            variant="outline"
                            type="button"
                            onClick={handleCopy}
                            className="min-h-[40px] px-3"
                            aria-label="Copy generated password"
                          >
                            <Copy className="h-4 w-4" />
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent side="top" className="text-xs">
                          Copy Password
                        </TooltipContent>
                      </Tooltip>
                    </TooltipProvider>
                  </div>
                  {state?.errors &&
                    typeof state.errors === "object" &&
                    "message" in state.errors &&
                    (state.errors as { message?: string }).message && (
                      <p className="text-destructive text-xs sm:text-sm">
                        {(state.errors as { message?: string }).message}
                      </p>
                    )}
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:justify-end gap-3 mt-6 sm:mt-8">
                <Button
                  type="button"
                  className="px-4 min-h-[40px] order-2 sm:order-1"
                  variant="outline"
                  onClick={() => setIsOpen(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  className="px-4 min-h-[40px] order-1 sm:order-2"
                  disabled={pending}
                  variant="default"
                >
                  {pending ? "Saving..." : "Save Changes"}
                </Button>
              </div>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
  