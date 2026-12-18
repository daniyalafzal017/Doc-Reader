/**
 * Unified API Client with network fallback to Mock Database (mockDb.ts)
 * Enables seamless offline and prototype frontend development while hitting
 * live API endpoints whenever the backend service is reachable.
 */
import { env } from "../config/env";
import { mockDb } from "../data/mockDb";

export interface ApiResponse<T = any> {
  data: T;
  status: number;
  message?: string;
}

class ApiClient {
  private baseUrl: string = (env.apiUrl || "http://localhost:8000").replace(/\/+$/, "");

  private buildUrl(endpoint: string): string {
    const cleanBase = this.baseUrl.endsWith("/api") && endpoint.startsWith("/api")
      ? this.baseUrl.slice(0, -4)
      : this.baseUrl;
    return `${cleanBase}${endpoint}`;
  }

  private getAuthHeaders(): HeadersInit {
    let token =
      localStorage.getItem("auth_token") ||
      sessionStorage.getItem("auth_token");

    if (!token) {
      try {
        const rawAuth = localStorage.getItem("intelli_auth");
        if (rawAuth) {
          const parsed = JSON.parse(rawAuth) as { token?: string | null };
          if (parsed?.token) token = parsed.token;
        }
      } catch {
        // ignore malformed storage
      }
    }

    return {
      "Content-Type": "application/json",
      Accept: "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
  }

  /**
   * Simulated delay for local mock fallbacks (creates realistic UI loading states)
   */
  private async simulateNetworkDelay(ms: number = 250): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve, ms));
  }

  async get<T>(
    endpoint: string,
    mockFallback?: () => T | Promise<T>,
  ): Promise<T> {
    try {
      const response = await fetch(this.buildUrl(endpoint), {
        method: "GET",
        headers: this.getAuthHeaders(),
      });
      if (response.ok) {
        return (await response.json()) as T;
      }
    } catch {
      // Backend not running / offline - fallback to mock logic
    }

    if (mockFallback) {
      await this.simulateNetworkDelay();
      return await mockFallback();
    }

    throw new Error(`API GET request failed for ${endpoint}`);
  }

  async post<T, B = any>(
    endpoint: string,
    body: B,
    mockFallback?: (payload: B) => T | Promise<T>,
  ): Promise<T> {
    try {
      const response = await fetch(this.buildUrl(endpoint), {
        method: "POST",
        headers: this.getAuthHeaders(),
        body: JSON.stringify(body),
      });
      if (response.ok) {
        return (await response.json()) as T;
      }
    } catch {
      // Backend not running / offline - fallback to mock logic
    }

    if (mockFallback) {
      await this.simulateNetworkDelay();
      return await mockFallback(body);
    }

    throw new Error(`API POST request failed for ${endpoint}`);
  }

  async put<T, B = any>(
    endpoint: string,
    body: B,
    mockFallback?: (payload: B) => T | Promise<T>,
  ): Promise<T> {
    try {
      const response = await fetch(this.buildUrl(endpoint), {
        method: "PUT",
        headers: this.getAuthHeaders(),
        body: JSON.stringify(body),
      });
      if (response.ok) {
        return (await response.json()) as T;
      }
    } catch {
      // Backend not running / offline - fallback to mock logic
    }

    if (mockFallback) {
      await this.simulateNetworkDelay();
      return await mockFallback(body);
    }

    throw new Error(`API PUT request failed for ${endpoint}`);
  }

  async delete<T>(
    endpoint: string,
    mockFallback?: () => T | Promise<T>,
  ): Promise<T> {
    try {
      const response = await fetch(this.buildUrl(endpoint), {
        method: "DELETE",
        headers: this.getAuthHeaders(),
      });
      if (response.ok) {
        return (await response.json()) as T;
      }
    } catch {
      // Backend not running / offline - fallback to mock logic
    }

    if (mockFallback) {
      await this.simulateNetworkDelay();
      return await mockFallback();
    }

    throw new Error(`API DELETE request failed for ${endpoint}`);
  }
}

export const apiClient = new ApiClient();
export { mockDb };
export default apiClient;
