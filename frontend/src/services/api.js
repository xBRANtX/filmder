import axios from "axios";

export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL?.replace(/\/$/, "") ?? "http://localhost:8000";

const WS_BASE_URL =
  import.meta.env.VITE_WS_BASE_URL?.replace(/\/$/, "") ??
  API_BASE_URL.replace(/^http/, "ws");

const publicPaths = ["/", "/login", "/register", "/forgot-password"];

const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && typeof window !== "undefined") {
      const currentPath = window.location.pathname;
      const isPublicPath =
        publicPaths.includes(currentPath) || currentPath.startsWith("/reset-password/");

      if (!isPublicPath) {
        window.location.href = "/login";
      }
    }

    return Promise.reject(error);
  },
);

export const authAPI = {
  register: (userData) => api.post("/auth/register", userData).then((response) => response.data),
  login: (username, password) =>
    api
      .post("/auth/login", {
        username_or_email: username,
        password,
      })
      .then((response) => response.data),
  logout: () => api.post("/auth/logout").then((response) => response.data),
  forgotPassword: (email) => {
    const formData = new URLSearchParams();
    formData.append("email", email);
    return api.post("/auth/forgot-password", formData).then((response) => response.data);
  },
  verifyResetToken: (token) =>
    api.get(`/auth/reset-password/${token}/verify`).then((response) => response.data),
  resetPassword: (token, password) =>
    api
      .post(`/auth/reset-password/${token}`, {
        password,
      })
      .then((response) => response.data),
  getCurrentUser: () => api.get("/users/me").then((response) => response.data),
};

export const moviesAPI = {
  getAllMovies: (search) => {
    const params = search ? { search } : {};
    return api.get("/movies", { params }).then((response) => response.data);
  },

  getRecommendations: (userId) =>
    api.post(`/recommend/${userId}`).then((response) => response.data),

  sendFeedback: (movieId, type) =>
    api.post(`/movies/${movieId}/feedback`, { type }).then((response) => response.data),

  trackDetailsOpen: (movieId) =>
    api.post(`/movies/${movieId}/details-open`).then((response) => response.data),
};

export const usersAPI = {
  searchUsers: (query) =>
    api.get("/users/search", { params: { query } }).then((response) => response.data),
  getUserProfile: (userId) =>
    api.get(`/users/${userId}/profile`).then((response) => response.data),
  sendFriendRequest: (userId) =>
    api.post(`/users/${userId}/friend-request`).then((response) => response.data),
  respondToFriendRequest: (requestId, action) =>
    api
      .post(`/users/friend-requests/${requestId}/respond?action=${action}`)
      .then((response) => response.data),
  getFriends: () => api.get("/users/friends").then((response) => response.data),
  getNotifications: () =>
    api.get("/users/notifications").then((response) => response.data),
  markNotificationRead: (notificationId) =>
    api
      .post(`/users/notifications/${notificationId}/read`)
      .then((response) => response.data),

  removeFriend: (userId) =>
    api.delete(`/users/${userId}/friend`).then((response) => response.data),
};
export const swipeRoomsAPI = {
  createRoom: () => api.post("/swipe-rooms/create").then((response) => response.data),
  joinRoom: (code) =>
    api.post("/swipe-rooms/join", { code }).then((response) => response.data),
  getRoom: (code) => api.get(`/swipe-rooms/${code}`).then((response) => response.data),
  buildSocketUrl: (code) => `${WS_BASE_URL}/swipe-rooms/ws/${encodeURIComponent(code)}`,
};

export default api;
