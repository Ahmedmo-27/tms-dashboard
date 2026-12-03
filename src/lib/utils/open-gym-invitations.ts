import type { MemberPackage } from "@/components/ui/members/columns";

/** Packages that come with invitations and can be used right now, ending soonest first. */
export function getInvitationPackages(packages: MemberPackage[]): MemberPackage[] {
  return packages
    .filter((pkg) => pkg.memberPackageId && pkg.canInvite)
    .sort(
      (a, b) =>
        new Date(a.pkgEndDate).getTime() - new Date(b.pkgEndDate).getTime()
    );
}

/** Invitations already used on any of the member's packages, newest first. */
export function getUsedInvitations(packages: MemberPackage[]) {
  return packages
    .flatMap((pkg) =>
      (pkg.openGymInvitations ?? []).map((invitation) => ({
        ...invitation,
        packageName: pkg.name,
      }))
    )
    .sort(
      (a, b) => new Date(b.usedAt).getTime() - new Date(a.usedAt).getTime()
    );
}
