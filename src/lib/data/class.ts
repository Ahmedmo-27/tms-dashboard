import { cachedReference } from "@/lib/data/reference-cache";
import { tms } from "@/lib/tms-api";
import { Class } from "@/components/ui/classes/columns";

export const getClasses = async (locationId?: string, fresh = false) => {
  try {
    const params = locationId ? { locationId } : undefined;
    return await cachedReference(
      `classes|${locationId ?? ""}`,
      async () => (await tms.get("/admin/class", { params })).data.data,
      fresh
    );
  } catch (error) {
    console.error(error);
    throw error;
  }
};

export const addClass = async (cls: Class) => {
  try {
    const requestBody = {
      title: cls.title,
      price: cls.price,
      category: cls.category,
      locations: cls.locations,
      defaultDuration: cls.defaultDuration,
    };
    const response = await tms.post("admin/class", requestBody);
    return response.data;
  } catch (error) {
    console.error(error);
    throw error;
  }
};

export const editClass = async (cls: Class) => {
  try {
    const requestBody = {
      title: cls.title,
      price: cls.price,
      category: cls.category,
      locations: cls.locations,
      defaultDuration: cls.defaultDuration,
    };
    const response = await tms.patch(`admin/class/${cls._id}`, requestBody);
    return response.data;
  } catch (error) {
    console.error(error);
    throw error;
  }
};

export const deleteClass = async (classId: string) => {
  try {
    const response = await tms.delete(`admin/class/${classId}`);
    return response.data;
  } catch (error) {
    console.error(error);
    throw error;
  }
};
