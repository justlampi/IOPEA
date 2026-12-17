# Wrytten

Wrytten is a local-first handwriting notebook. Open `/wrytten` in IOPEA or run the standalone app in the Wrytten folder. Upload a photo, frame the main page so the facing page and surroundings stay outside the crop, then read and review it. The app keeps the full photo, transcript, and editable original/corrected word pairs in this browser.

## Run the standalone app

In the Wrytten folder, install dependencies and start the local app:

```sh
npm install
npm run dev
```

Open the local address printed by Vite. For a production build, run `npm run build`. The model is included locally and loads the first time you choose **Crop & read page**; it does not need to be fetched from a model host at runtime.

## Recognition models

The app includes two pretrained OCR paths:

- English handwriting: the local [Xenova TrOCR Small handwritten ONNX conversion](https://huggingface.co/Xenova/trocr-small-handwritten), quantized for browser inference. TrOCR recognizes individual lines. Wrytten uses Tesseract to find line boxes inside the crop, then sends each line to TrOCR in reading order. Model weights are served from `public/models/trocr-small-handwritten` (about 65 MB), with the upstream model card copied beside them.
- German or mixed German/English: the bundled Tesseract.js LSTM OCR data at `public/ocr/deu.traineddata` and `public/ocr/eng.traineddata`. These are general OCR models, not handwriting-specialized German models.

TrOCR is English-only and was pretrained on IAM handwriting. It may still make substantial errors on your cursive handwriting, graph paper, red ink, or crossed-out text. The page frame prevents the neighboring page from being recognized; it is a rectangular crop and does not yet correct perspective or curved paper. Check results against the original.

## Training data and privacy

Corrections currently remain on the device and are not automatically used to train a model. **Export corrections** downloads a JSON annotation bundle with each page image, the original model reading, corrected text, and word-level pairs. This is a starting point for annotation and fine-tuning; it does not yet align individual words to image crops. Keep personal pages out of any public dataset unless their owner chooses to share them.

## Storage

Page images and text are stored in browser `localStorage` under `wrytten-notes-v1`. Browser storage can be cleared by the user or browser, and large libraries can reach its quota. Export/backup and multi-device sync are not implemented yet. Images are downscaled before saving; the un-cropped photo is retained for review.
