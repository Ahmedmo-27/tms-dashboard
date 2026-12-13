"use client";

import { useAppDispatch, useAppSelector } from "@/lib/hooks";
import { LogOut } from "lucide-react";
import { logoutAction } from "@/lib/actions/auth-actions";
import { clearClientToken } from "@/lib/client-token";
import { logout } from "@/lib/store/features/authSlice";
import { logoutCoach } from "@/lib/store/features/coachSlice";
import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { isBranchScopedRole } from "@/lib/config/roles";

export function UserInfo() {
  const router = useRouter();
  const user = useAppSelector((state) => state.auth.user);
  if(!user){
    // router.push('/login')
  }
  const dispatch = useAppDispatch();
  const [state, formAction, pending] = useActionState(async () => {
    clearClientToken();
    return logoutAction();
  }, {
    success: false,
    errors: null,
    data: null,
  });
  useEffect(() => {
    if (state?.success) {
      dispatch(logout());
      dispatch(logoutCoach());
      router.push("/login");
    }
  }, [state?.success, dispatch, router]);
  return (
    <form action={formAction}>
        {user?<div className="flex space-x-1 justify-between items-center">
        <div>
          <p className="text-lg">
            Welcome <span className="text-md opacity-60">{user.name}</span>
          </p>
          {isBranchScopedRole(user.role as string) &&
            (user as { branchName?: string }).branchName && (
            <p className="text-xs text-muted-foreground">
              {(user as { branchName?: string }).branchName} branch
            </p>
          )}
        </div>
        <button type="submit" disabled={pending}>
          <LogOut className="size-5 mr-4 cursor-pointer" />
        </button>
      </div>:
      <div className="text-lg font-bold">I'll Miss Youu</div>}
    </form>
  );
}
