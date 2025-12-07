import axios from 'axios';

const API_URL = 'http://localhost:5000/api';

const api = axios.create({
    baseURL: API_URL,
    headers: {
        'Content-Type': 'application/json',
    },
});

// Add a request interceptor to include the token in headers if it exists
api.interceptors.request.use(
    (config) => {
        const user = localStorage.getItem('scholar_session_user');
        if (user) {
            // Assuming we might add JWT later, for now just passing user ID if needed or nothing
            // const token = JSON.parse(user).token;
            // if (token) {
            //     config.headers.Authorization = `Bearer ${token}`;
            // }
        }
        return config;
    },
    (error) => Promise.reject(error)
);

export default api;
