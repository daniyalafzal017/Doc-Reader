import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuthStore } from '../../../store/useAuthStore'
import { queryKeys } from '../../../config/queryKeys'
import {
  profileService,
  type UpdateProfilePayload,
} from '../services/profileService'
import type { UserAccount } from '../../../types/models'

export const useProfile = () => {
  const queryClient = useQueryClient()
  const { isAuthenticated, updateUser } = useAuthStore()

  const profileQuery = useQuery({
    queryKey: queryKeys.users.me(),
    queryFn: async () => {
      const data = await profileService.getMyProfile()
      updateUser({
        name: data.name,
        avatar: data.avatar,
        coverImage: data.coverImage,
        designation: data.designation,
        department: data.department,
        bio: data.bio,
        phone: data.phone,
        location: data.location,
      })
      return data
    },
    enabled: isAuthenticated,
  })

  const syncProfile = (updated: UserAccount) => {
    queryClient.setQueryData(queryKeys.users.me(), updated)
    updateUser({
      name: updated.name,
      avatar: updated.avatar,
      coverImage: updated.coverImage,
      designation: updated.designation,
      department: updated.department,
      bio: updated.bio,
      phone: updated.phone,
      location: updated.location,
    })
    queryClient.invalidateQueries({ queryKey: queryKeys.users.all() })
    queryClient.invalidateQueries({ queryKey: queryKeys.workspaces.all() })
    queryClient.invalidateQueries({ queryKey: queryKeys.folders.all() })
  }

  const updateMutation = useMutation({
    mutationFn: (payload: UpdateProfilePayload) =>
      profileService.updateProfile(payload),
    onSuccess: syncProfile,
  })

  const uploadAvatarMutation = useMutation({
    mutationFn: (file: File) => profileService.uploadAvatar(file),
    onSuccess: syncProfile,
  })

  const removeAvatarMutation = useMutation({
    mutationFn: () => profileService.removeAvatar(),
    onSuccess: syncProfile,
  })

  const uploadCoverMutation = useMutation({
    mutationFn: (file: File) => profileService.uploadCover(file),
    onSuccess: syncProfile,
  })

  const removeCoverMutation = useMutation({
    mutationFn: () => profileService.removeCover(),
    onSuccess: syncProfile,
  })

  return {
    profile: profileQuery.data || null,
    isLoading: profileQuery.isLoading,
    isError: profileQuery.isError,
    error: profileQuery.error,
    updateProfile: updateMutation.mutateAsync,
    isUpdating: updateMutation.isPending,
    uploadAvatar: uploadAvatarMutation.mutateAsync,
    isUploadingAvatar: uploadAvatarMutation.isPending,
    removeAvatar: removeAvatarMutation.mutateAsync,
    isRemovingAvatar: removeAvatarMutation.isPending,
    uploadCover: uploadCoverMutation.mutateAsync,
    isUploadingCover: uploadCoverMutation.isPending,
    removeCover: removeCoverMutation.mutateAsync,
    isRemovingCover: removeCoverMutation.isPending,
  }
}
