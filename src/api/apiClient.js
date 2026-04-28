import axios from 'axios';

// Replace with your API Gateway URL (e.g., http://192.168.1.x:8080)
const BASE_URL = 'http://192.168.11.169:8080';

export const apiClient = axios.create({
  baseURL: BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 10000,
});

// Interceptor to handle expired tokens or errors globally
apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (error.response && error.response.status === 401) {
      // Handle unauthorized (e.g., logout user)
    }
    return Promise.reject(error);
  }
);
