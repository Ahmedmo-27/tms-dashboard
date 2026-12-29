"use client";

/**
 * The larger dialogs, downloaded when they are first opened instead of with the
 * page. Import from here on pages; the props are the same as the originals.
 */
import { useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { lazyDialog, lazyDialogWithTrigger, type LazyTriggerProps } from "@/components/lazy-dialog";
import {
  BookMemberClassTrigger,
  EditScanTrigger,
  RegisterMemberTrigger,
  ScheduleClassTrigger,
  SettleClassTrigger,
  WalkInTrigger,
} from "./triggers";

const events = ({ onClick, onPointerEnter, onFocus, "aria-busy": busy }: LazyTriggerProps) => ({
  onClick,
  onPointerEnter,
  onFocus,
  "aria-busy": busy,
});

// Opened from outside with `open` / `onOpenChange`
export const SubPackage = lazyDialog(() => import("./member package/sub-package").then((m) => m.default));
export const AddClasses = lazyDialog(() => import("./member package/add-classes").then((m) => m.default));
export const RecordPastSessionsDialog = lazyDialog(() =>
  import("./member package/record-past-sessions-dialog").then((m) => m.default)
);
export const ExtendPackage = lazyDialog(() => import("./member package/extend-package").then((m) => m.default));
export const CancelPackageDialog = lazyDialog(() => import("./member package/cancel-package").then((m) => m.default));
export const FreezePackageDialog = lazyDialog(() =>
  import("./freeze/freeze-package-dialog").then((m) => m.FreezePackageDialog)
);
export const BookClass = lazyDialog(() => import("./member-bookings/book-class").then((m) => m.default));
export const EditMemberDialog = lazyDialog(() => import("./members/edit-member-dialog").then((m) => m.EditMemberDialog));
export const OpenGymDropInDialog = lazyDialog(() =>
  import("./open-gym/open-gym-drop-in-dialog").then((m) => m.OpenGymDropInDialog)
);
export const OpenGymSubscribeDialog = lazyDialog(() =>
  import("./open-gym/open-gym-subscribe-dialog").then((m) => m.OpenGymSubscribeDialog)
);
export const PtDropInDialog = lazyDialog(() => import("./pt/pt-drop-in-dialog").then((m) => m.PtDropInDialog));
export const AddGuestPackage = lazyDialog(() => import("./package/add-guest-package").then((m) => m.default));
export const AddNonMemberPackage = lazyDialog(() =>
  import("./package/add-non-member-package").then((m) => m.AddNonMemberPackage)
);
export const BookNonUserDialog = lazyDialog(() => import("./schedule/book-non-user").then((m) => m.BookNonUserDialog));
export const AddToWaitlistDialog = lazyDialog(() =>
  import("./schedule/add-to-waitlist-dialog").then((m) => m.AddToWaitlistDialog)
);
export const EditSlotsDialog = lazyDialog(() => import("./schedule/edit-slots").then((m) => m.default));
export const EditClassComponent = lazyDialog(() => import("./schedule/edit-class").then((m) => m.EditClassComponent));
export const CancelClassDialog = lazyDialog(() => import("./schedule/cancel-class").then((m) => m.default));

// Opened by their own button
export const EditScanRow = lazyDialogWithTrigger(
  () => import("./scans/edit-scan-row").then((m) => m.EditScanRow),
  (props) => <EditScanTrigger {...events(props)} />
);
export const PaymentSelectorDialog = lazyDialogWithTrigger(
  () => import("./scans/payment-selector-dialog").then((m) => m.PaymentSelectorDialog),
  (props) => (
    <div>
      <SettleClassTrigger {...events(props)} />
    </div>
  )
);
export const AddWalkIn = lazyDialogWithTrigger(
  () => import("./scans/add-walk-in").then((m) => m.AddWalkIn),
  (props) => (
    <div>
      <WalkInTrigger compact={props.compact} {...events(props)} />
    </div>
  )
);
export const ScheduleClass = lazyDialogWithTrigger(
  () => import("./schedule/schedule-class").then((m) => m.ScheduleClass),
  (props) => (
    <div>
      <ScheduleClassTrigger date={props.date} {...events(props)} />
    </div>
  )
);
export const BookMemberClassDialog = lazyDialogWithTrigger(
  () => import("./schedule/book-member-class").then((m) => m.BookMemberClassDialog),
  (props) => (
    <div>
      <BookMemberClassTrigger {...events(props)} />
    </div>
  )
);
const RegisterMemberDialog = lazyDialogWithTrigger(
  () => import("./members/register-member").then((m) => m.RegisterMember),
  (props) => <RegisterMemberTrigger {...events(props)} />
);
/** Search's "Add member" links here with ?register=1; the dialog clears it once open. */
export function RegisterMember() {
  return <RegisterMemberDialog openNow={useSearchParams().get("register") === "1"} />;
}
export const PtDropInButton = lazyDialogWithTrigger(
  () => import("./pt/pt-drop-in-dialog").then((m) => m.PtDropInDialog),
  (props) => (
    <Button type="button" variant={props.triggerVariant ?? "outline"} size="sm" className={props.triggerClassName} {...events(props)}>
      {props.triggerLabel}
    </Button>
  )
);
export const OpenGymDropInButton = lazyDialogWithTrigger(
  () => import("./open-gym/open-gym-drop-in-dialog").then((m) => m.OpenGymDropInDialog),
  (props) => (
    <div>
      <Button variant={props.triggerVariant ?? "outline"} size="sm" className={props.triggerClassName} {...events(props)}>
        {props.triggerLabel}
      </Button>
    </div>
  )
);
export const PtPricingButton = lazyDialogWithTrigger(
  () => import("./pt/pt-pricing-dialog").then((m) => m.PtPricingDialog),
  (props) => (
    <div>
      <Button variant={props.variant} size={props.size} className={props.triggerClassName} {...events(props)}>
        <span className="truncate">{props.triggerLabel}</span>
      </Button>
    </div>
  )
);
export const PtSettleDialog = lazyDialogWithTrigger(
  () => import("./pt/pt-settle-dialog").then((m) => m.PtSettleDialog),
  (props) => {
    const { onClick, ...rest } = events(props);
    return props.trigger ? (
      <span onClick={onClick} {...rest}>
        {props.trigger}
      </span>
    ) : (
      <SettleClassTrigger {...events(props)} />
    );
  }
);
export const SubPackageButton = lazyDialogWithTrigger(
  () => import("./member package/sub-package").then((m) => m.default),
  (props) => (
    <Button variant="outline" size="sm" {...events(props)}>
      Add Package
    </Button>
  )
);
export const BookClassButton = lazyDialogWithTrigger(
  () => import("./member-bookings/book-class").then((m) => m.default),
  (props) => (
    <Button variant="outline" size="sm" {...events(props)}>
      Book a class
    </Button>
  )
);
