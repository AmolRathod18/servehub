import axios from "axios";

const api = axios.create({ baseURL: import.meta.env.VITE_API_URL || "/api" });
api.interceptors.request.use((config) => {
  const token = localStorage.getItem("servehub_token");
  if (token && config.headers.Authorization !== false) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

export function getErrorMessage(error) {
  const response = error.response?.data;
  if (response?.errors?.length) {
    return response.errors.map((item) => typeof item === "string" ? item : item.message).join(". ");
  }
  return response?.message || error.message || "Something went wrong";
}

export async function fetchPrivateFile(url) {
  const response = await api.get(url, { responseType: "blob" });
  return URL.createObjectURL(response.data);
}

export default api;
