import { useEffect, useId, useRef } from 'react'
import { ExternalLink } from 'lucide-react'
import { IMAGE_ACCEPT, FEEDBACK_IMAGE_MESSAGES, UPLOAD_MESSAGES } from '@/constants/strings'
import type { ImageSelections, SelectedImageUpload } from '@/types/upload'
import { Button } from '@/components/shared/Button'
import { FormField } from '@/components/shared/form-field/form-field'
import { Input } from '@/components/shared/ui/input'

function SelectedImage({ item, selection, busy, preview, onRemoved }: { item: SelectedImageUpload; selection: ImageSelections; busy: boolean; preview: boolean; onRemoved: () => void }) {
  const imageRef = useRef<HTMLImageElement>(null)
  const linkRef = useRef<HTMLAnchorElement>(null)
  const nameId = useId(), errorId = useId()
  useEffect(() => {
    const url = URL.createObjectURL(item.file)
    const image = imageRef.current, link = linkRef.current
    if (image) image.src = url
    if (link) link.href = url
    return () => { image?.removeAttribute('src'); link?.removeAttribute('href'); URL.revokeObjectURL(url) }
  }, [item.file])
  return <li className="feedback-selected-image" aria-labelledby={nameId} aria-busy={item.uploading || undefined}>
    <img ref={imageRef} alt={`Selected feedback image: ${item.file.name}`} />
    <p id={nameId} className="type-label">{item.file.name}</p>
    {item.uploading && <p role="status" className="type-label">{FEEDBACK_IMAGE_MESSAGES.uploading}</p>}
    {item.uploadError && <p id={errorId} className="field-hint field-error" role="alert">{item.uploadError}</p>}
    {!preview && item.uploadedUrl && <p role="status" className="type-label">{UPLOAD_MESSAGES.uploaded}</p>}
    <div className="inline-actions">
      <a ref={linkRef} className="standalone-link type-label" target="_blank" rel="noopener noreferrer">{FEEDBACK_IMAGE_MESSAGES.open}<span className="sr-only"> {item.file.name} in a new tab</span><ExternalLink aria-hidden="true" /></a>
      {item.uploadError && <Button variant="outline" disabled={busy || item.uploading} aria-describedby={errorId} aria-label={`${UPLOAD_MESSAGES.retry}: ${item.file.name}`} onClick={() => selection.retry(item.id)}>{UPLOAD_MESSAGES.retry}</Button>}
      <Button variant="ghost" disabled={busy} aria-label={`${FEEDBACK_IMAGE_MESSAGES.remove}: ${item.file.name}`} onClick={() => { selection.remove(item.id); onRemoved() }}>{FEEDBACK_IMAGE_MESSAGES.remove}</Button>
    </div>
  </li>
}

export function FeedbackImagePicker({ selection, busy, preview }: { selection: ImageSelections; busy: boolean; preview: boolean }) {
  const inputRef = useRef<HTMLInputElement>(null)
  return <div className="settings-form feedback-image-picker">
    <FormField label={FEEDBACK_IMAGE_MESSAGES.label} hint={`${FEEDBACK_IMAGE_MESSAGES.hint} ${preview ? 'Preview only; no files are uploaded.' : 'Images upload immediately when selected.'}`} error={selection.error}>{bindings => <Input {...bindings} ref={inputRef} name="feedbackImages" type="file" accept={IMAGE_ACCEPT} multiple disabled={busy} onChange={event => { const files = Array.from(event.target.files ?? []); if (files.length) selection.add(files); event.target.value = '' }} />}</FormField>
    {selection.error && <div><Button variant="ghost" disabled={busy} onClick={() => { selection.clearError(); inputRef.current?.focus() }}>Dismiss file error</Button></div>}
    {!!selection.images.length && <ul className="feedback-image-grid">{selection.images.map(item => <SelectedImage key={item.id} item={item} selection={selection} busy={busy} preview={preview} onRemoved={() => inputRef.current?.focus()} />)}</ul>}
  </div>
}
