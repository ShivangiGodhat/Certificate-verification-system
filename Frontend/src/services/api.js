import axios from 'axios';

const api = axios.create({
    baseURL: 'http://localhost:5000/api',
    headers: {
        'Content-Type': 'application/json'
    }
});

// Add a request interceptor to add the auth token
api.interceptors.request.use(
    (config) => {
        const token = localStorage.getItem('token');
        if (token) {
            config.headers['Authorization'] = `Bearer ${token}`;
        }
        return config;
    },
    (error) => Promise.reject(error)
);

// Add a response interceptor to handle auth errors globally
api.interceptors.response.use(
    (response) => response,
    (error) => {
        if (error.response && error.response.status === 401) {
            localStorage.removeItem('token');
            localStorage.removeItem('admin');
            // window.location.href = '/admin/login';
        }
        return Promise.reject(error);
    }
);

export const certificateAPI = {
    search: (id) => api.get(`/certificates/search/${id}`),
    download: (id) => api.get(`/certificates/download/${id}`)
};

export const adminAPI = {
    login: (credentials) => api.post(`/admin/login`, credentials),
    upload: (formData) => api.post(`/admin/upload`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
    }),
    getCertificates: (page = 1, limit = 50) => api.get(`/admin/certificates?page=${page}&limit=${limit}`),
    deleteCertificate: (id) => api.delete(`/admin/certificates/${id}`)
};

export default api;
