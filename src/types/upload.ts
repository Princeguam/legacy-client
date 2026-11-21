export type UploadKind = 'avatar' | 'receipt' | 'image'
export type UploadedFile = { fileUrl: string; bucket: string; key: string; mimeType: string; originalName: string }
export type FileSelection = {
    file: File | null
    error: string
    uploadError: string
    uploading: boolean
    uploadedUrl?: string
    ready: boolean
    select: (file: File) => void
    remove: () => void
    clearError: () => void
    retryUpload: () => void
}
export type SelectedImageUpload = { id: string; file: File; uploading: boolean; uploadError: string; uploadedUrl?: string }
export type ImageSelections = {
    images: SelectedImageUpload[]
    error: string
    ready: boolean
    uploading: boolean
    add: (files: readonly File[]) => void
    remove: (id: string) => void
    retry: (id: string) => void
    clear: () => void
    clearError: () => void
}
