
from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.responses import HTMLResponse
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates
from starlette.requests import Request

import fitz
import re


app = FastAPI(title="TypeFlow - Typing Practice")

app.mount("/static", StaticFiles(directory="static"), name="static")

templates = Jinja2Templates(directory="templates")


# ==========================================
# BUILT-IN TYPING LESSONS
# ==========================================

BUILT_IN = [

    {
        "id": "b1",
        "title": "The Importance of Reading",
        "level": "Beginner",
        "category": "Education",
        "text": (
            "Reading is one of the best habits a person can develop. "
            "It improves vocabulary, strengthens concentration, and helps "
            "us understand the world. A good book can teach us new ideas "
            "and inspire us to think differently. Reading for a few minutes "
            "every day can make a big difference over time."
        )
    },

    {
        "id": "b2",
        "title": "Road Safety",
        "level": "Beginner",
        "category": "General",
        "text": (
            "Road safety is important for everyone. We should always follow "
            "traffic rules and use a helmet while riding a two wheeler. "
            "Drivers must obey traffic signals, avoid using mobile phones, "
            "and drive at a safe speed. Careful behaviour on the road can "
            "prevent accidents and save lives."
        )
    },

    {
        "id": "b3",
        "title": "The World of Technology",
        "level": "Intermediate",
        "category": "Technology",
        "text": (
            "Technology has changed the way people communicate, learn, and "
            "work. The internet gives us access to information from around "
            "the world, while digital tools help businesses complete tasks "
            "more efficiently. However, technology should be used "
            "responsibly. Maintaining a balance between online and offline "
            "activities is important for a healthy lifestyle."
        )
    },

    {
        "id": "b4",
        "title": "The Online Education System",
        "level": "Intermediate",
        "category": "Education",
        "text": (
            "The online education system has become an important part of "
            "modern learning. Technology has changed the traditional methods "
            "of education and created new opportunities for students and "
            "teachers. Students can attend classes from different locations, "
            "access digital study materials, and learn at their own pace. "
            "Online learning also requires discipline, regular practice, "
            "and effective time management."
        )
    },

    {
        "id": "b5",
        "title": "Artificial Intelligence",
        "level": "Advanced",
        "category": "Technology",
        "text": (
            "Artificial intelligence is transforming industries by enabling "
            "computers to perform tasks that traditionally require human "
            "intelligence. Machine learning systems can identify patterns "
            "in large datasets, support decision making, and automate "
            "repetitive processes. Despite these benefits, responsible "
            "development remains essential. Privacy, transparency, "
            "reliability, and human oversight must be considered whenever "
            "intelligent systems are introduced."
        )
    }

]


# ==========================================
# PDF TEXT CLEANING
# ==========================================

def remove_emojis(text):

    emoji_pattern = re.compile(
        "["
        "\U0001F000-\U0001FAFF"
        "\U0001F1E6-\U0001F1FF"
        "\U00002600-\U000027BF"
        "\U00002300-\U000023FF"
        "\U0000FE00-\U0000FE0F"
        "\U0000200D"
        "\U000020E3"
        "\U0000E000-\U0000F8FF"
        "]+",
        flags=re.UNICODE
    )

    return emoji_pattern.sub("", text)


def clean_pdf_text(text):

    cleaned_lines = []

    for line in text.splitlines():

        line = line.strip()

        if not line:
            cleaned_lines.append("")
            continue

        # Remove website branding

        if re.search(
            r"Guru\s+Typing|gurutyping\.online",
            line,
            re.IGNORECASE
        ):

            match = re.search(
                r"BSF\s+HCM\s+TYPING\s+TEST\s*\d+\s*",
                line,
                re.IGNORECASE
            )

            if match:
                line = line[match.end():].strip()

                if line:
                    cleaned_lines.append(line)

            continue

        # Remove platform branding

        if re.search(
            r"Professional\s+Typing\s+Platform",
            line,
            re.IGNORECASE
        ):

            match = re.search(
                r"BSF\s+HCM\s+TYPING\s+TEST\s*\d+\s*",
                line,
                re.IGNORECASE
            )

            if match:
                remaining = line[match.end():].strip()

                if remaining:
                    cleaned_lines.append(remaining)

            continue

        # Remove standalone test headings

        match = re.search(
            r"BSF\s+HCM\s+TYPING\s+TEST\s*\d+\s*",
            line,
            re.IGNORECASE
        )

        if match:

            line = line[match.end():].strip()

            if not line:
                continue

        cleaned_lines.append(line)

    return "\n".join(cleaned_lines)


# ==========================================
# SPLIT PDF INTO PASSAGES
# ==========================================

def split_paragraphs(text):

    # Remove null characters
    text = text.replace("\x00", " ")

    # Normalize spaces
    text = re.sub(r"[ \t]+", " ", text)

    # Split using blank lines
    raw_blocks = re.split(r"\n\s*\n+", text)

    paragraphs = []

    for block in raw_blocks:

        block = block.strip()

        if not block:
            continue

        # Join lines inside a paragraph
        block = re.sub(r"\s*\n\s*", " ", block)

        block = re.sub(r"\s+", " ", block).strip()

        # Ignore very short unwanted blocks
        if len(block) < 25:
            continue

        # Split very long paragraphs into smaller passages
        if len(block) > 1800:

            sentences = re.split(
                r"(?<=[.!?])\s+",
                block
            )

            chunk = ""

            for sentence in sentences:

                if chunk and len(chunk) + len(sentence) > 1200:

                    paragraphs.append(chunk.strip())
                    chunk = sentence

                else:

                    chunk = (chunk + " " + sentence).strip()

            if chunk:
                paragraphs.append(chunk.strip())

        else:

            paragraphs.append(block)

    return paragraphs[:300]


# ==========================================
# HOME PAGE
# ==========================================

@app.get("/", response_class=HTMLResponse)
async def home(request: Request):

    return templates.TemplateResponse(
        request=request,
        name="index.html"
    )


# ==========================================
# GET BUILT-IN LESSONS
# ==========================================

@app.get("/api/lessons")
async def get_lessons():

    return {
        "lessons": BUILT_IN
    }


# ==========================================
# UPLOAD PDF
# ==========================================

@app.post("/api/upload-pdf")
async def upload_pdf(file: UploadFile = File(...)):

    # Check filename
    if not file.filename or not file.filename.lower().endswith(".pdf"):

        raise HTTPException(
            status_code=400,
            detail="Please upload a valid PDF file."
        )

    # Read uploaded file
    data = await file.read()

    # Maximum file size: 15 MB
    if not data:

        raise HTTPException(
            status_code=400,
            detail="The uploaded PDF is empty."
        )

    if len(data) > 15 * 1024 * 1024:

        raise HTTPException(
            status_code=400,
            detail="PDF must be smaller than 15 MB."
        )

    doc = None

    try:

        # Open PDF in memory
        doc = fitz.open(
            stream=data,
            filetype="pdf"
        )

        # Check whether PDF has pages
        if doc.page_count == 0:

            raise HTTPException(
                status_code=422,
                detail="The uploaded PDF has no pages."
            )

        # Extract text from every page
        extracted = "\n\n".join(
            page.get_text("text")
            for page in doc
        )

    except HTTPException:
        raise

    except Exception:

        raise HTTPException(
            status_code=400,
            detail="This PDF could not be read. Try another PDF."
        )

    finally:

        # Always close the PDF document
        if doc is not None:
            doc.close()

    # Clean unwanted headings and branding
    extracted = clean_pdf_text(extracted)
    extracted = remove_emojis(extracted)

    # Convert extracted text into passages
    paragraphs = split_paragraphs(extracted)

    # Check if PDF contains readable text
    if not paragraphs:

        raise HTTPException(
            status_code=422,
            detail=(
                "No selectable text found. "
                "This may be a scanned PDF. OCR is not included yet."
            )
        )

    # Create lessons from extracted passages
    pdf_lessons = []

    for i, paragraph in enumerate(paragraphs):

        pdf_lessons.append({

            "id": f"pdf-{i + 1}",

            "title": f"PDF Passage {i + 1}",

            "level": "PDF",

            "category": "Your PDF",

            "text": paragraph

        })

    return {

        "filename": file.filename,

        "count": len(pdf_lessons),

        "lessons": pdf_lessons

    }
