# TypeFlow - Typing Practice & Test Website

A locally hosted typing practice website built with HTML, CSS, JavaScript, FastAPI and PyMuPDF.

## Features
- Built-in beginner, intermediate and advanced passages
- Upload a text-based PDF and turn its extracted paragraphs into typing lessons
- Typing timer, live WPM, accuracy, correct/incorrect character feedback
- Final result: WPM, accuracy, errors and time
- Personal practice history and daily goal stored in browser localStorage
- Responsive layout for desktop and mobile
- No paid API or AI service required

## Requirements
- Windows / macOS / Linux
- Python 3.10 or newer
- Internet is only needed the first time to install Python packages

## Run on Windows
1. Extract the ZIP.
2. Double-click `run.bat`.
3. Wait for package installation and server startup.
4. Open http://127.0.0.1:8000 in your browser.
5. To stop the server, press `Ctrl + C` in the terminal.

## Run manually
```bash
python -m venv .venv
# Windows PowerShell:
.venv\Scripts\Activate.ps1
# macOS/Linux:
source .venv/bin/activate

pip install -r requirements.txt
uvicorn main:app --reload
```

## PDF notes
- Text-based PDFs are supported.
- Scanned/image-only PDFs need OCR and are not supported in this first version.
- Extracted text is not rewritten by AI. Paragraph text comes from the PDF's selectable text layer.
- PDF files are processed in memory and are not saved permanently by this app.
- Maximum upload size: 15 MB.

## Data and privacy
- Practice history and daily goal are stored in the current browser's localStorage.
- Uploaded PDF content is processed by the local FastAPI server on your computer.
- This starter version has no accounts, cloud sync, database, or public hosting.

## Project structure
```text
typing_test_website/
├── main.py
├── requirements.txt
├── run.bat
├── README.md
├── templates/
│   └── index.html
└── static/
    ├── style.css
    └── app.js
```
