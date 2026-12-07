import type { Worker } from 'tesseract.js';

export const OCR_WHITELISTS = {
  numeric: '0123456789.%+,',
  text: 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789 -+%.:/,',
} as const;

export interface OcrLineResult {
  text: string;
  confidence: number;
}

export interface OcrRecognitionOutput {
  text: string;
  confidence: number;
  lines: OcrLineResult[];
}

type ProgressCallback = (progress: number, status: string) => void;

let workerPromise: Promise<Worker> | null = null;
let activeProgressListener: ProgressCallback | null = null;

async function getOcrWorker(): Promise<Worker> {
  if (typeof window === 'undefined') {
    throw new Error('Tesseract.js OCR worker can only run in the browser.');
  }

  if (!workerPromise) {
    workerPromise = (async () => {
      const Tesseract = await import('tesseract.js');
      const worker = await Tesseract.createWorker('eng', 1, {
        logger: (msg) => {
          if (activeProgressListener && typeof msg.progress === 'number') {
            activeProgressListener(msg.progress, msg.status || 'Recognizing text...');
          }
        },
      });
      return worker;
    })();
  }

  return workerPromise;
}

export async function recognizeCanvas(
  canvas: HTMLCanvasElement,
  whitelistType: keyof typeof OCR_WHITELISTS,
  onProgress?: ProgressCallback,
  psm: '6' | '7' | '8' | '10' = '6',
): Promise<OcrRecognitionOutput> {
  activeProgressListener = onProgress ?? null;
  try {
    const worker = await getOcrWorker();
    await worker.setParameters({
      tessedit_char_whitelist: OCR_WHITELISTS[whitelistType],
      tessedit_pageseg_mode: psm as never,
    });

    const result = await worker.recognize(canvas);
    const overallConfidence = Number(result.data.confidence ?? 0);

    // Extract line-level confidences when available in Tesseract v5 blocks/lines structure
    const lines: OcrLineResult[] = [];
    const blocks = result.data.blocks ?? [];
    for (const block of blocks) {
      for (const paragraph of block.paragraphs ?? []) {
        for (const line of paragraph.lines ?? []) {
          const cleaned = line.text.trim();
          if (cleaned) {
            const lineConf = Number(line.confidence ?? 0);
            lines.push({
              text: cleaned,
              confidence: lineConf > 0 ? lineConf : overallConfidence,
            });
          }
        }
      }
    }

    if (lines.length === 0) {
      const fallbackLines = (result.data.text || '')
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
      for (const text of fallbackLines) {
        lines.push({ text, confidence: overallConfidence });
      }
    }

    return {
      text: result.data.text || '',
      confidence: overallConfidence,
      lines,
    };
  } finally {
    activeProgressListener = null;
  }
}

export async function terminateOcrWorker(): Promise<void> {
  if (!workerPromise) return;
  try {
    const worker = await workerPromise;
    await worker.terminate();
  } finally {
    workerPromise = null;
  }
}
