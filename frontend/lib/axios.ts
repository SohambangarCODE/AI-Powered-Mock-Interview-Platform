import axios from 'axios';

const axiosInstance = axios.create({
    baseURL: process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000',
    timeout: 15000,
});

// Endpoints where a 401 means "these credentials are wrong", not "your session
// expired". Their callers show the server's message (e.g. "Invalid
// credentials. 3 attempts remaining."), so they must not trigger the global
// logout-and-redirect below — that full page reload wiped the error message
// off the login page before it could be read.
const CREDENTIAL_CHECK_ENDPOINTS = [
    '/api/auth/login',
    '/api/auth/register',
    '/api/auth/change-password',
    '/api/auth/forgot-password',
    '/api/auth/reset-password',
    '/api/auth/verify-email',
    '/api/auth/resend-verification',
];

const isCredentialCheck = (url?: string) =>
    !!url && CREDENTIAL_CHECK_ENDPOINTS.some((path) => url.startsWith(path));

// ── Request interceptor — attach token automatically ──────
axiosInstance.interceptors.request.use(
    (config) => {
        // runs in browser only
        if (typeof window !== 'undefined') {
            const token = localStorage.getItem('token');
            if (token) {
                config.headers.Authorization = `Bearer ${token}`;
            }
        }
        return config;
    },
    (error) => Promise.reject(error)
);

// ── Response interceptor — handle expired sessions globally ──
axiosInstance.interceptors.response.use(
    (response) => response,
    (error) => {
        const sentToken = !!error.config?.headers?.Authorization;

        if (
            error.response?.status === 401 &&
            sentToken &&
            !isCredentialCheck(error.config?.url) &&
            typeof window !== 'undefined'
        ) {
            // The stored session is no longer valid: clear it and send the
            // user to log in again (unless they are already there).
            localStorage.removeItem('token');
            localStorage.removeItem('user');
            if (window.location.pathname !== '/login') {
                window.location.assign('/login');
            }
        }
        return Promise.reject(error);
    }
);

export default axiosInstance;
