import axios, { type InternalAxiosRequestConfig } from "axios";
import { clearClientToken, getClientToken } from "./client-token";
import { clearReferenceCacheAfterWrite } from "./data/reference-cache";
import { ApiError, UnauthorizedError } from "@/core/api-error";

const API_URL =
  process.env.NEXT_PUBLIC_TMS_API_URL ||
  (typeof window !== "undefined" ? window.location.origin : "");

if (!API_URL && typeof window === "undefined") {
  console.warn("NEXT_PUBLIC_TMS_API_URL environment variable is not set");
}

export const tms = axios.create({
  baseURL: API_URL,
  withCredentials: true,
  headers: {
    "Content-Type": "application/json",
    Accept: "application/json",
  },
  timeout: 30000,
});

/** The token a request was sent with, so a 401 can tell whether a newer one exists. */
type AuthedConfig = InternalAxiosRequestConfig & { _authToken?: string | null; _authRetried?: boolean };

tms.interceptors.response.use(
  (response) => {
    clearReferenceCacheAfterWrite(response.config.method, response.config.url);
    return response;
  },
  async (error) => {
    const apiError = ApiError.handle(error);
    if (apiError instanceof UnauthorizedError && typeof window !== "undefined") {
      // The cached token may be stale (logged out or switched account in
      // another tab). Drop it, and retry once if the cookie now holds a
      // different token.
      clearClientToken();
      const config = error?.config as AuthedConfig | undefined;
      if (config && !config._authRetried) {
        const fresh = await getClientToken().catch(() => null);
        if (fresh && fresh !== config._authToken) {
          config._authRetried = true;
          return tms.request(config);
        }
      }
      try {
        localStorage.removeItem("persist:root");
      } catch {
        /* ignore */
      }
    }
    return Promise.reject(apiError);
  }
);

tms.interceptors.request.use(
  async (config) => {
    try {
      const token = await getClientToken();
      (config as AuthedConfig)._authToken = token;
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
      return config;
    } catch {
      return config;
    }
  },
  (error) => Promise.reject(error)
);
