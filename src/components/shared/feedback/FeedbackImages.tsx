import { useState } from 'react'
import { ExternalLink, ImageOff } from 'lucide-react'
import { uploadDestination } from '@/lib/uploads'
import { FEEDBACK_IMAGE_MESSAGES } from '@/constants/strings'

function FeedbackImage({ url, number }: { url: string; number: number }) {
  const [failed, setFailed] = useState(false)
  return <li className="feedback-stored-image"><a href={url} target="_blank" rel="noopener noreferrer" aria-label={`Open feedback image ${number} in a new tab`}>
    <span className="feedback-image-preview">{failed ? <span><ImageOff aria-hidden="true" />{FEEDBACK_IMAGE_MESSAGES.unavailable}</span> : <img src={url} alt={`Feedback image ${number}`} loading="lazy" referrerPolicy="no-referrer" onError={() => setFailed(true)} />}</span>
    <span className="type-label">{FEEDBACK_IMAGE_MESSAGES.open} {number}<ExternalLink aria-hidden="true" /></span>
  </a></li>
}

export function FeedbackImages({ images }: { images: readonly string[] }) {
  const urls = images.filter(url => uploadDestination(url))
  return urls.length ? <section className="settings-form" aria-label="Feedback images"><h3 className="type-title">{FEEDBACK_IMAGE_MESSAGES.title}</h3><ul className="feedback-image-grid">{urls.map((url, index) => <FeedbackImage key={`${index}:${url}`} url={url} number={index + 1} />)}</ul></section> : null
}
