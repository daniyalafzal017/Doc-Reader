import { createWorker } from 'tesseract.js'

/**
 * Runs local pure-JS Tesseract OCR on an image buffer and cleans up the worker.
 */
export async function runLocalOcr(imageBuffer: Buffer): Promise<string> {
  const worker = await createWorker('eng')
  try {
    const result = await worker.recognize(imageBuffer)
    return (result?.data?.text || '').trim()
  } catch (err) {
    console.warn(
      '[OCR] tesseract.js fallback failed:',
      err instanceof Error ? err.message : err
    )
    return ''
  } finally {
    await worker.terminate().catch(() => {})
  }
}
