# Wrytten

Wrytten is a local-first handwriting notebook inside the IOPEA app. Open `/wrytten`, choose English, German, or both, and upload a page photo. Images are resized in the browser, recognition runs in a browser worker, and the page, transcript, and manual corrections are kept in this browser's local storage. Nothing is sent to a Wrytten server.

## Recognition models

The first version uses the project's bundled Tesseract.js LSTM OCR data at `public/ocr/eng.traineddata` and `public/ocr/deu.traineddata`. These are general OCR models, not handwriting-specialized models. They let the review flow work offline immediately, but handwriting accuracy will vary. A clean, cropped page photo helps; the current pass recognizes a page at once and does not reliably isolate the main sheet from nearby writing. Check every result against the image.

For handwriting-specific recognition, the intended next model is [Microsoft TrOCR base handwritten](https://huggingface.co/microsoft/trocr-base-handwritten), released under MIT. TrOCR is a line recognizer: a page layout/line detection step must first find and crop lines, then order them. It is not a whole-page detector by itself. The community ONNX conversion can be used from JavaScript with Transformers.js, but its model weights are large and are not vendored in this repo yet. Once downloaded, keep its model card and license with the model files.

Example to fetch the upstream model weights for local experimentation (requires the Hugging Face CLI and network access):

```sh
hf download microsoft/trocr-base-handwritten --local-dir app/wrytten/models/trocr-base-handwritten
```

For browser inference, use an ONNX conversion such as `onnx-community/trocr-base-handwritten-ONNX` and a compatible Transformers.js version. The current app does not load that ONNX model yet; it uses the included bilingual Tesseract models until page layout, line crops, and the correct model bundle are integrated. The per-word review data provides the human correction loop that a later fine-tuning pipeline can export.

## Training data and privacy

Corrections currently remain on the device and are not automatically used to train a model. Before fine-tuning, export reviewed page/line image crops paired with the corrected transcription, and keep personal pages out of any public dataset unless their owner explicitly chooses to share them. The current word editor is a review surface; it does not yet create labeled image crops per word.

## Storage

Page images and text are stored in browser `localStorage` under `wrytten-notes-v1`. Browser storage can be cleared by the user or browser, and large libraries can reach its quota. Export/backup and multi-device sync are not implemented yet.
