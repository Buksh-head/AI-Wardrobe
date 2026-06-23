# Style 404

## Description

Style 404 is an AI-powered wardrobe and outfit generator. Users can upload images of clothing items, have them automatically analysed using AI, edit the generated clothing details, and save them to their personal wardrobe.

The app can then generate outfit suggestions based on the user’s wardrobe, weather, occasion, and custom prompts.

## Features

* User registration and login
* Secure JWT-based authentication
* Upload single clothing items
* Bulk upload multiple clothing items
* AI image analysis for clothing attributes
* Editable garment details before saving
* Personal wardrobe storage per user
* Outfit generation using wardrobe items
* Pinecone vector search for AI-based item matching
* Responsive React frontend

## Software Architecture

The project uses a full-stack architecture:

* **Frontend:** React
* **Backend:** Node.js, Express
* **Database:** SQLite
* **Authentication:** bcrypt and JSON Web Tokens
* **AI Analysis:** Google Gemini API
* **Vector Search:** Pinecone
* **File Uploads:** Multer

The backend handles authentication, image uploads, AI analysis, SQLite storage, and Pinecone vector storage. The frontend allows users to upload garments, review AI-generated clothing details, view their wardrobe, and generate outfits.

## Requirements

Make sure you have the following installed:

* Node.js
* npm
* A Google Gemini API key
* A Pinecone API key and index

## Environment Variables

### Backend `.env`

Create a `.env` file inside the `/backend` folder:

```env
PORT=5000

JWT_SECRET=replace_this_with_a_long_random_secret

GEMINI_API_KEY=your_gemini_api_key
GEMINI_LABELLING_MODEL=gemini-1.5-flash

PINECONE_DB_KEY=your_pinecone_api_key
PINECONE_INDEX_NAME=your_pinecone_index_name
PINECONE_NAMESPACE=wardrobe

TEXT_EMBED_MODEL=gemini-embedding-2
MAX_EMBED_OUTPUT_DIMENSIONALITY=768
```

Do not commit your `.env` file to GitHub.

### Frontend `.env`

Create a `.env` file inside the `/frontend` folder:

```env
REACT_APP_BACKEND_URL=http://localhost:5000
```

## Installation and Running the App

### Terminal 1: Backend

```bash
cd backend
npm install
npm start
```

The backend should run on:

```text
http://localhost:5000
```

### Terminal 2: Frontend

```bash
cd frontend
npm install
npm start
```

The frontend should run on:

```text
http://localhost:3000
```

## Using the App

1. Register a new account.
2. Log in.
3. Upload clothing items using the single upload or bulk upload page.
4. Review and edit the AI-generated clothing details.
5. Save the garments to your wardrobe.
6. Generate outfit suggestions based on weather, occasion, or a custom prompt.
