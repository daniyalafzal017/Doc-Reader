import { env } from '../config/env'
import { useAuthStore } from '../store/useAuthStore'

class ApiClient {
  private baseUrl: string = (env.apiUrl || 'http://localhost:8000').replace(/\/+$/, '')

  private buildUrl(endpoint: string): string {
    const cleanBase =
      this.baseUrl.endsWith('/api') && endpoint.startsWith('/api')
        ? this.baseUrl.slice(0, -4)
        : this.baseUrl
    return `${cleanBase}${endpoint}`
  }

  private getToken(): string | null {
    try {
      const rawAuth = localStorage.getItem('intelli_auth')
      if (rawAuth) {
        const parsed = JSON.parse(rawAuth) as { token?: string | null }
        if (parsed?.token) return parsed.token
      }
    } catch {
      // ignore malformed storage
    }
    return (
      localStorage.getItem('auth_token') ||
      sessionStorage.getItem('auth_token') ||
      null
    )
  }

  private getHeaders(includeJsonContentType = true): HeadersInit {
    const token = this.getToken()
    return {
      Accept: 'application/json',
      ...(includeJsonContentType ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    }
  }

  private async handleResponse<T>(response: Response, endpoint: string): Promise<T> {
    const text = await response.text()
    let data: unknown = null
    try {
      data = text ? JSON.parse(text) : {}
    } catch {
      data = { message: text }
    }

    if (
      response.status === 401 &&
      !endpoint.includes('/auth/login') &&
      !endpoint.includes('/auth/register') &&
      !endpoint.includes('/admin/auth/login')
    ) {
      useAuthStore.getState().logout()
    }

    if (!response.ok) {
      const errObj = data as {
        error?: string
        message?: string
        details?: unknown
      } | null
      const apiError = new Error(
        errObj?.error || errObj?.message || `Request failed (HTTP ${response.status})`
      ) as Error & { status?: number; details?: unknown }
      apiError.status = response.status
      apiError.details = errObj?.details
      throw apiError
    }

    return data as T
  }

  async get<T>(endpoint: string): Promise<T> {
    const response = await fetch(this.buildUrl(endpoint), {
      method: 'GET',
      credentials: 'include',
      headers: this.getHeaders(false),
    })
    return this.handleResponse<T>(response, endpoint)
  }

  async post<T, B = unknown>(endpoint: string, body: B): Promise<T> {
    const response = await fetch(this.buildUrl(endpoint), {
      method: 'POST',
      credentials: 'include',
      headers: this.getHeaders(true),
      body: JSON.stringify(body),
    })
    return this.handleResponse<T>(response, endpoint)
  }

  async put<T, B = unknown>(endpoint: string, body: B): Promise<T> {
    const response = await fetch(this.buildUrl(endpoint), {
      method: 'PUT',
      credentials: 'include',
      headers: this.getHeaders(true),
      body: JSON.stringify(body),
    })
    return this.handleResponse<T>(response, endpoint)
  }

  async patch<T, B = unknown>(endpoint: string, body: B): Promise<T> {
    const response = await fetch(this.buildUrl(endpoint), {
      method: 'PATCH',
      credentials: 'include',
      headers: this.getHeaders(true),
      body: JSON.stringify(body),
    })
    return this.handleResponse<T>(response, endpoint)
  }

  async delete<T>(endpoint: string): Promise<T> {
    const response = await fetch(this.buildUrl(endpoint), {
      method: 'DELETE',
      credentials: 'include',
      headers: this.getHeaders(false),
    })
    return this.handleResponse<T>(response, endpoint)
  }

  async postFormData<T>(endpoint: string, formData: FormData): Promise<T> {
    const response = await fetch(this.buildUrl(endpoint), {
      method: 'POST',
      credentials: 'include',
      headers: this.getHeaders(false),
      body: formData,
    })
    return this.handleResponse<T>(response, endpoint)
  }

  async getText(endpoint: string): Promise<string> {
    const token = this.getToken()
    const response = await fetch(this.buildUrl(endpoint), {
      method: 'GET',
      credentials: 'include',
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    })
    const text = await response.text()
    if (!response.ok) {
      throw new Error(`Failed to load file content (HTTP ${response.status})`)
    }
    return text
  }

  getStreamUrl(endpoint: string): string {
    const url = this.buildUrl(endpoint)
    const token = this.getToken()
    if (!token) return url
    const sep = url.includes('?') ? '&' : '?'
    return `${url}${sep}token=${encodeURIComponent(token)}`
  }
}

export const apiClient = new ApiClient()
export default apiClient
