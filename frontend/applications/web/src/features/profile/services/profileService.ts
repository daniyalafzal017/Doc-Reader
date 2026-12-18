import { apiClient } from '../../../api/apiClient'
import { API_ENDPOINTS } from '../../../api/endpoints'
import type { UserAccount } from '../../../types/models'

export interface UpdateProfilePayload {
  name?: string
  designation?: string
  department?: string
  bio?: string
  phone?: string
  location?: string
}

export const profileService = {
  getMyProfile: async (): Promise<UserAccount> => {
    return apiClient.get<UserAccount>(API_ENDPOINTS.USERS.ME)
  },

  updateProfile: async (payload: UpdateProfilePayload): Promise<UserAccount> => {
    return apiClient.patch<UserAccount, UpdateProfilePayload>(
      API_ENDPOINTS.USERS.UPDATE_ME,
      payload
    )
  },

  uploadAvatar: async (file: File): Promise<UserAccount> => {
    const formData = new FormData()
    formData.append('file', file)
    return apiClient.postFormData<UserAccount>(
      API_ENDPOINTS.USERS.AVATAR_UPLOAD,
      formData
    )
  },

  removeAvatar: async (): Promise<UserAccount> => {
    return apiClient.delete<UserAccount>(API_ENDPOINTS.USERS.AVATAR_DELETE)
  },

  uploadCover: async (file: File): Promise<UserAccount> => {
    const formData = new FormData()
    formData.append('file', file)
    return apiClient.postFormData<UserAccount>(
      API_ENDPOINTS.USERS.COVER_UPLOAD,
      formData
    )
  },

  removeCover: async (): Promise<UserAccount> => {
    return apiClient.delete<UserAccount>(API_ENDPOINTS.USERS.COVER_DELETE)
  },
}
