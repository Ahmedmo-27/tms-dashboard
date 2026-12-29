import { cachedReference } from "@/lib/data/reference-cache";
import { tms } from "@/lib/tms-api";

export const getCoaches = async (fresh = false) => {
  try {
    return await cachedReference(
      "coaches",
      async () => (await tms.get("/admin/coaches")).data.data,
      fresh
    );
  } catch (error) {
    throw error;
  }
};

export const addCoach = async (coach: {
  coachName: string;
  phoneNumber: string;
}) => {
  try {
    const response = await tms.post("/admin/coaches", coach);
    return response.data;
  } catch (error) {
    throw error;
  }
};

export const editCoach = async (
  id: string,
  coach: { coachName?: string; phoneNumber?: string }
) => {
  try {
    const response = await tms.patch(`/admin/coaches/${id}`, coach);
    return response.data;
  } catch (error) {
    throw error;
  }
};
