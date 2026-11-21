import { useEffect, useRef, useState } from 'react'
import { API_MESSAGES, UPLOAD_MESSAGES } from '@/constants/strings'
import type { AuthSession } from '@/types/Auth'
import type { ImageSelections, SelectedImageUpload } from '@/types/upload'
import { selectedFileError } from '@/lib/uploads'
import { uploadFile } from '@/services/utilService'
import { isValidSession } from '@/services/authService'
import { notify } from '@/lib/notify'

/** Independent selection uploads retain acknowledged URLs across failed form writes. */
export function useImageSelections(session: AuthSession | null, preview = false): ImageSelections {
  const scope = preview ? 'preview' : `${session?.accessToken}:${session?.user.id}:${session?.user.role}`
  const items = useRef(new Map<string, SelectedImageUpload>())
  const requests = useRef(new Map<string, AbortController>())
  const [state, setState] = useState<{ scope: string; images: SelectedImageUpload[] }>({ scope, images: [] })
  const [validation, setValidation] = useState({ scope, error: '' })
  useEffect(() => {
    const controllers = requests.current, files = items.current
    return () => { controllers.forEach(request => request.abort()); controllers.clear(); files.clear() }
  }, [scope])

  function publish() { setState({ scope, images: [...items.current.values()] }) }
  function update(id: string, changes: Partial<SelectedImageUpload>) {
    const item = items.current.get(id)
    if (!item) return
    items.current.set(id, { ...item, ...changes })
    publish()
  }
  async function startUpload(id: string) {
    const item = items.current.get(id)
    if (!item || preview || item.uploadedUrl || requests.current.has(id)) return
    if (!isValidSession(session)) { update(id, { uploadError: API_MESSAGES.signInRequired }); return }
    const request = new AbortController()
    requests.current.set(id, request)
    update(id, { uploading: true, uploadError: '' })
    const current = () => !request.signal.aborted && requests.current.get(id) === request && items.current.get(id)?.file === item.file
    try {
      const result = await uploadFile(session, item.file, request.signal)
      if (current() && isValidSession(session)) update(id, { uploadedUrl: result.fileUrl })
    } catch (error) {
      if (current()) {
        update(id, { uploadError: error instanceof Error ? error.message : UPLOAD_MESSAGES.failed })
        notify.error(error, UPLOAD_MESSAGES.failed)
      }
    } finally {
      if (current()) update(id, { uploading: false })
      if (requests.current.get(id) === request) requests.current.delete(id)
    }
  }
  function add(files: readonly File[]) {
    const problems: string[] = []
    const accepted: string[] = []
    for (const file of files) {
      const problem = selectedFileError(file, 'image')
      if (problem) { problems.push(`${file.name}: ${problem}`); continue }
      if ([...items.current.values()].some(item => item.file.name === file.name && item.file.size === file.size && item.file.lastModified === file.lastModified && item.file.type === file.type)) continue
      const id = crypto.randomUUID()
      items.current.set(id, { id, file, uploading: false, uploadError: '' })
      accepted.push(id)
    }
    setValidation({ scope, error: problems.join(' ') })
    publish()
    accepted.forEach(id => { void startUpload(id) })
  }
  function remove(id: string) {
    requests.current.get(id)?.abort()
    requests.current.delete(id)
    items.current.delete(id)
    publish()
  }
  function clear() {
    requests.current.forEach(request => request.abort())
    requests.current.clear()
    items.current.clear()
    setValidation({ scope, error: '' })
    publish()
  }
  const images = state.scope === scope ? state.images : []
  const error = validation.scope === scope ? validation.error : ''
  return { images, error, uploading: images.some(item => item.uploading), ready: !error && images.every(item => !item.uploading && !item.uploadError && (preview || !!item.uploadedUrl)), add, remove, clear, retry: id => { void startUpload(id) }, clearError: () => setValidation({ scope, error: '' }) }
}
