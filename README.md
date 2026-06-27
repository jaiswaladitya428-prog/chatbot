# Gemini AI Nexus Chatbot

A premium, next-generation chat interface powered by Google's Gemini generative models. Built with a Node.js Express streaming backend and a custom Vanilla HTML/CSS/JavaScript glassmorphic frontend.

## Key Features

* **Obidian-Dark Design**: High-end glassmorphism style featuring HSL colors, backdrop blurs, glow borders, and fluid animations.
* **Stream Responses**: Real-time response generation utilizing chunked HTTP transfer encoding (no lag, word-by-word streaming).
* **Rich Markdown Support**: Fully parses markdown headings, lists, tables, links, bold, and italics.
* **Advanced Code Renderer**: Built-in syntax highlighting (via `highlight.js`) and a functional "Copy Code" button on all code containers.
* **Persistent Sessions**: Create, rename, delete, and switch between chat sessions. History is automatically saved to `localStorage`.
* **Deep Configurations**:
  * **Model Selection**: Switch between `gemini-2.5-flash`, `gemini-2.5-pro`, `gemini-2.0-flash`, `gemini-1.5-flash`, and `gemini-1.5-pro`.
  * **Temperature Control**: Slider ranging from `0.0` (deterministic) to `2.0` (creative).
  * **System Instructions**: Define custom assistant roles and constraints.

---

## Prerequisites

* **Node.js** version 20.0.0 or higher.

## Getting Started

1. **Clone or download the project** directory.
2. **Install dependencies**:
   ```bash
   npm install
   ```
3. **Configure API Key**:
   * Open the `.env` file in the root directory and provide your Google AI Studio API key:
     ```env
     PORT=3000
     GEMINI_API_KEY=AIzaSy...
     ```
4. **Start the server**:
   ```bash
   npm start
   ```
5. **Open in browser**:
   Navigate to `http://localhost:3000` to start chatting!

---

## Technical Architecture

* **Backend (`server.js`)**: Serves static client files and proxies API requests via the official `@google/genai` Node.js SDK. Streaming responses are sent directly as chunked outputs (`text/plain; charset=utf-8`).
* **Frontend (`public/`)**:
  * `index.html`: Modern layout with collapsible settings drawer and welcome cards.
  * `style.css`: Clean variables-driven CSS defining HSL styling, responsive panels, slide-in keyframes, and custom inputs.
  * `app.js`: Connects input elements, manages the conversation array, parses markdown streams, captures aborted requests, and interacts with Clipboard API.
