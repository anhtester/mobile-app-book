import qs from 'qs';
import rootAxios from 'axios';

import { useAuth } from 'src/store/auth';
import { isDesktop } from 'src/desktop/desktop';

const PRODUCTION_URL = 'https://book.anhtester.com';

// Bản build (build, build:android, build:ios) LUÔN dùng production, bỏ qua mọi .env.
// Chỉ khi `bun run dev` mới đọc VITE_API_URL từ .env. Đặt rỗng để gọi `/api` tương đối,
// đi qua proxy của Vite sang backend localhost:4566 (backend không bật CORS).
// Bản desktop (Electron) luôn gọi `/api` tương đối: main process chuyển tiếp sang backend
// (electron/main.cjs), dev thì qua proxy Vite.
export const URLBASE = isDesktop
  ? ''
  : import.meta.env.PROD
    ? PRODUCTION_URL
    : (import.meta.env.VITE_API_URL ?? PRODUCTION_URL);

// Biến để đồng bộ hóa làm mới token
let isRefreshing = false;
let failedQueue = [] as any[];

const processQueue = <T>(error: T, token = null) => {
  failedQueue.forEach((prom) => {
    if (error) {
      prom.reject(error);
    } else {
      prom.resolve(token);
    }
  });
  failedQueue = [];
};



// Tạo instance Axios
const axios = rootAxios.create({
  baseURL: `${URLBASE}/api`,
  timeout: 10000, // Timeout 10 giây
});

// Interceptor cho request
axios.interceptors.request.use(
  (config) => {

    const token = localStorage.getItem('accessToken');
    if (token) {
      try {
        // Kiểm tra token hợp lệ (có thể thêm logic kiểm tra JWT nếu cần)
        config.headers.Authorization = `Bearer ${token}`;
      } catch (e) {
        console.warn('Invalid token format:', e);
      }
    }

    // Cấu hình paramsSerializer
    config.paramsSerializer = {
      serialize: (params) => qs.stringify(params, { arrayFormat: 'repeat' }),
    };

    return config;
  },
  (error) => Promise.reject(error)
);

// Interceptor cho response
axios.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    // 401 của /login là sai mật khẩu, không phải token hết hạn. /refetch-token trả 401 mà cũng
    // vào nhánh làm mới thì tự chờ chính nó trong hàng đợi ⇒ treo. Giống bản web (2026-11-25)
    const url = String(originalRequest?.url ?? '');
    const isAuthEndpoint = ['/login', '/register', '/refetch-token'].some((p) => url.endsWith(p));

    // Kiểm tra lỗi 401 và chưa retry
    if (
      error.response?.status === 401 &&
      originalRequest &&
      !isAuthEndpoint &&
      !originalRequest._retry &&
      !originalRequest.skipAuth
    ) {
      originalRequest._retry = true;

      if (isRefreshing) {
        // Thêm request vào queue nếu đang làm mới token
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        })
          .then((token) => {
            originalRequest.headers.Authorization = `Bearer ${token}`;
            return axios(originalRequest);
          })
          .catch((err) => Promise.reject(err));
      }

      isRefreshing = true;

      try {
        const response = await axios.post(
          '/refetch-token',
          {},
          { withCredentials: true } // Bỏ qua auth cho refetch-token
        );

        const newToken = response.data?.accessToken;
        if (!newToken) {
          throw new Error('Invalid token response');
        }

        localStorage.setItem('accessToken', newToken);
        processQueue(null, newToken);

        // Cập nhật header cho request gốc
        originalRequest.headers.Authorization = `Bearer ${newToken}`;
        return axios(originalRequest);
      } catch (refreshError) {
        processQueue(refreshError, null);
        // Xử lý lỗi làm mới token (ví dụ: đăng xuất)
        console.error('Token refresh failed:', refreshError);
        localStorage.removeItem('accessToken');
        useAuth.getState().setAuth(null);
        // Có thể thêm logic chuyển hướng đến trang đăng nhập
        // window.location.href = '/login';
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(error);
  }
);


export { axios };

