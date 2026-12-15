"use client";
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
import { addPackageAction } from "@/lib/actions/package-actions";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Plus } from "lucide-react";
import { MultiSelect } from "../../multiselect";
import { Class } from "../../classes/columns";
import { Coach } from "../../coaches/columns";
import { CoachSearchSelect } from "@/components/ui/coach-search-select";
import { getCoaches } from "@/lib/data/coaches";
import { formatCategory, PACKAGE_CATEGORIES } from "@/lib/utils/catalog";
import { isOpenGymPackage } from "@/lib/utils/open-gym";
import { ClassRestrictionsEditor } from "../../packages/class-restrictions-editor";
import { ManagementBranchField } from "@/components/ui/management-branch-field";
import { useManagementBranchSelection } from "@/lib/hooks/use-management-branch-selection";

interface ActionState {
  success: boolean;
  errors: Record<string, string> | null;
  data: any | null;
  defaultValues?: {
    _id: string;
    name: string;
    numberOfSessions: string;
    expiryPeriod: string;
    price: string;
    notes?: string;
    openGymInvitations?: string;
    category: string;
    coachId?: string;
    opensClasses: string[];
  };
}

export function AddPackageDialog({
  classes,
  categories = PACKAGE_CATEGORIES as unknown as string[],
  coaches = [],
}: {
  classes: Class[];
  categories?: string[];
  coaches?: Coach[];
}) {
  const availableCategories =
    categories && categories.length > 0
      ? categories
      : (PACKAGE_CATEGORIES as unknown as string[]);

  const initialState: ActionState = {
    success: false,
    errors: null,
    data: null,
    defaultValues: {
      _id: "newId",
      name: "",
      numberOfSessions: "",
      expiryPeriod: "",
      price: "",
      notes: "",
      category: "",
      coachId: "",
      opensClasses: [],
    },
  };

  const classMap = new Map(classes.map((cls) => [cls.title, cls._id]));
  const classesOptions = classes.map((cls) => cls.title);

  const [availableCoaches, setAvailableCoaches] = useState<Coach[]>(coaches);
  const [selectedClassTitles, setSelectedClassTitles] = useState<string[]>([]);
  const [selectedClassIds, setSelectedClassIds] = useState<string[]>([]);
  const [selectedCoachId, setSelectedCoachId] = useState("");

  useEffect(() => {
    if (coaches && coaches.length > 0) {
      setAvailableCoaches(coaches);
    } else {
      getCoaches()
        .then((data) => {
          if (Array.isArray(data)) setAvailableCoaches(data);
        })
        .catch(() => {});
    }
  }, [coaches]);

  const [state, formAction, pending] = useActionState(
    async (currentState: any, formData: FormData) => {
      const defaultValues = {
        _id: "newId",
        name: formData.get("name") as string,
        numberOfSessions: formData.get("numberOfSessions") as string,
        expiryPeriod: formData.get("expiryPeriod") as string,
        price: formData.get("price") as string,
        notes: (formData.get("notes") as string) ?? "",
        openGymInvitations: (formData.get("openGymInvitations") as string) ?? "",
        category: formData.get("category") as string,
        coachId: formData.get("coachId") as string,
        opensClasses: selectedClassIds,
      };
      const result = await addPackageAction(currentState, formData);

      if (result.success) {
        setIsOpen(false);
        setSelectedCoachId("");
        setSelectedCategory("");
        setSelectedClassTitles([]);
        setSelectedClassIds([]);
        setClassRestrictions([]);
        return initialState;
      }
      return {
        ...result,
        defaultValues,
      };
    },
    initialState
  );

  const {
    locationId,
    setModalLocationId,
    needsBranchSelection,
    hasLocationId,
    resetModalBranch,
  } = useManagementBranchSelection();

  const [isOpen, setIsOpen] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState("");
  const [classRestrictions, setClassRestrictions] = useState<
    { cid: string; limit: number }[]
  >([]);

  const handleOpenChange = (open: boolean) => {
    setIsOpen(open);
    if (open) {
      resetModalBranch();
      setSelectedCoachId("");
      setSelectedCategory("");
      setSelectedClassTitles([]);
      setSelectedClassIds([]);
      setClassRestrictions([]);
    }
  };

  return (
    <div>
      <Button
        onClick={() => handleOpenChange(true)}
        className="w-full sm:w-auto"
      >
        <Plus className="mr-2 h-4 w-4" />
        <span className="hidden sm:inline">Add Package</span>
        <span className="sm:hidden">Add</span>
      </Button>
      <Dialog open={isOpen} onOpenChange={handleOpenChange}>
        <DialogContent className="max-w-[95vw] sm:max-w-[425px] max-h-[90vh] overflow-y-auto z-50">
          <DialogHeader>
            <DialogTitle className="text-xl font-semibold">
              Adding a new package
            </DialogTitle>
            <DialogDescription>Edit package data</DialogDescription>
          </DialogHeader>
          <form action={formAction} className="mt-4">
            {state?.errors && "message" in state.errors && state.errors.message && (
              <div className="mb-4 rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
                {state.errors.message}
              </div>
            )}
            {selectedClassIds.map((classId) => (
              <input
                key={classId}
                type="hidden"
                name="opensClasses"
                value={classId}
              />
            ))}
            <div className="space-y-6">
              <div className="space-y-2">
                <Label htmlFor="name" className="text-sm font-medium">
                  Package Name
                </Label>
                <Input
                  id="name"
                  name="name"
                  type="text"
                  defaultValue={state?.defaultValues?.name}
                />
                {state?.errors && "name" in state.errors && (
                  <p className="text-destructive text-sm">
                    {state.errors.name}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
                <div className="space-y-2">
                  <Label className="text-sm font-medium">Sessions</Label>
                  <Input
                    name="numberOfSessions"
                    type="number"
                    min={1}
                    className="w-full"
                    defaultValue={state?.defaultValues?.numberOfSessions}
                  />
                  {state?.errors && "numberOfSessions" in state.errors && (
                    <p className="text-destructive text-sm">
                      {state.errors.numberOfSessions}
                    </p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label className="text-sm font-medium">Expiry (days)</Label>
                  <Input
                    name="expiryPeriod"
                    type="number"
                    min={1}
                    max={365}
                    className="w-full"
                    defaultValue={state?.defaultValues?.expiryPeriod}
                  />
                  {state?.errors && "expiryPeriod" in state.errors && (
                    <p className="text-destructive text-sm">
                      {state.errors.expiryPeriod}
                    </p>
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <Label className="text-sm font-medium">Price</Label>
                <Input
                  name="price"
                  type="number"
                  min={0}
                  step="any"
                  className="w-full"
                  defaultValue={state?.defaultValues?.price}
                />
                {state?.errors && "price" in state.errors && (
                  <p className="text-destructive text-sm">
                    {state.errors.price}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="notes" className="text-sm font-medium">
                  Notes (optional)
                </Label>
                <Input
                  id="notes"
                  name="notes"
                  type="text"
                  placeholder="e.g. Can’t book Reformer Pilates classes"
                  className="w-full"
                  defaultValue={state?.defaultValues?.notes}
                />
                {state?.errors && "notes" in state.errors && (
                  <p className="text-destructive text-sm">
                    {state.errors.notes}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <Label className="text-sm font-medium">Opens Classes</Label>
                <MultiSelect
                  placeholder="Select classes"
                  selected={selectedClassTitles}
                  options={classesOptions}
                  onChange={(selected) => {
                    setSelectedClassTitles(selected);
                    setSelectedClassIds(
                      selected.map((title) => classMap.get(title) || "")
                    );
                  }}
                />
              </div>

              <input
                type="hidden"
                name="classRestrictions"
                value={JSON.stringify(classRestrictions)}
              />
              <ClassRestrictionsEditor
                opensClasses={selectedClassIds.map((id, i) => ({
                  _id: id,
                  title: selectedClassTitles[i] ?? id,
                }))}
                onChange={setClassRestrictions}
              />

              <div className="space-y-2">
                <Label className="text-sm font-medium">Category</Label>
                <input type="hidden" name="category" value={selectedCategory} />
                <Select
                  value={selectedCategory || undefined}
                  disabled={pending}
                  onValueChange={setSelectedCategory}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Select a category" />
                  </SelectTrigger>
                  <SelectContent>
                    {availableCategories.length === 0 ? (
                      <SelectItem value="_empty" disabled>
                        No categories available
                      </SelectItem>
                    ) : (
                      availableCategories.map((category) => (
                        <SelectItem
                          key={category}
                          value={category}
                          className="hover:bg-accent"
                        >
                          {formatCategory(category)}
                        </SelectItem>
                      ))
                    )}
                  </SelectContent>
                </Select>
                {state?.errors && "category" in state.errors && (
                  <p className="text-destructive text-sm">
                    {state.errors.category}
                  </p>
                )}
              </div>

              {isOpenGymPackage(selectedCategory) && (
                <div className="space-y-2">
                  <Label htmlFor="openGymInvitations" className="text-sm font-medium">
                    Open gym invitations
                  </Label>
                  <Input
                    id="openGymInvitations"
                    name="openGymInvitations"
                    type="number"
                    min={0}
                    max={999}
                    step={1}
                    defaultValue={state?.defaultValues?.openGymInvitations ?? "0"}
                  />
                  <p className="text-xs text-muted-foreground">
                    Guests a member can bring per subscription.
                  </p>
                </div>
              )}

              {selectedCategory === "PERSONAL_TRAINING" && (
                <div className="space-y-2">
                  <Label className="text-sm font-medium">Assign Coach</Label>
                  <input type="hidden" name="coachId" value={selectedCoachId} />
                  <CoachSearchSelect
                    coaches={availableCoaches}
                    value={selectedCoachId}
                    onChange={setSelectedCoachId}
                    disabled={pending}
                  />
                  {state?.errors && "coachId" in state.errors && (
                    <p className="text-destructive text-sm">
                      {state.errors.coachId}
                    </p>
                  )}
                </div>
              )}

              {selectedCategory === "OPEN_GYM" && (
                <ManagementBranchField
                  locationId={locationId}
                  onLocationChange={setModalLocationId}
                  needsBranchSelection={needsBranchSelection}
                  disabled={pending}
                />
              )}
            </div>

            {state?.errors &&
              typeof state.errors === "object" &&
              "message" in state.errors &&
              state.errors.message && (
                <p className="text-destructive text-sm mt-4">
                  {state.errors.message}
                </p>
              )}

            <div className="flex flex-col sm:flex-row justify-end gap-3 mt-8">
              <Button
                type="button"
                className="px-4 w-full sm:w-auto"
                variant="outline"
                onClick={() => setIsOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                className="px-4 w-full sm:w-auto"
                disabled={
                  pending ||
                  (selectedCategory === "OPEN_GYM" && !hasLocationId) ||
                  (selectedCategory === "PERSONAL_TRAINING" && !selectedCoachId)
                }
                variant="default"
              >
                {pending ? "Saving..." : "Save Changes"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
